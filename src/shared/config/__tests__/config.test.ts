import { getConfig, getTransportConfig, validateConfig } from '../config'
import type { Config } from '../types'

describe('Config module', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.resetModules()
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  describe('validateConfig', () => {
    it('should return Ok for valid config', () => {
      const config: Config = {
        geminiApiKey: 'valid-api-key-12345',
        imageOutputDir: './output',
        apiTimeout: 30000,
        skipPromptEnhancement: false,
      }

      const result = validateConfig(config)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(config)
      }
    })

    it('should return Err for missing API key', () => {
      const config: Config = {
        geminiApiKey: '',
        imageOutputDir: './output',
        apiTimeout: 30000,
        skipPromptEnhancement: false,
      }

      const result = validateConfig(config)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('CONFIG_ERROR')
        expect(result.error.message).toContain('GEMINI_API_KEY')
      }
    })

    it('should return Err for short API key', () => {
      const config: Config = {
        geminiApiKey: 'short',
        imageOutputDir: './output',
        apiTimeout: 30000,
        skipPromptEnhancement: false,
      }

      const result = validateConfig(config)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('at least 10 characters')
      }
    })

    it('should return Err for invalid timeout', () => {
      const config: Config = {
        geminiApiKey: 'valid-api-key-12345',
        imageOutputDir: './output',
        apiTimeout: 0,
        skipPromptEnhancement: false,
      }

      const result = validateConfig(config)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('timeout')
      }
    })

    it('should return Err for empty output directory', () => {
      const config: Config = {
        geminiApiKey: 'valid-api-key-12345',
        imageOutputDir: '',
        apiTimeout: 30000,
        skipPromptEnhancement: false,
      }

      const result = validateConfig(config)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('IMAGE_OUTPUT_DIR')
      }
    })
  })

  describe('getConfig', () => {
    it('should load config from environment variables', () => {
      process.env['GEMINI_API_KEY'] = 'test-api-key-123456'
      process.env['IMAGE_OUTPUT_DIR'] = '/custom/output'

      const result = getConfig()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.geminiApiKey).toBe('test-api-key-123456')
        expect(result.data.imageOutputDir).toBe('/custom/output')
      }
    })

    it('should use default output directory if not specified', () => {
      process.env['GEMINI_API_KEY'] = 'test-api-key-123456'
      process.env['IMAGE_OUTPUT_DIR'] = undefined

      const result = getConfig()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imageOutputDir).toBe('./output')
      }
    })

    it('should load optional base URL', () => {
      process.env['GEMINI_API_KEY'] = 'test-api-key-123456'
      process.env['GEMINI_BASE_URL'] = 'https://custom.api.com'

      const result = getConfig()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.geminiBaseUrl).toBe('https://custom.api.com')
      }
    })

    it('should parse SKIP_PROMPT_ENHANCEMENT flag', () => {
      process.env['GEMINI_API_KEY'] = 'test-api-key-123456'
      process.env['SKIP_PROMPT_ENHANCEMENT'] = 'true'

      const result = getConfig()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.skipPromptEnhancement).toBe(true)
      }
    })
  })

  describe('getTransportConfig', () => {
    it('should default to stdio mode', () => {
      const result = getTransportConfig()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mode).toBe('stdio')
      }
    })

    it('should set http mode when MCP_TRANSPORT=http', () => {
      process.env['MCP_TRANSPORT'] = 'http'
      process.env['MCP_API_KEY'] = 'test-mcp-key'

      const result = getTransportConfig()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mode).toBe('http')
      }
    })

    it('should require MCP_API_KEY for http mode', () => {
      process.env['MCP_TRANSPORT'] = 'http'
      process.env['MCP_API_KEY'] = undefined

      const result = getTransportConfig()

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('MCP_API_KEY')
      }
    })

    it('should validate port number', () => {
      process.env['MCP_HTTP_PORT'] = 'invalid'

      const result = getTransportConfig()

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('port number')
      }
    })

    it('should validate port range', () => {
      process.env['MCP_HTTP_PORT'] = '99999'

      const result = getTransportConfig()

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('1-65535')
      }
    })

    it('should use default transport values', () => {
      const result = getTransportConfig()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.httpPort).toBe(3000)
        expect(result.data.httpHost).toBe('0.0.0.0')
        expect(result.data.corsOrigin).toBe('*')
        expect(result.data.httpTimeout).toBe(300000)
      }
    })

    it('should validate httpTimeout', () => {
      process.env['MCP_HTTP_TIMEOUT'] = '-1'

      const result = getTransportConfig()

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('MCP_HTTP_TIMEOUT')
      }
    })
  })
})
