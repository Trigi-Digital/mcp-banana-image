/**
 * Error Handler utility for unified error processing
 * Provides centralized error handling and Result type wrapping
 */

import { Logger } from 'src/shared/logger'
import {
  ConfigError,
  FileOperationError,
  GeminiAPIError,
  InputValidationError,
  NetworkError,
} from 'src/shared/result-types'
import type { McpToolResponse } from 'src/shared/types/mcp'

/**
 * Internal Result type for error handler wrapping
 * Uses ok/value/error pattern for compatibility with existing code
 */
type WrapResult<T, E extends Error> = { ok: true; value: T } | { ok: false; error: E }

// Create logger instance for error handling
const logger = new Logger()

/**
 * Handle an error and convert it to a structured MCP tool response
 * Response format follows ADR-006 for error responses
 * @param error Error to handle
 * @returns MCP tool response with structured error content
 */
function handleError(error: Error): McpToolResponse {
  // Log the error with context
  logger.error('error-handler', 'Error occurred', error, {
    errorType: error.constructor.name,
    stack: error.stack,
  })

  // Convert error to structured format (already includes all required fields)
  const structuredError = convertErrorToStructured(error)

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({ error: structuredError }),
      },
    ],
    isError: true,
  }
}

/**
 * Wrap an operation with Result type for safe error handling
 * @param operation Operation to execute
 * @param context Optional context for logging
 * @returns Promise resolving to Result type
 */
async function wrapWithResultType<T>(
  operation: () => Promise<T>,
  context?: string
): Promise<WrapResult<T, Error>> {
  try {
    const result = await operation()
    return { ok: true, value: result }
  } catch (error) {
    const finalError = error instanceof Error ? error : new Error('Unknown error')

    if (context) {
      logger.error(context, 'Operation failed', finalError)
    }

    return { ok: false, error: finalError }
  }
}

/**
 * Convert various error types to structured error format
 * @param error Error to convert
 * @returns Structured error object with all required fields per ADR-006
 */
function convertErrorToStructured(error: Error): {
  error: string
  code: string
  message: string
  suggestion: string
  retryable: boolean
  correlationId: string
  timestamp: string
  details?: Record<string, unknown>
} {
  // Generate correlation ID for error tracking
  const correlationId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

  const baseError = {
    timestamp: new Date().toISOString(),
    correlationId,
  }

  if (
    error instanceof InputValidationError ||
    error instanceof FileOperationError ||
    error instanceof GeminiAPIError ||
    error instanceof NetworkError ||
    error instanceof ConfigError
  ) {
    // Determine if error is retryable
    const retryable = error instanceof NetworkError || error instanceof GeminiAPIError

    const errorResponse = {
      ...baseError,
      error: error.constructor.name,
      code: error.code,
      message: error.message,
      suggestion: error.suggestion,
      retryable,
    } as Record<string, unknown>

    // Include context details for GeminiAPIError to provide better debugging info
    if (error instanceof GeminiAPIError && error.context) {
      // Add non-sensitive context information
      const { suggestion, ...otherContext } = error.context as Record<string, unknown>
      if (Object.keys(otherContext).length > 0) {
        errorResponse['details'] = otherContext
      }
    }

    return errorResponse as {
      error: string
      code: string
      message: string
      suggestion: string
      retryable: boolean
      correlationId: string
      timestamp: string
      details?: Record<string, unknown>
    }
  }

  // Handle unknown errors
  return {
    ...baseError,
    error: 'InternalError',
    code: 'INTERNAL_ERROR',
    message: error.message || 'An unknown error occurred',
    suggestion: 'Contact system administrator',
    retryable: false,
  }
}

/**
 * Error Handler utilities for unified error processing and Result type wrapping
 * Maintains backward compatibility with static class API
 */
export const ErrorHandler = {
  handleError,
  wrapWithResultType,
} as const
