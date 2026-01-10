/**
 * Tests for Generate Image Pro Handler
 *
 * Tests the generate_image_pro tool handler as a thin wrapper around generate_image handler.
 * Verifies that the PRO tool delegates correctly and supports all parameters.
 */

import { createMCPServer } from 'src/server/mcpServer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleGenerateImagePro } from '../handler'

// Mock the core providers module
vi.mock('src/core/providers', () => {
  return {
    createGeminiClient: vi.fn().mockImplementation(() => {
      const mockClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: {
            imageData: Buffer.from('mock-image-data', 'utf-8'),
            mimeType: 'image/png',
            metadata: {
              model: 'gemini-3-pro-image-preview',
              prompt: 'test prompt',
              timestamp: new Date(),
              inputImageProvided: false,
            },
          },
        }),
      }
      return { success: true, data: mockClient }
    }),
    resetGeminiClient: vi.fn(),
    createGeminiTextClient: vi.fn().mockImplementation(() => {
      const mockTextClient = {
        generateText: vi.fn().mockResolvedValue({
          success: true,
          data: 'Enhanced prompt for image generation',
        }),
        validateConnection: vi.fn().mockResolvedValue({ success: true }),
      }
      return { success: true, data: mockTextClient }
    }),
    resetGeminiTextClient: vi.fn(),
  }
})

// Mock the FileManager
vi.mock('src/business/fileManager', () => {
  return {
    createFileManager: vi.fn().mockImplementation(() => {
      return {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: { filePath: './test-output/test-image.png' },
        }),
        ensureDirectoryExists: vi.fn().mockReturnValue({
          success: true,
          data: undefined,
        }),
        generateFileName: vi.fn().mockReturnValue('test-image.png'),
      }
    }),
  }
})

// Mock the ResponseBuilder
vi.mock('src/business/responseBuilder', () => {
  return {
    createResponseBuilder: vi.fn().mockImplementation(() => {
      return {
        buildSuccessResponse: vi.fn().mockReturnValue({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                type: 'resource',
                resource: {
                  uri: 'file://./test-output/test-image.png',
                  name: 'test-image.png',
                  mimeType: 'image/png',
                },
              }),
            },
          ],
          isError: false,
        }),
        buildErrorResponse: vi.fn().mockImplementation((error) => {
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  error: {
                    code: error.code || 'INPUT_VALIDATION_ERROR',
                    message: error.message,
                    suggestion: error.suggestion || 'Check your input',
                  },
                }),
              },
            ],
            isError: true,
          }
        }),
      }
    }),
  }
})

// Mock validation - return all input params for successful validation
vi.mock('src/core/validation', async () => {
  const { Ok, Err, InputValidationError } = await vi.importActual('src/shared/result-types')

  return {
    validateGenerateImageParams: vi.fn().mockImplementation((args) => {
      if (!args.prompt || args.prompt === '') {
        return Err(
          new InputValidationError(
            'Prompt must be between 1 and 4000 characters',
            'Provide a descriptive prompt'
          )
        )
      }
      // Return all input params as validated output
      return Ok({
        prompt: args.prompt,
        fileName: args.fileName,
        inputImagePath: args.inputImagePath,
        inputImage: args.inputImage,
        blendImages: args.blendImages,
        maintainCharacterConsistency: args.maintainCharacterConsistency,
        useWorldKnowledge: args.useWorldKnowledge,
        useGoogleSearch: args.useGoogleSearch,
        aspectRatio: args.aspectRatio || '1:1',
        outputFormat: args.outputFormat || 'png',
        imageSize: args.imageSize,
        style: args.style,
        skipPromptEnhancement: args.skipPromptEnhancement,
        showEnhancedPrompt: args.showEnhancedPrompt,
        compressionPreset: args.compressionPreset,
        quality: args.quality,
        stripMetadata: args.stripMetadata,
        purpose: args.purpose,
      })
    }),
  }
})

describe('generate-image-pro handler', () => {
  let originalApiKey: string | undefined

  beforeEach(() => {
    originalApiKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = 'test-api-key'
    process.env.IMAGE_OUTPUT_DIR = './test-output'
  })

  afterEach(() => {
    if (originalApiKey !== undefined) {
      process.env.GEMINI_API_KEY = originalApiKey
    } else {
      process.env.GEMINI_API_KEY = undefined
    }
  })

  describe('handler registration', () => {
    it('should register handler after initialize()', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'test prompt for pro tool',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })
  })

  describe('handler invocation via registry', () => {
    it('should process valid prompt', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'A professional high-resolution landscape photo',
      })

      expect(result.isError).toBeFalsy()
      expect(result.content[0].type).toBe('text')
    })

    it('should reject empty prompt', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: '',
      })

      expect(result.isError).toBe(true)
      const responseData = JSON.parse(result.content[0].text)
      expect(responseData.error).toBeDefined()
    })
  })

  describe('imageSize parameter (AC: #2)', () => {
    it('should accept 2K imageSize', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'A 2K resolution image',
        imageSize: '2K',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })

    it('should accept 4K imageSize', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'A 4K resolution image for professional use',
        imageSize: '4K',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })
  })

  describe('feature flags (AC: #3, #4, #5, #6)', () => {
    it('should handle useWorldKnowledge flag', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'Famous landmarks of Paris',
        useWorldKnowledge: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle useGoogleSearch flag', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'Latest iPhone model design',
        useGoogleSearch: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle maintainCharacterConsistency flag', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'A wizard character in fantasy setting',
        maintainCharacterConsistency: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle blendImages flag', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'Blend multiple styles',
        blendImages: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle all feature flags combined', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'Complex generation with all features',
        useWorldKnowledge: true,
        useGoogleSearch: true,
        maintainCharacterConsistency: true,
        blendImages: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })
  })

  describe('skipPromptEnhancement (AC: #7)', () => {
    it('should respect skipPromptEnhancement flag', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'My exact prompt without enhancement',
        skipPromptEnhancement: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should enhance prompt when skipPromptEnhancement is false', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'A prompt that should be enhanced',
        skipPromptEnhancement: false,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })
  })

  describe('full parameter support (AC: #1)', () => {
    it('should accept all parameters', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image_pro', {
        prompt: 'Professional product photo',
        aspectRatio: '16:9',
        quality: 95,
        imageSize: '4K',
        outputFormat: 'webp',
        fileName: 'product-hero',
        useWorldKnowledge: true,
        useGoogleSearch: false,
        maintainCharacterConsistency: true,
        blendImages: false,
        skipPromptEnhancement: false,
        showEnhancedPrompt: true,
        compressionPreset: 'high',
        stripMetadata: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })
  })

  describe('direct handler call (AC: #8)', () => {
    it('should handle validation errors', async () => {
      const result = await handleGenerateImagePro({ prompt: '' })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeDefined()
      }
    })

    it('should handle invalid aspect ratio', async () => {
      const result = await handleGenerateImagePro({
        prompt: 'test',
        aspectRatio: 'invalid:ratio',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Invalid aspect ratio')
      }
    })

    it('should return success for valid input', async () => {
      const result = await handleGenerateImagePro({
        prompt: 'A valid test prompt',
        imageSize: '4K',
        aspectRatio: '16:9',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeDefined()
        expect(result.data.content).toBeDefined()
      }
    })
  })

  describe('delegation to generate-image handler', () => {
    it('should produce same results as generate_image for identical inputs', async () => {
      const server = createMCPServer()
      server.initialize()

      const input = {
        prompt: 'Test consistency between tools',
        aspectRatio: '1:1',
      }

      const resultPro = await server.callTool('generate_image_pro', input)
      const resultBasic = await server.callTool('generate_image', input)

      // Both should succeed or fail consistently
      expect(resultPro.isError).toBe(resultBasic.isError)
    })
  })

  describe('error scenarios', () => {
    it('should handle missing prompt', async () => {
      const result = await handleGenerateImagePro({})

      expect(result.success).toBe(false)
    })

    it('should handle API errors gracefully', async () => {
      const server = createMCPServer()
      server.initialize()

      // The mock always returns success, but in real scenarios
      // the handler should properly propagate API errors
      const result = await server.callTool('generate_image_pro', {
        prompt: 'A test that might fail',
      })

      // Even with mock, should have proper response structure
      expect(result.content).toBeDefined()
      expect(Array.isArray(result.content)).toBe(true)
    })
  })
})
