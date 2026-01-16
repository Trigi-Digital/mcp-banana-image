import { Logger, createLogger } from '../logger'
import { isSensitiveKey, sanitizeMetadata, sanitizeString } from '../redaction'

describe('Logger module', () => {
  let consoleSpy: ReturnType<typeof vi.spyOn>
  const originalEnv = process.env

  beforeEach(() => {
    consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    consoleSpy.mockRestore()
    process.env = originalEnv
  })

  describe('Logger', () => {
    it('should create logger with session and correlation IDs', () => {
      const logger = new Logger()

      expect(logger.getSessionId()).toBeDefined()
      expect(logger.getSessionId().length).toBe(8)
      expect(logger.getCorrelationId()).toBeDefined()
      expect(logger.getCorrelationId().length).toBe(8)
    })

    it('should log info message with structured format', () => {
      const logger = new Logger()

      logger.info('TestContext', 'Test message')

      expect(consoleSpy).toHaveBeenCalled()
      const logOutput = JSON.parse(consoleSpy.mock.calls[0]?.[0] as string)

      expect(logOutput.level).toBe('info')
      expect(logOutput.context).toBe('TestContext')
      expect(logOutput.message).toBe('Test message')
      expect(logOutput.timestamp).toBeDefined()
      expect(logOutput.correlationId).toBeDefined()
      expect(logOutput.sessionId).toBeDefined()
    })

    it('should log warn message', () => {
      const logger = new Logger()

      logger.warn('TestContext', 'Warning message')

      const logOutput = JSON.parse(consoleSpy.mock.calls[0]?.[0] as string)
      expect(logOutput.level).toBe('warn')
    })

    it('should log error with error object', () => {
      const logger = new Logger()
      const error = new Error('Test error')

      logger.error('TestContext', 'Error occurred', error)

      const logOutput = JSON.parse(consoleSpy.mock.calls[0]?.[0] as string)
      expect(logOutput.level).toBe('error')
      expect(logOutput.metadata?.errorName).toBe('Error')
      expect(logOutput.metadata?.errorMessage).toBe('Test error')
    })

    it('should skip debug logs in production', () => {
      process.env['NODE_ENV'] = 'production'
      const logger = new Logger()

      logger.debug('TestContext', 'Debug message')

      expect(consoleSpy).not.toHaveBeenCalled()
    })

    it('should log debug in development', () => {
      process.env['NODE_ENV'] = 'development'
      const logger = new Logger()

      logger.debug('TestContext', 'Debug message')

      expect(consoleSpy).toHaveBeenCalled()
      const logOutput = JSON.parse(consoleSpy.mock.calls[0]?.[0] as string)
      expect(logOutput.level).toBe('debug')
    })

    it('should allow setting correlation ID', () => {
      const logger = new Logger()
      const newId = logger.setCorrelationId('custom-id')

      expect(newId).toBe('custom-id')
      expect(logger.getCorrelationId()).toBe('custom-id')
    })

    it('should generate new correlation ID if not provided', () => {
      const logger = new Logger()
      const oldId = logger.getCorrelationId()
      const newId = logger.setCorrelationId()

      expect(newId).not.toBe(oldId)
      expect(newId.length).toBe(8)
    })

    it('should include correlation ID in all log entries', () => {
      const logger = new Logger()
      logger.setCorrelationId('test-correlation')

      logger.info('Test', 'Message 1')
      logger.warn('Test', 'Message 2')

      const log1 = JSON.parse(consoleSpy.mock.calls[0]?.[0] as string)
      const log2 = JSON.parse(consoleSpy.mock.calls[1]?.[0] as string)

      expect(log1.correlationId).toBe('test-correlation')
      expect(log2.correlationId).toBe('test-correlation')
    })

    it('should include metadata in log output', () => {
      const logger = new Logger()

      logger.info('TestContext', 'Test message', { key: 'value', count: 42 })

      const logOutput = JSON.parse(consoleSpy.mock.calls[0]?.[0] as string)
      expect(logOutput.metadata).toEqual({ key: 'value', count: 42 })
    })
  })

  describe('createLogger factory', () => {
    it('should create a new Logger instance', () => {
      const logger = createLogger()

      expect(logger).toBeInstanceOf(Logger)
    })
  })
})

describe('Redaction module', () => {
  describe('sanitizeString', () => {
    it('should redact API keys in text', () => {
      const input = 'GEMINI_API_KEY=abc123xyz789'
      const result = sanitizeString(input)

      expect(result).toContain('[REDACTED]')
      expect(result).not.toContain('abc123xyz789')
    })

    it('should redact bearer tokens', () => {
      const input = 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9'
      const result = sanitizeString(input)

      expect(result).toContain('[REDACTED]')
    })

    it('should redact passwords', () => {
      const input = 'password=mysecretpass'
      const result = sanitizeString(input)

      expect(result).toContain('[REDACTED]')
      expect(result).not.toContain('mysecretpass')
    })

    it('should redact URLs', () => {
      const input = 'Connecting to https://api.example.com/v1'
      const result = sanitizeString(input)

      expect(result).toContain('[URL_REDACTED]')
      expect(result).not.toContain('https://')
    })

    it('should redact credit card numbers', () => {
      const input = 'Card: 4111-1111-1111-1111'
      const result = sanitizeString(input)

      expect(result).toContain('[FILTERED]')
    })

    it('should redact email addresses', () => {
      const input = 'Contact: user@example.com'
      const result = sanitizeString(input)

      expect(result).toContain('[FILTERED]')
      expect(result).not.toContain('@')
    })

    it('should redact long alphanumeric strings', () => {
      const input = 'Key: AIzaSyAbcdefghijklmnopqrstuvwxyz123456'
      const result = sanitizeString(input)

      expect(result).toContain('[REDACTED]')
    })
  })

  describe('isSensitiveKey', () => {
    it('should detect apikey variations', () => {
      expect(isSensitiveKey('apikey')).toBe(true)
      expect(isSensitiveKey('api_key')).toBe(true)
      expect(isSensitiveKey('api-key')).toBe(true)
      expect(isSensitiveKey('APIKEY')).toBe(true)
    })

    it('should detect token keys', () => {
      expect(isSensitiveKey('token')).toBe(true)
      expect(isSensitiveKey('accessToken')).toBe(true)
      expect(isSensitiveKey('refreshToken')).toBe(true)
    })

    it('should detect secret keys', () => {
      expect(isSensitiveKey('secret')).toBe(true)
      expect(isSensitiveKey('clientSecret')).toBe(true)
    })

    it('should detect password keys', () => {
      expect(isSensitiveKey('password')).toBe(true)
      expect(isSensitiveKey('userPassword')).toBe(true)
    })

    it('should not flag normal keys as sensitive', () => {
      expect(isSensitiveKey('username')).toBe(false)
      expect(isSensitiveKey('count')).toBe(false)
      expect(isSensitiveKey('name')).toBe(false)
    })
  })

  describe('sanitizeMetadata', () => {
    it('should redact sensitive keys', () => {
      const input = {
        apiKey: 'secret-value',
        normalKey: 'visible-value',
      }

      const result = sanitizeMetadata(input)

      expect(result['apiKey']).toBe('[REDACTED]')
      expect(result['normalKey']).toBe('visible-value')
    })

    it('should sanitize string values', () => {
      const input = {
        message: 'Error with api_key=secret123',
      }

      const result = sanitizeMetadata(input)

      expect(result['message']).toContain('[REDACTED]')
    })

    it('should recursively sanitize nested objects', () => {
      const input = {
        outer: {
          apiKey: 'nested-secret',
          data: 'normal',
        },
      }

      const result = sanitizeMetadata(input)
      const outer = result['outer'] as Record<string, unknown>

      expect(outer['apiKey']).toBe('[REDACTED]')
      expect(outer['data']).toBe('normal')
    })

    it('should preserve non-string, non-object values', () => {
      const input = {
        count: 42,
        active: true,
        items: [1, 2, 3],
      }

      const result = sanitizeMetadata(input)

      expect(result['count']).toBe(42)
      expect(result['active']).toBe(true)
      expect(result['items']).toEqual([1, 2, 3])
    })
  })
})
