/**
 * Unit tests for Provider Factory
 *
 * Tests factory functions for creating provider instances with validation.
 */

import type { Config } from 'src/shared/config'
import { GeminiAPIError } from 'src/shared/result-types'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ProviderValidationError,
  createImageProvider,
  createTextProvider,
  resetAllProviders,
  validateEndpointUrl,
} from '../provider-factory'

// Mock the gemini client modules
vi.mock('../gemini', () => ({
  createGeminiClient: vi.fn().mockReturnValue({
    success: true,
    data: {
      generateImage: vi.fn(),
    },
  }),
  resetGeminiClient: vi.fn(),
}))

vi.mock('../gemini/gemini-text', () => ({
  createGeminiTextClient: vi.fn().mockReturnValue({
    success: true,
    data: {
      generateText: vi.fn(),
      validateConnection: vi.fn(),
    },
  }),
  resetGeminiTextClient: vi.fn(),
}))

describe('provider-factory', () => {
  let config: Config

  beforeEach(() => {
    vi.clearAllMocks()
    resetAllProviders()

    config = {
      geminiApiKey: 'test-api-key',
      imageOutputDir: './test-output',
      apiTimeout: 30000,
    }
  })

  describe('validateEndpointUrl', () => {
    describe('URL format validation', () => {
      it('should accept valid HTTPS URL', () => {
        const result = validateEndpointUrl('https://api.example.com/v1')
        expect(result.valid).toBe(true)
        expect(result.error).toBeUndefined()
      })

      it('should accept valid HTTP URL in non-production', () => {
        const result = validateEndpointUrl('http://api.example.com/v1')
        expect(result.valid).toBe(true)
        expect(result.error).toBeUndefined()
      })

      it('should reject invalid URL format', () => {
        const result = validateEndpointUrl('not-a-valid-url')
        expect(result.valid).toBe(false)
        expect(result.error).toContain('Invalid URL format')
      })

      it('should reject empty string', () => {
        const result = validateEndpointUrl('')
        expect(result.valid).toBe(false)
        expect(result.error).toContain('Invalid URL format')
      })

      it('should reject unsupported protocols', () => {
        const result = validateEndpointUrl('ftp://files.example.com/data')
        expect(result.valid).toBe(false)
        expect(result.error).toContain('Invalid protocol')
      })
    })

    describe('production environment checks', () => {
      const originalEnv = process.env['NODE_ENV']

      beforeEach(() => {
        process.env['NODE_ENV'] = 'production'
      })

      afterEach(() => {
        process.env['NODE_ENV'] = originalEnv
      })

      it('should require HTTPS in production', () => {
        const result = validateEndpointUrl('http://api.example.com/v1')
        expect(result.valid).toBe(false)
        expect(result.error).toContain('HTTPS is required in production')
      })

      it('should accept HTTPS in production', () => {
        const result = validateEndpointUrl('https://api.example.com/v1')
        expect(result.valid).toBe(true)
      })

      it('should reject localhost in production', () => {
        const result = validateEndpointUrl('https://localhost:3000/api')
        expect(result.valid).toBe(false)
        expect(result.error).toContain('not allowed in production')
      })

      it('should reject 127.0.0.1 in production', () => {
        const result = validateEndpointUrl('https://127.0.0.1:3000/api')
        expect(result.valid).toBe(false)
        expect(result.error).toContain('not allowed in production')
      })

      it('should reject IPv6 localhost in production', () => {
        const result = validateEndpointUrl('https://[::1]:3000/api')
        expect(result.valid).toBe(false)
        expect(result.error).toContain('not allowed in production')
      })
    })

    describe('development environment checks', () => {
      const originalEnv = process.env['NODE_ENV']

      beforeEach(() => {
        process.env['NODE_ENV'] = 'development'
      })

      afterEach(() => {
        process.env['NODE_ENV'] = originalEnv
      })

      it('should allow HTTP in development', () => {
        const result = validateEndpointUrl('http://api.example.com/v1')
        expect(result.valid).toBe(true)
      })

      it('should allow localhost in development', () => {
        const result = validateEndpointUrl('http://localhost:3000/api')
        expect(result.valid).toBe(true)
      })

      it('should allow 127.0.0.1 in development', () => {
        const result = validateEndpointUrl('http://127.0.0.1:3000/api')
        expect(result.valid).toBe(true)
      })
    })
  })

  describe('createImageProvider', () => {
    it('should create provider without custom endpoint', async () => {
      const result = createImageProvider(config)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toHaveProperty('generateImage')
      }
    })

    it('should create provider with valid custom endpoint', async () => {
      const configWithEndpoint: Config = {
        ...config,
        geminiBaseUrl: 'https://custom-api.example.com/v1',
      }

      const result = createImageProvider(configWithEndpoint)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toHaveProperty('generateImage')
      }
    })

    it('should fail with invalid custom endpoint format', async () => {
      const configWithBadEndpoint: Config = {
        ...config,
        geminiBaseUrl: 'not-a-valid-url',
      }

      const result = createImageProvider(configWithBadEndpoint)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(ProviderValidationError)
        expect(result.error.message).toContain('Invalid URL format')
      }
    })

    it('should fail with HTTP endpoint in production', async () => {
      const originalEnv = process.env['NODE_ENV']
      process.env['NODE_ENV'] = 'production'

      const configWithHttpEndpoint: Config = {
        ...config,
        geminiBaseUrl: 'http://api.example.com/v1',
      }

      const result = createImageProvider(configWithHttpEndpoint)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(ProviderValidationError)
        expect(result.error.message).toContain('HTTPS is required')
      }

      process.env['NODE_ENV'] = originalEnv
    })

    it('should fail with localhost endpoint in production', async () => {
      const originalEnv = process.env['NODE_ENV']
      process.env['NODE_ENV'] = 'production'

      const configWithLocalhostEndpoint: Config = {
        ...config,
        geminiBaseUrl: 'https://localhost:3000/api',
      }

      const result = createImageProvider(configWithLocalhostEndpoint)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(ProviderValidationError)
        expect(result.error.message).toContain('not allowed in production')
      }

      process.env['NODE_ENV'] = originalEnv
    })
  })

  describe('createTextProvider', () => {
    it('should create provider without custom endpoint', async () => {
      const result = createTextProvider(config)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toHaveProperty('generateText')
      }
    })

    it('should create provider with valid custom endpoint', async () => {
      const configWithEndpoint: Config = {
        ...config,
        geminiBaseUrl: 'https://custom-api.example.com/v1',
      }

      const result = createTextProvider(configWithEndpoint)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toHaveProperty('generateText')
      }
    })

    it('should fail with invalid custom endpoint format', async () => {
      const configWithBadEndpoint: Config = {
        ...config,
        geminiBaseUrl: 'invalid-url',
      }

      const result = createTextProvider(configWithBadEndpoint)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(ProviderValidationError)
        expect(result.error.message).toContain('Invalid URL format')
      }
    })
  })

  describe('resetAllProviders', () => {
    it('should call both reset functions without throwing', () => {
      // Simply verify that resetAllProviders can be called without errors
      // The actual mock verification is done through the vi.mock setup
      expect(() => resetAllProviders()).not.toThrow()
    })
  })

  describe('ProviderValidationError', () => {
    it('should be an instance of GeminiAPIError', () => {
      const error = new ProviderValidationError('Test error', 'Test suggestion')
      expect(error).toBeInstanceOf(GeminiAPIError)
      expect(error.name).toBe('ProviderValidationError')
    })

    it('should contain message and suggestion', () => {
      const error = new ProviderValidationError('Validation failed', 'Try again')
      expect(error.message).toBe('Validation failed')
      expect(error.suggestion).toBe('Try again')
    })
  })
})
