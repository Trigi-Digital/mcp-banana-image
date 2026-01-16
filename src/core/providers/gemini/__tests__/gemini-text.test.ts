/**
 * Unit tests for GeminiText Client - Gemini 2.0 Flash integration
 * Tests public API behaviors only, with external dependencies mocked
 */

import type { Config } from 'src/shared/config'
import { GeminiAPIError, NetworkError } from 'src/shared/result-types'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type GenerationConfig,
  type TextProvider,
  createGeminiTextClient,
  resetGeminiTextClient,
} from '../gemini-text'

// Mock GoogleGenAI external dependency
const mockGenerateContent = vi.fn()

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  })),
}))

// Default mock implementation - extracted so we can reset in beforeEach
const setupDefaultMock = () => {
  mockGenerateContent.mockImplementation((params: { contents: string }) => {
    const prompt = typeof params.contents === 'string' ? params.contents : ''

    // Handle error scenarios based on prompt content
    if (prompt.includes('network error')) {
      throw new Error('ECONNRESET Network error')
    }
    if (prompt.includes('rate limit')) {
      throw new Error('Rate limit exceeded')
    }
    if (prompt.includes('quota')) {
      throw new Error('Quota exceeded')
    }
    if (prompt.includes('degradation')) {
      throw new Error('Service temporarily unavailable')
    }
    if (prompt.includes('transient_503')) {
      const error = new Error('Service unavailable')
      Object.assign(error, { status: 503 })
      throw error
    }
    if (prompt.includes('timeout_error')) {
      throw new Error('ETIMEDOUT connection timed out')
    }

    // Default successful response matching the API v1.17.0+ structure
    return Promise.resolve({
      text: 'Enhanced: test prompt with professional lighting, 85mm lens, dramatic composition',
      response: {
        text: () =>
          'Enhanced: test prompt with professional lighting, 85mm lens, dramatic composition',
      },
    })
  })
}

// Initialize default mock
setupDefaultMock()

describe('GeminiText', () => {
  let config: Config
  let client: TextProvider

  beforeEach(() => {
    // Reset mocks and singleton
    vi.clearAllMocks()
    resetGeminiTextClient()

    // Reset mock implementation to default
    setupDefaultMock()

    config = {
      geminiApiKey: 'test-api-key',
      imageOutputDir: './test-output',
      apiTimeout: 30000,
    }

    const clientResult = createGeminiTextClient(config)
    if (clientResult.success) {
      client = clientResult.data
    } else {
      throw new Error('Failed to create test client')
    }
  })

  afterEach(() => {
    resetGeminiTextClient()
  })

  describe('createGeminiTextClient', () => {
    beforeEach(() => {
      resetGeminiTextClient()
    })

    it('should create client with custom baseUrl when geminiBaseUrl is provided', async () => {
      // Arrange
      const { GoogleGenAI } = vi.mocked(await import('@google/genai'))
      vi.clearAllMocks()
      resetGeminiTextClient()

      const configWithBaseUrl: Config = {
        ...config,
        geminiBaseUrl: 'https://custom-endpoint.example.com',
      }

      // Act
      const result = createGeminiTextClient(configWithBaseUrl)

      // Assert
      expect(result.success).toBe(true)
      expect(GoogleGenAI).toHaveBeenCalledWith({
        apiKey: configWithBaseUrl.geminiApiKey,
        httpOptions: {
          baseUrl: 'https://custom-endpoint.example.com',
        },
      })
    })

    it('should create client without httpOptions when geminiBaseUrl is not provided', async () => {
      // Arrange
      const { GoogleGenAI } = vi.mocked(await import('@google/genai'))
      vi.clearAllMocks()
      resetGeminiTextClient()

      // Act
      const result = createGeminiTextClient(config)

      // Assert
      expect(result.success).toBe(true)
      expect(GoogleGenAI).toHaveBeenCalledWith({ apiKey: config.geminiApiKey })
      // Verify httpOptions was NOT passed
      const callArg = (GoogleGenAI as unknown as { mock: { calls: Array<unknown[]> } }).mock
        .calls[0]?.[0] as Record<string, unknown>
      expect(callArg).not.toHaveProperty('httpOptions')
    })

    it('should return same singleton instance on subsequent calls', () => {
      resetGeminiTextClient()

      const result1 = createGeminiTextClient(config)
      const result2 = createGeminiTextClient(config)

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)

      if (result1.success && result2.success) {
        expect(result1.data).toBe(result2.data)
      }
    })
  })

  describe('Public API Contract', () => {
    it('should generate text with proper response format', async () => {
      const result = await client.generateText('create a logo')

      expect(result.success).toBe(true)

      if (result.success) {
        expect(typeof result.data).toBe('string')
        expect(result.data).toContain('Enhanced')
        expect(result.data.length).toBeGreaterThan(0)
      }
    })

    it('should handle different generation configurations', async () => {
      const lowTempResult = await client.generateText('test prompt', {
        temperature: 0.1,
      })
      const highTempResult = await client.generateText('test prompt', {
        temperature: 0.9,
      })

      expect(lowTempResult.success).toBe(true)
      expect(highTempResult.success).toBe(true)

      if (lowTempResult.success && highTempResult.success) {
        expect(typeof lowTempResult.data).toBe('string')
        expect(typeof highTempResult.data).toBe('string')
      }
    })

    it('should accept correlationId parameter', async () => {
      const correlationId = 'test-correlation-123'
      const result = await client.generateText('test prompt', {}, correlationId)

      expect(result.success).toBe(true)
    })

    it('should validate connection successfully', async () => {
      const result = await client.validateConnection()

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBe(true)
      }
    })
  })

  describe('Input Validation', () => {
    it('should reject empty prompt', async () => {
      const result = await client.generateText('')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('Empty prompt')
      }
    })

    it('should reject whitespace-only prompt', async () => {
      const result = await client.generateText('   ')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('Empty prompt')
      }
    })

    it('should reject prompt that exceeds maximum length', async () => {
      const longPrompt = 'a'.repeat(100001)
      const result = await client.generateText(longPrompt)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('too long')
      }
    })
  })

  describe('Error Handling', () => {
    it('should handle network errors gracefully', async () => {
      const result = await client.generateText('network error')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NetworkError)
        expect(result.error.message).toContain('Network error')
      }
    })

    it('should handle rate limit errors as non-retryable', async () => {
      const result = await client.generateText('rate limit')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message.toLowerCase()).toContain('rate limit')
      }
    })

    it('should handle quota exceeded scenarios', async () => {
      const result = await client.generateText('quota')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.suggestion.toLowerCase()).toContain('quota')
      }
    })

    it('should handle service degradation', async () => {
      const result = await client.generateText('degradation')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message.toLowerCase()).toContain('failed')
        expect(result.error.suggestion).toBeTruthy()
      }
    })
  })

  describe('Retry Integration', () => {
    it('should not retry on non-retryable errors like rate limit', async () => {
      // Reset and create fresh client with minimal retry config
      resetGeminiTextClient()
      vi.clearAllMocks()

      let callCount = 0
      mockGenerateContent.mockImplementation(() => {
        callCount++
        const error = new Error('Rate limit exceeded (429)')
        Object.assign(error, { status: 429 })
        throw error
      })

      const freshClient = createGeminiTextClient(config)
      if (!freshClient.success) throw new Error('Failed to create client')

      const result = await freshClient.data.generateText('test prompt')

      // Should only try once - no retry for 429 rate limit
      expect(callCount).toBe(1)
      expect(result.success).toBe(false)
    })

    it('should not retry on 401 unauthorized errors', async () => {
      // Reset and create fresh client
      resetGeminiTextClient()
      vi.clearAllMocks()

      let callCount = 0
      mockGenerateContent.mockImplementation(() => {
        callCount++
        const error = new Error('Unauthorized (401)')
        Object.assign(error, { status: 401 })
        throw error
      })

      const freshClient = createGeminiTextClient(config)
      if (!freshClient.success) throw new Error('Failed to create client')

      const result = await freshClient.data.generateText('test prompt')

      // Should only try once - no retry for 401
      expect(callCount).toBe(1)
      expect(result.success).toBe(false)
    })

    it('should not retry on 403 forbidden errors', async () => {
      // Reset and create fresh client
      resetGeminiTextClient()
      vi.clearAllMocks()

      let callCount = 0
      mockGenerateContent.mockImplementation(() => {
        callCount++
        const error = new Error('Forbidden (403)')
        Object.assign(error, { status: 403 })
        throw error
      })

      const freshClient = createGeminiTextClient(config)
      if (!freshClient.success) throw new Error('Failed to create client')

      const result = await freshClient.data.generateText('test prompt')

      // Should only try once - no retry for 403
      expect(callCount).toBe(1)
      expect(result.success).toBe(false)
    })
  })

  describe('Multimodal Support', () => {
    it('should handle text generation with input image', async () => {
      const result = await client.generateText('describe this image', {
        inputImage: 'base64encodedimagedata',
      })

      expect(result.success).toBe(true)
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gemini-3-flash-preview',
          contents: expect.arrayContaining([
            expect.objectContaining({
              parts: expect.arrayContaining([
                expect.objectContaining({
                  inlineData: expect.objectContaining({
                    data: 'base64encodedimagedata',
                    mimeType: 'image/jpeg', // Default when magic bytes not detected
                  }),
                }),
              ]),
            }),
          ]),
        })
      )
    })

    it('should detect PNG mime type from base64 magic bytes', async () => {
      // PNG magic bytes in base64: iVBORw
      const pngBase64 =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

      const result = await client.generateText('describe this PNG', {
        inputImage: pngBase64,
      })

      expect(result.success).toBe(true)
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          contents: expect.arrayContaining([
            expect.objectContaining({
              parts: expect.arrayContaining([
                expect.objectContaining({
                  inlineData: expect.objectContaining({
                    mimeType: 'image/png',
                  }),
                }),
              ]),
            }),
          ]),
        })
      )
    })

    it('should detect JPEG mime type from base64 magic bytes', async () => {
      // JPEG magic bytes in base64: /9j/
      const jpegBase64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRof'

      const result = await client.generateText('describe this JPEG', {
        inputImage: jpegBase64,
      })

      expect(result.success).toBe(true)
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          contents: expect.arrayContaining([
            expect.objectContaining({
              parts: expect.arrayContaining([
                expect.objectContaining({
                  inlineData: expect.objectContaining({
                    mimeType: 'image/jpeg',
                  }),
                }),
              ]),
            }),
          ]),
        })
      )
    })

    it('should handle text-only generation without inputImage', async () => {
      const result = await client.generateText('simple text prompt')

      expect(result.success).toBe(true)
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gemini-3-flash-preview',
          contents: 'simple text prompt',
        })
      )
    })
  })

  describe('System Instruction Support', () => {
    it('should pass systemInstruction to API when provided', async () => {
      const result = await client.generateText('test prompt', {
        systemInstruction: 'You are a helpful assistant',
      })

      expect(result.success).toBe(true)
      expect(mockGenerateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          systemInstruction: 'You are a helpful assistant',
        })
      )
    })

    it('should not include systemInstruction when not provided', async () => {
      const result = await client.generateText('test prompt')

      expect(result.success).toBe(true)
      const callArg = mockGenerateContent.mock.calls[0][0]
      expect(callArg).not.toHaveProperty('systemInstruction')
    })
  })
})
