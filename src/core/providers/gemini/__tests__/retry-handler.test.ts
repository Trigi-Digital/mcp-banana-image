/**
 * Tests for Retry Handler
 */

import { Err, GeminiAPIError, NetworkError, Ok } from 'src/shared/result-types'
import {
  DEFAULT_RETRY_CONFIG,
  type RetryConfig,
  type RetryLogger,
  calculateBackoffDelay,
  isRetryableError,
  withRetry,
} from '../retry-handler'

// Mock logger matching RetryLogger interface
const createMockLogger = (): RetryLogger => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
})

describe('retry-handler', () => {
  describe('isRetryableError', () => {
    describe('retryable errors', () => {
      it('should return true for HTTP 503 error', () => {
        const error = Object.assign(new Error('Service unavailable'), { status: 503 })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for HTTP 502 error', () => {
        const error = Object.assign(new Error('Bad gateway'), { status: 502 })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for HTTP 500 error', () => {
        const error = Object.assign(new Error('Internal server error'), { status: 500 })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for HTTP 504 error', () => {
        const error = Object.assign(new Error('Gateway timeout'), { status: 504 })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for ECONNRESET error', () => {
        const error = Object.assign(new Error('Connection reset'), { code: 'ECONNRESET' })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for ECONNREFUSED error', () => {
        const error = Object.assign(new Error('Connection refused'), { code: 'ECONNREFUSED' })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for ETIMEDOUT error', () => {
        const error = Object.assign(new Error('Connection timed out'), { code: 'ETIMEDOUT' })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for ENOTFOUND error', () => {
        const error = Object.assign(new Error('DNS lookup failed'), { code: 'ENOTFOUND' })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for timeout error message', () => {
        const error = new Error('Request timeout exceeded')
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for service unavailable message', () => {
        const error = new Error('Service temporarily unavailable')
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for network error message', () => {
        const error = new Error('Network error occurred')
        expect(isRetryableError(error)).toBe(true)
      })

      it('should return true for connection reset message', () => {
        const error = new Error('Connection reset by peer')
        expect(isRetryableError(error)).toBe(true)
      })
    })

    describe('non-retryable errors', () => {
      it('should return false for HTTP 400 error', () => {
        const error = Object.assign(new Error('Bad request'), { status: 400 })
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for HTTP 401 error', () => {
        const error = Object.assign(new Error('Unauthorized'), { status: 401 })
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for HTTP 403 error', () => {
        const error = Object.assign(new Error('Forbidden'), { status: 403 })
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for HTTP 404 error', () => {
        const error = Object.assign(new Error('Not found'), { status: 404 })
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for HTTP 429 rate limit error', () => {
        const error = Object.assign(new Error('Rate limit exceeded'), { status: 429 })
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for not found message with 404', () => {
        const error = new Error('Resource not found (404)')
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for rate limit message', () => {
        const error = new Error('You have exceeded your rate limit (429)')
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for quota exceeded message', () => {
        const error = new Error('Quota exceeded (429)')
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for unauthorized message with 401', () => {
        const error = new Error('Unauthorized access (401)')
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for invalid API key message', () => {
        const error = new Error('Invalid API key provided (401)')
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for forbidden message with 403', () => {
        const error = new Error('Access forbidden (403)')
        expect(isRetryableError(error)).toBe(false)
      })

      it('should return false for null', () => {
        expect(isRetryableError(null)).toBe(false)
      })

      it('should return false for undefined', () => {
        expect(isRetryableError(undefined)).toBe(false)
      })

      it('should return false for generic error without indicators', () => {
        const error = new Error('Something went wrong')
        expect(isRetryableError(error)).toBe(false)
      })
    })

    describe('edge cases', () => {
      it('should handle statusCode property as alternative to status', () => {
        const error = Object.assign(new Error('Server error'), { statusCode: 503 })
        expect(isRetryableError(error)).toBe(true)
      })

      it('should handle plain object with status', () => {
        const error = { status: 503, message: 'Error' }
        expect(isRetryableError(error)).toBe(true)
      })

      it('should handle plain object with code', () => {
        const error = { code: 'ECONNRESET', message: 'Error' }
        expect(isRetryableError(error)).toBe(true)
      })
    })
  })

  describe('calculateBackoffDelay', () => {
    const config: RetryConfig = {
      maxAttempts: 3,
      baseDelayMs: 1000,
      maxDelayMs: 10000,
    }

    it('should calculate exponential delay for attempt 0', () => {
      // Expected base: 1000 * 2^0 = 1000, with ±25% jitter
      const delay = calculateBackoffDelay(0, config)
      expect(delay).toBeGreaterThanOrEqual(750) // 1000 - 250
      expect(delay).toBeLessThanOrEqual(1250) // 1000 + 250
    })

    it('should calculate exponential delay for attempt 1', () => {
      // Expected base: 1000 * 2^1 = 2000, with ±25% jitter
      const delay = calculateBackoffDelay(1, config)
      expect(delay).toBeGreaterThanOrEqual(1500) // 2000 - 500
      expect(delay).toBeLessThanOrEqual(2500) // 2000 + 500
    })

    it('should calculate exponential delay for attempt 2', () => {
      // Expected base: 1000 * 2^2 = 4000, with ±25% jitter
      const delay = calculateBackoffDelay(2, config)
      expect(delay).toBeGreaterThanOrEqual(3000) // 4000 - 1000
      expect(delay).toBeLessThanOrEqual(5000) // 4000 + 1000
    })

    it('should cap delay at maxDelayMs', () => {
      const smallMaxConfig: RetryConfig = {
        maxAttempts: 3,
        baseDelayMs: 5000,
        maxDelayMs: 5000,
      }
      // Expected base: 5000 * 2^2 = 20000, but capped at 5000
      const delay = calculateBackoffDelay(2, smallMaxConfig)
      expect(delay).toBeLessThanOrEqual(5000)
    })

    it('should not return negative delay', () => {
      const delay = calculateBackoffDelay(0, config)
      expect(delay).toBeGreaterThanOrEqual(0)
    })
  })

  describe('DEFAULT_RETRY_CONFIG', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_RETRY_CONFIG.maxAttempts).toBe(3)
      expect(DEFAULT_RETRY_CONFIG.baseDelayMs).toBe(1000)
      expect(DEFAULT_RETRY_CONFIG.maxDelayMs).toBe(10000)
    })
  })

  describe('withRetry', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    const fastConfig: RetryConfig = {
      maxAttempts: 3,
      baseDelayMs: 10,
      maxDelayMs: 100,
    }

    it('should return success on first attempt without retry', async () => {
      const logger = createMockLogger()
      const operation = vi.fn().mockResolvedValue(Ok('success'))

      const resultPromise = withRetry(operation, fastConfig, 'test-123', logger)
      await vi.runAllTimersAsync()
      const result = await resultPromise

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBe('success')
      }
      expect(operation).toHaveBeenCalledTimes(1)
      expect(logger.warn).not.toHaveBeenCalled()
    })

    it('should retry on retryable error and succeed', async () => {
      const logger = createMockLogger()
      const retryableError = new NetworkError('Connection reset')
      Object.assign(retryableError, { code: 'ECONNRESET' })

      const operation = vi
        .fn()
        .mockResolvedValueOnce(Err(retryableError))
        .mockResolvedValueOnce(Ok('success'))

      const resultPromise = withRetry(operation, fastConfig, 'test-123', logger)
      await vi.runAllTimersAsync()
      const result = await resultPromise

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBe('success')
      }
      expect(operation).toHaveBeenCalledTimes(2)
      expect(logger.warn).toHaveBeenCalled()
      expect(logger.info).toHaveBeenCalledWith(
        'RetryHandler',
        expect.stringContaining('succeeded after 2 attempts')
      )
    })

    it('should not retry on non-retryable error', async () => {
      const logger = createMockLogger()
      const nonRetryableError = new GeminiAPIError('Unauthorized', 'Check API key')
      Object.assign(nonRetryableError, { status: 401 })

      const operation = vi.fn().mockResolvedValue(Err(nonRetryableError))

      const resultPromise = withRetry(operation, fastConfig, 'test-123', logger)
      await vi.runAllTimersAsync()
      const result = await resultPromise

      expect(result.success).toBe(false)
      expect(operation).toHaveBeenCalledTimes(1)
      expect(logger.debug).toHaveBeenCalledWith(
        'RetryHandler',
        expect.stringContaining('Non-retryable error'),
        expect.any(Object)
      )
    })

    it('should exhaust all retries and return last error', async () => {
      const logger = createMockLogger()
      const retryableError = new NetworkError('Service unavailable')
      Object.assign(retryableError, { status: 503 })

      const operation = vi.fn().mockResolvedValue(Err(retryableError))

      const resultPromise = withRetry(operation, fastConfig, 'test-123', logger)
      await vi.runAllTimersAsync()
      const result = await resultPromise

      expect(result.success).toBe(false)
      expect(operation).toHaveBeenCalledTimes(3)
      expect(logger.error).toHaveBeenCalledWith(
        'RetryHandler',
        expect.stringContaining('retry attempts exhausted'),
        undefined,
        expect.any(Object)
      )
    })

    it('should log correlationId in all retry messages', async () => {
      const logger = createMockLogger()
      const correlationId = 'correlation-abc-123'
      const retryableError = new NetworkError('Timeout')
      Object.assign(retryableError, { code: 'ETIMEDOUT' })

      const operation = vi
        .fn()
        .mockResolvedValueOnce(Err(retryableError))
        .mockResolvedValueOnce(Ok('success'))

      const resultPromise = withRetry(operation, fastConfig, correlationId, logger)
      await vi.runAllTimersAsync()
      await resultPromise

      expect(logger.warn).toHaveBeenCalledWith(
        'RetryHandler',
        expect.stringContaining(correlationId),
        expect.any(Object)
      )
      expect(logger.info).toHaveBeenCalledWith(
        'RetryHandler',
        expect.stringContaining(correlationId)
      )
    })

    it('should include attempt number and delay in retry logs', async () => {
      const logger = createMockLogger()
      const retryableError = new NetworkError('Connection refused')
      Object.assign(retryableError, { code: 'ECONNREFUSED' })

      const operation = vi
        .fn()
        .mockResolvedValueOnce(Err(retryableError))
        .mockResolvedValueOnce(Ok('success'))

      const resultPromise = withRetry(operation, fastConfig, 'test-123', logger)
      await vi.runAllTimersAsync()
      await resultPromise

      expect(logger.warn).toHaveBeenCalledWith(
        'RetryHandler',
        expect.any(String),
        expect.objectContaining({
          attempt: 1,
          maxAttempts: 3,
          delayMs: expect.any(Number),
        })
      )
    })

    it('should handle 429 rate limit as non-retryable', async () => {
      const logger = createMockLogger()
      const rateLimitError = new GeminiAPIError('Rate limit exceeded', 'Wait before retrying')
      Object.assign(rateLimitError, { status: 429 })

      const operation = vi.fn().mockResolvedValue(Err(rateLimitError))

      const resultPromise = withRetry(operation, fastConfig, 'test-123', logger)
      await vi.runAllTimersAsync()
      const result = await resultPromise

      expect(result.success).toBe(false)
      expect(operation).toHaveBeenCalledTimes(1)
    })
  })
})
