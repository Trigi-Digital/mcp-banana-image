import type { Result, StructuredError } from '../result-types'
import {
  ConfigError,
  Err,
  FileOperationError,
  GeminiAPIError,
  HttpTransportError,
  InputValidationError,
  NetworkError,
  Ok,
  SecurityError,
  isErr,
  isOk,
} from '../result-types'

describe('Result type', () => {
  describe('Ok helper', () => {
    it('should create a successful Result with data', () => {
      const result = Ok({ value: 42 })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({ value: 42 })
      }
    })

    it('should work with primitive types', () => {
      expect(Ok('string').success).toBe(true)
      expect(Ok(123).success).toBe(true)
      expect(Ok(true).success).toBe(true)
      expect(Ok(null).success).toBe(true)
    })
  })

  describe('Err helper', () => {
    it('should create an error Result with error', () => {
      const error = new Error('test error')
      const result = Err(error)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBe(error)
        expect(result.error.message).toBe('test error')
      }
    })
  })

  describe('isOk type guard', () => {
    it('should return true for successful Result', () => {
      const result: Result<number, Error> = Ok(42)
      expect(isOk(result)).toBe(true)
    })

    it('should return false for error Result', () => {
      const result: Result<number, Error> = Err(new Error('failed'))
      expect(isOk(result)).toBe(false)
    })
  })

  describe('isErr type guard', () => {
    it('should return true for error Result', () => {
      const result: Result<number, Error> = Err(new Error('failed'))
      expect(isErr(result)).toBe(true)
    })

    it('should return false for successful Result', () => {
      const result: Result<number, Error> = Ok(42)
      expect(isErr(result)).toBe(false)
    })
  })

  describe('Result type narrowing', () => {
    it('should allow safe data access after success check', () => {
      const result: Result<{ value: number }, Error> = Ok({ value: 42 })

      if (result.success) {
        const doubled = result.data.value * 2
        expect(doubled).toBe(84)
      }
    })

    it('should allow safe error access after failure check', () => {
      const result: Result<string, Error> = Err(new Error('something went wrong'))

      if (!result.success) {
        expect(result.error.message).toContain('wrong')
      }
    })
  })
})

describe('Error classes', () => {
  describe('ConfigError', () => {
    it('should create error with code, message, and suggestion', () => {
      const error = new ConfigError('Missing API key', 'Set GEMINI_API_KEY environment variable')

      expect(error.code).toBe('CONFIG_ERROR')
      expect(error.message).toBe('Missing API key')
      expect(error.suggestion).toBe('Set GEMINI_API_KEY environment variable')
      expect(error.retryable).toBe(false)
      expect(error.timestamp).toBeDefined()
    })

    it('should support retryable flag', () => {
      const error = new ConfigError('Temporary config issue', 'Retry later', {}, true)

      expect(error.retryable).toBe(true)
    })

    it('should convert to structured error', () => {
      const error = new ConfigError('Test error', 'Test suggestion')
      const structured = error.toStructuredError()

      expect(structured.code).toBe('CONFIG_ERROR')
      expect(structured.message).toBe('Test error')
      expect(structured.suggestion).toBe('Test suggestion')
      expect(structured.retryable).toBe(false)
      expect(structured.timestamp).toBeDefined()
    })
  })

  describe('SecurityError', () => {
    it('should provide intelligent suggestions for null byte attacks', () => {
      const error = new SecurityError('Null byte detected in file path')

      expect(error.code).toBe('SECURITY_ERROR')
      expect(error.suggestion).toContain('security requirements')
    })

    it('should provide intelligent suggestions for URL-based attacks (SSRF)', () => {
      const error = new SecurityError('Path validation failed: http:// URLs not allowed')

      expect(error.suggestion).toContain('local file path')
    })

    it('should provide intelligent suggestions for path traversal', () => {
      const error = new SecurityError('Path traversal attempt detected')

      expect(error.suggestion).toContain('valid file paths')
    })

    it('should include retryable flag', () => {
      const error = new SecurityError('Security violation')

      expect(error.retryable).toBe(false)
    })
  })

  describe('InputValidationError', () => {
    it('should create error with custom suggestion', () => {
      const error = new InputValidationError(
        'Prompt exceeds maximum length',
        'Shorten the prompt to 4000 characters or less'
      )

      expect(error.code).toBe('INPUT_VALIDATION_ERROR')
      expect(error.message).toBe('Prompt exceeds maximum length')
      expect(error.suggestion).toBe('Shorten the prompt to 4000 characters or less')
    })
  })

  describe('FileOperationError', () => {
    it('should provide intelligent suggestions for permission errors', () => {
      const error = new FileOperationError('EACCES: permission denied')

      expect(error.suggestion).toContain('permissions')
    })

    it('should provide intelligent suggestions for disk space errors', () => {
      const error = new FileOperationError('ENOSPC: no space left on device')

      expect(error.suggestion).toContain('disk space')
    })

    it('should provide intelligent suggestions for file not found errors', () => {
      const error = new FileOperationError('ENOENT: no such file or directory')

      expect(error.suggestion).toContain('directory exists')
    })
  })

  describe('GeminiAPIError', () => {
    it('should provide intelligent suggestions for authentication errors', () => {
      const error = new GeminiAPIError('Authentication failed: unauthorized')

      expect(error.suggestion).toContain('GEMINI_API_KEY')
    })

    it('should provide intelligent suggestions for rate limit errors', () => {
      const error = new GeminiAPIError('429 Too Many Requests: rate limit exceeded')

      expect(error.suggestion).toContain('Wait')
    })

    it('should support custom suggestion (backward compatibility)', () => {
      const error = new GeminiAPIError('API error', 'Custom suggestion')

      expect(error.suggestion).toBe('Custom suggestion')
    })
  })

  describe('NetworkError', () => {
    it('should provide intelligent suggestions for timeout errors', () => {
      const error = new NetworkError('ETIMEDOUT: connection timed out')

      expect(error.suggestion).toContain('timeout')
    })

    it('should be retryable by default', () => {
      const error = new NetworkError('Network error occurred')

      expect(error.retryable).toBe(true)
    })

    it('should provide intelligent suggestions for DNS errors', () => {
      const error = new NetworkError('ENOTFOUND: DNS lookup failed')

      expect(error.suggestion).toContain('DNS')
    })
  })

  describe('HttpTransportError', () => {
    it('should provide suggestion for SESSION_NOT_FOUND', () => {
      const error = new HttpTransportError('Session not found', 'SESSION_NOT_FOUND')

      expect(error.suggestion).toContain('new session')
    })

    it('should provide suggestion for SESSION_LIMIT_EXCEEDED', () => {
      const error = new HttpTransportError('Too many sessions', 'SESSION_LIMIT_EXCEEDED')

      expect(error.suggestion).toContain('Maximum concurrent')
    })

    it('should provide suggestion for AUTHENTICATION_FAILED', () => {
      const error = new HttpTransportError('Auth failed', 'AUTHENTICATION_FAILED')

      expect(error.suggestion).toContain('API key')
    })

    it('should provide suggestion for PORT_IN_USE', () => {
      const error = new HttpTransportError('Port already in use', 'PORT_IN_USE')

      expect(error.suggestion).toContain('port')
    })
  })

  describe('BaseError structured output', () => {
    it('should include all required fields in structured error', () => {
      const error = new ConfigError('Test', 'Suggestion', { key: 'value' }, true)
      const structured: StructuredError = error.toStructuredError()

      expect(structured).toHaveProperty('code')
      expect(structured).toHaveProperty('message')
      expect(structured).toHaveProperty('suggestion')
      expect(structured).toHaveProperty('timestamp')
      expect(structured).toHaveProperty('retryable')
      expect(structured.context).toEqual({ key: 'value' })
    })
  })
})
