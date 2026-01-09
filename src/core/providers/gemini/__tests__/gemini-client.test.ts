/**
 * Tests for refactored GeminiClient with ImageProvider contract
 */

import { isImageProvider } from 'src/core/contracts'
import type { Config } from 'src/shared/config'
import { GeminiAPIError, NetworkError } from 'src/shared/result-types'
import type { MockedFunction } from 'vitest'
import { createGeminiClient, resetGeminiClient } from '../gemini-client'

// Mock @google/genai
vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn(),
}))

// Mock the Gemini client instance structure
const mockGeminiClientInstance = {
  models: {
    generateContent: vi.fn(),
  },
}

const { GoogleGenAI } = await import('@google/genai')
const mockGoogleGenAI = vi.mocked(GoogleGenAI) as MockedFunction<typeof GoogleGenAI>

describe('gemini-client', () => {
  const testConfig: Config = {
    geminiApiKey: 'test-api-key-12345',
    imageOutputDir: './output',
    apiTimeout: 30000,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    resetGeminiClient() // Reset singleton before each test
    mockGoogleGenAI.mockReturnValue(mockGeminiClientInstance as any)
  })

  describe('createGeminiClient', () => {
    it('should create client implementing ImageProvider interface', () => {
      const result = createGeminiClient(testConfig)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(isImageProvider(result.data)).toBe(true)
        expect(typeof result.data.generateImage).toBe('function')
      }
    })

    it('should create client with correct model configuration', () => {
      const result = createGeminiClient(testConfig)

      expect(result.success).toBe(true)
      expect(mockGoogleGenAI).toHaveBeenCalledWith({ apiKey: testConfig.geminiApiKey })
    })

    it('should create client with custom baseUrl when geminiBaseUrl is provided', () => {
      const configWithBaseUrl: Config = {
        ...testConfig,
        geminiBaseUrl: 'https://custom-endpoint.example.com',
      }

      const result = createGeminiClient(configWithBaseUrl)

      expect(result.success).toBe(true)
      expect(mockGoogleGenAI).toHaveBeenCalledWith({
        apiKey: configWithBaseUrl.geminiApiKey,
        httpOptions: {
          baseUrl: 'https://custom-endpoint.example.com',
        },
      })
    })

    it('should return singleton instance on subsequent calls', () => {
      const result1 = createGeminiClient(testConfig)
      const result2 = createGeminiClient(testConfig)

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      if (result1.success && result2.success) {
        expect(result1.data).toBe(result2.data)
      }
      // GoogleGenAI should only be called once
      expect(mockGoogleGenAI).toHaveBeenCalledTimes(1)
    })

    it('should return error when API key is invalid', () => {
      mockGoogleGenAI.mockImplementation(() => {
        throw new Error('Invalid API key')
      })

      const result = createGeminiClient(testConfig)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('Failed to initialize Gemini client')
      }
    })
  })

  describe('GeminiClient.generateImage', () => {
    it('should generate image successfully with text prompt only', async () => {
      const mockResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: 'base64-image-data',
                      mimeType: 'image/png',
                    },
                  },
                ],
              },
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi.fn().mockResolvedValue(mockResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate a beautiful landscape',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imageData).toBeInstanceOf(Buffer)
        expect(result.data.mimeType).toBe('image/png')
        expect(result.data.metadata.model).toBe('gemini-3-pro-image-preview')
        expect(result.data.metadata.prompt).toBe('Generate a beautiful landscape')
        expect(result.data.metadata.inputImageProvided).toBe(false)
        expect(result.data.metadata.timestamp).toBeInstanceOf(Date)
      }
    })

    it('should generate image successfully with input image and prompt', async () => {
      resetGeminiClient()
      const mockResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: 'base64-enhanced-image-data',
                      mimeType: 'image/jpeg',
                    },
                  },
                ],
              },
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi.fn().mockResolvedValue(mockResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const inputImageBuffer = Buffer.from(
        `${'fake-input-image-data-'.repeat(10)}padding-to-make-it-long-enough-for-validation`
      )
      const inputImageBase64 = inputImageBuffer.toString('base64')

      const result = await client.generateImage({
        prompt: 'Enhance this image',
        inputImage: inputImageBase64,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imageData).toBeInstanceOf(Buffer)
        expect(result.data.metadata.inputImageProvided).toBe(true)
        expect(result.data.mimeType).toBe('image/jpeg')
      }
    })

    it('should accept correlationId parameter for tracing', async () => {
      resetGeminiClient()
      const mockResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: 'base64-image-data',
                      mimeType: 'image/png',
                    },
                  },
                ],
              },
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi.fn().mockResolvedValue(mockResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage(
        { prompt: 'Test prompt' },
        'custom-correlation-id-123'
      )

      expect(result.success).toBe(true)
    })

    it('should return GeminiAPIError when API returns error', async () => {
      resetGeminiClient()
      const apiError = new Error('API quota exceeded')
      mockGeminiClientInstance.models.generateContent = vi.fn().mockRejectedValue(apiError)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate image',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('Failed to generate image')
      }
    })

    it('should return NetworkError for network-related failures', async () => {
      resetGeminiClient()
      const networkError = new Error('ECONNRESET') as Error & { code: string }
      networkError.code = 'ECONNRESET'
      mockGeminiClientInstance.models.generateContent = vi.fn().mockRejectedValue(networkError)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate image',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(NetworkError)
        expect(result.error.message).toContain('Network error')
      }
    })

    it('should return GeminiAPIError when response is malformed', async () => {
      resetGeminiClient()
      const mockMalformedResponse = {
        response: {
          candidates: [],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi
        .fn()
        .mockResolvedValue(mockMalformedResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate image',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('No image generated')
      }
    })

    it('should handle prompt feedback blocking with safety reasons', async () => {
      resetGeminiClient()
      const mockBlockedResponse = {
        response: {
          promptFeedback: {
            blockReason: 'SAFETY',
          },
          candidates: [],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi
        .fn()
        .mockResolvedValue(mockBlockedResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate violent content',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('Image generation blocked')
        expect(result.error.message).toContain('safety reasons')
      }
    })

    it('should handle finish reason IMAGE_SAFETY', async () => {
      resetGeminiClient()
      const mockSafetyStoppedResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [],
              },
              finishReason: 'IMAGE_SAFETY',
              safetyRatings: [
                {
                  category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
                  blocked: true,
                },
              ],
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi
        .fn()
        .mockResolvedValue(mockSafetyStoppedResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate inappropriate image',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('Image generation stopped')
      }
    })

    it('should handle finish reason MAX_TOKENS', async () => {
      resetGeminiClient()
      const mockMaxTokensResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [],
              },
              finishReason: 'MAX_TOKENS',
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi
        .fn()
        .mockResolvedValue(mockMaxTokensResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate extremely complex scene',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('Maximum token limit reached')
      }
    })

    it('should handle prohibited content blocking', async () => {
      resetGeminiClient()
      const mockProhibitedResponse = {
        response: {
          promptFeedback: {
            blockReason: 'PROHIBITED_CONTENT',
          },
          candidates: [],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi
        .fn()
        .mockResolvedValue(mockProhibitedResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate prohibited content',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('prohibited content')
      }
    })
  })

  describe('GeminiClient.generateImage with options', () => {
    it('should call API with aspectRatio config', async () => {
      resetGeminiClient()
      const mockResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: 'base64-image-data-16-9',
                      mimeType: 'image/png',
                    },
                  },
                ],
              },
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi.fn().mockResolvedValue(mockResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'test prompt',
        aspectRatio: '16:9',
      })

      expect(result.success).toBe(true)
      expect(mockGeminiClientInstance.models.generateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          config: expect.objectContaining({
            imageConfig: expect.objectContaining({
              aspectRatio: '16:9',
            }),
          }),
        })
      )
    })

    it('should call API with useGoogleSearch tools', async () => {
      resetGeminiClient()
      const mockResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: 'base64-grounded-image',
                      mimeType: 'image/png',
                    },
                  },
                ],
              },
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi.fn().mockResolvedValue(mockResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Generate current weather map',
        useGoogleSearch: true,
      })

      expect(result.success).toBe(true)
      expect(mockGeminiClientInstance.models.generateContent).toHaveBeenCalledWith(
        expect.objectContaining({
          tools: [{ googleSearch: {} }],
        })
      )
    })

    it('should not include tools when useGoogleSearch is false', async () => {
      resetGeminiClient()
      const mockResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: 'base64-image',
                      mimeType: 'image/png',
                    },
                  },
                ],
              },
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi.fn().mockResolvedValue(mockResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      await client.generateImage({
        prompt: 'Generate image',
        useGoogleSearch: false,
      })

      const callArg = mockGeminiClientInstance.models.generateContent.mock.calls[0]?.[0]
      expect(callArg).not.toHaveProperty('tools')
    })
  })

  describe('resetGeminiClient', () => {
    it('should reset singleton instance', () => {
      const result1 = createGeminiClient(testConfig)
      expect(result1.success).toBe(true)

      resetGeminiClient()

      const result2 = createGeminiClient(testConfig)
      expect(result2.success).toBe(true)

      // GoogleGenAI should be called twice after reset
      expect(mockGoogleGenAI).toHaveBeenCalledTimes(2)
    })
  })

  describe('inputImage validation', () => {
    it('should reject empty base64 inputImage', async () => {
      resetGeminiClient()
      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Enhance this image',
        inputImage: '',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('empty base64 string')
      }
    })

    it('should reject malformed base64 inputImage', async () => {
      resetGeminiClient()
      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Enhance this image',
        inputImage: '!!!invalid-base64-with-special-chars-@#$%^&*()',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('malformed base64')
      }
    })

    it('should reject base64 data that is too short', async () => {
      resetGeminiClient()
      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      const result = await client.generateImage({
        prompt: 'Enhance this image',
        inputImage: 'YWJj', // "abc" in base64 - too short
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(GeminiAPIError)
        expect(result.error.message).toContain('too short')
      }
    })

    it('should detect PNG mime type from magic bytes', async () => {
      resetGeminiClient()
      const mockResponse = {
        response: {
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      data: 'base64-result-image',
                      mimeType: 'image/png',
                    },
                  },
                ],
              },
            },
          ],
        },
      }

      mockGeminiClientInstance.models.generateContent = vi.fn().mockResolvedValue(mockResponse)

      const clientResult = createGeminiClient(testConfig)
      expect(clientResult.success).toBe(true)

      if (!clientResult.success) return
      const client = clientResult.data

      // PNG magic bytes in base64 - actual 2x2 transparent PNG (long enough for validation)
      const pngBase64 =
        'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mNgYGBgYGBgYGBgYAAABQAB+zzHSgAAAABJRU5ErkJggg=='

      await client.generateImage({
        prompt: 'Process this PNG',
        inputImage: pngBase64,
      })

      expect(mockGeminiClientInstance.models.generateContent).toHaveBeenCalledWith(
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
  })
})
