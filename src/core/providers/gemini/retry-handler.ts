/**
 * Retry Handler for Gemini API calls
 *
 * Provides retry logic with exponential backoff for transient failures.
 * Non-retryable errors (400, 401, 403, 429) are returned immediately.
 */

import type { Result } from 'src/shared/result-types'

/**
 * Simple logger interface for retry handler
 * Matches the Logger class signature from shared/logger
 */
export interface RetryLogger {
  info(context: string, message: string, metadata?: Record<string, unknown>): void
  warn(context: string, message: string, metadata?: Record<string, unknown>): void
  error(context: string, message: string, error?: Error, metadata?: Record<string, unknown>): void
  debug(context: string, message: string, metadata?: Record<string, unknown>): void
}

/**
 * Configuration for retry behavior
 */
export interface RetryConfig {
  /** Maximum number of retry attempts (default: 3) */
  maxAttempts: number
  /** Base delay in milliseconds (default: 1000) */
  baseDelayMs: number
  /** Maximum delay in milliseconds (default: 10000) */
  maxDelayMs: number
}

/**
 * Default retry configuration
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  baseDelayMs: 1000,
  maxDelayMs: 10000,
}

/**
 * HTTP status codes that are retryable (transient failures)
 */
const RETRYABLE_STATUS_CODES = [503, 502, 500, 504]

/**
 * Network error codes that are retryable
 */
const RETRYABLE_ERROR_CODES = [
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ENETUNREACH',
]

/**
 * HTTP status codes that are NOT retryable (permanent failures)
 */
const NON_RETRYABLE_STATUS_CODES = [400, 401, 403, 404, 429]

/**
 * Determines if an error is retryable
 *
 * Retryable errors:
 * - HTTP 503, 502, 500, 504 (server errors)
 * - Network errors: ECONNRESET, ECONNREFUSED, ETIMEDOUT, ENOTFOUND, ENETUNREACH
 * - Timeout errors
 *
 * Non-retryable errors:
 * - HTTP 400 (bad request)
 * - HTTP 401 (unauthorized)
 * - HTTP 403 (forbidden)
 * - HTTP 404 (not found)
 * - HTTP 429 (rate limit - user should wait, not auto-retry)
 *
 * @param error - The error to check
 * @returns true if the error is retryable
 */
export function isRetryableError(error: unknown): boolean {
  if (!error) {
    return false
  }

  // Check for Error instance
  if (error instanceof Error) {
    const message = error.message.toLowerCase()
    const errorWithCode = error as { code?: string; status?: number; statusCode?: number }

    // Check for non-retryable status codes first
    const statusCode = errorWithCode.status ?? errorWithCode.statusCode
    if (statusCode !== undefined && NON_RETRYABLE_STATUS_CODES.includes(statusCode)) {
      return false
    }

    // Check for non-retryable keywords (rate limit, auth, etc.)
    if (
      message.includes('rate limit') ||
      message.includes('quota') ||
      message.includes('unauthorized') ||
      message.includes('forbidden') ||
      message.includes('bad request') ||
      message.includes('not found') ||
      message.includes('invalid api key') ||
      message.includes('api key')
    ) {
      // Check if it's specifically a 429 or auth error
      if (
        message.includes('429') ||
        message.includes('401') ||
        message.includes('403') ||
        message.includes('400')
      ) {
        return false
      }
    }

    // Check for retryable status codes
    if (statusCode !== undefined && RETRYABLE_STATUS_CODES.includes(statusCode)) {
      return true
    }

    // Check for retryable error codes
    if (errorWithCode.code && RETRYABLE_ERROR_CODES.includes(errorWithCode.code)) {
      return true
    }

    // Check for retryable keywords in message
    if (
      message.includes('timeout') ||
      message.includes('econnreset') ||
      message.includes('econnrefused') ||
      message.includes('etimedout') ||
      message.includes('enotfound') ||
      message.includes('enetunreach') ||
      message.includes('503') ||
      message.includes('502') ||
      message.includes('500') ||
      message.includes('504') ||
      message.includes('service unavailable') ||
      message.includes('temporarily unavailable') ||
      message.includes('connection reset') ||
      message.includes('network error')
    ) {
      return true
    }
  }

  // Check for plain object with status code
  if (typeof error === 'object') {
    const errorObj = error as { status?: number; statusCode?: number; code?: string }

    const statusCode = errorObj.status ?? errorObj.statusCode
    if (statusCode !== undefined) {
      if (NON_RETRYABLE_STATUS_CODES.includes(statusCode)) {
        return false
      }
      if (RETRYABLE_STATUS_CODES.includes(statusCode)) {
        return true
      }
    }

    if (errorObj.code && RETRYABLE_ERROR_CODES.includes(errorObj.code)) {
      return true
    }
  }

  return false
}

/**
 * Calculate delay with exponential backoff and jitter
 *
 * @param attempt - Current attempt number (0-indexed)
 * @param config - Retry configuration
 * @returns Delay in milliseconds
 */
export function calculateBackoffDelay(attempt: number, config: RetryConfig): number {
  // Exponential backoff: baseDelay * 2^attempt
  const exponentialDelay = config.baseDelayMs * 2 ** attempt

  // Add jitter (±25%) to prevent thundering herd
  const jitter = exponentialDelay * 0.25 * (Math.random() * 2 - 1)

  // Apply jitter and cap at maxDelay
  const delayWithJitter = exponentialDelay + jitter
  return Math.min(Math.max(0, delayWithJitter), config.maxDelayMs)
}

/**
 * Sleep for specified milliseconds
 *
 * @param ms - Milliseconds to sleep
 */
export async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Execute an operation with retry logic
 *
 * @param operation - The async operation to execute
 * @param config - Retry configuration
 * @param correlationId - Correlation ID for logging
 * @param logger - Logger instance for retry logging
 * @returns Result from the operation
 */
export async function withRetry<T, E extends Error>(
  operation: () => Promise<Result<T, E>>,
  config: RetryConfig,
  correlationId: string,
  logger: RetryLogger
): Promise<Result<T, E>> {
  const context = 'RetryHandler'
  let lastResult: Result<T, E> | undefined
  let lastError: E | undefined

  for (let attempt = 0; attempt < config.maxAttempts; attempt++) {
    try {
      const result = await operation()

      if (result.success) {
        if (attempt > 0) {
          logger.info(
            context,
            `[${correlationId}] Operation succeeded after ${attempt + 1} attempts`
          )
        }
        return result
      }

      // Check if error is retryable
      lastResult = result
      lastError = result.error

      if (!isRetryableError(result.error)) {
        logger.debug(
          context,
          `[${correlationId}] Non-retryable error encountered: ${result.error.message}`,
          { attempt: attempt + 1 }
        )
        return result
      }

      // Log retry attempt
      if (attempt < config.maxAttempts - 1) {
        const delay = calculateBackoffDelay(attempt, config)
        logger.warn(context, `[${correlationId}] Retrying after error: ${result.error.message}`, {
          attempt: attempt + 1,
          maxAttempts: config.maxAttempts,
          delayMs: Math.round(delay),
        })
        await sleep(delay)
      }
    } catch (unexpectedError) {
      // Handle unexpected exceptions (shouldn't happen with Result pattern)
      const errorMessage =
        unexpectedError instanceof Error ? unexpectedError.message : 'Unknown error'

      logger.error(
        context,
        `[${correlationId}] Unexpected error during retry: ${errorMessage}`,
        undefined,
        {
          attempt: attempt + 1,
        }
      )

      // If it's retryable, continue; otherwise, rethrow
      if (!isRetryableError(unexpectedError)) {
        throw unexpectedError
      }

      if (attempt < config.maxAttempts - 1) {
        const delay = calculateBackoffDelay(attempt, config)
        await sleep(delay)
      }
    }
  }

  // All retries exhausted
  if (lastResult) {
    logger.error(
      context,
      `[${correlationId}] All ${config.maxAttempts} retry attempts exhausted: ${lastError?.message || 'Unknown error'}`,
      undefined,
      { attempts: config.maxAttempts }
    )
    return lastResult
  }

  // Should not reach here, but TypeScript needs this
  throw new Error('Retry handler reached unexpected state')
}
