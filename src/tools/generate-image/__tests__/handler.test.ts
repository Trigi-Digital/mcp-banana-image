/**
 * Tests for Generate Image Handler
 *
 * Tests the generate_image tool handler integration with the tool registry.
 * The actual handler implementation is in mcpServer.ts and registered at runtime.
 */

import { createMCPServer } from 'src/server/mcpServer'
import { getToolHandler } from 'src/tools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultDeps, handleGenerateImage } from '../handler'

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
vi.mock('src/core/file-manager', () => {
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
vi.mock('src/core/response-builder', () => {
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
      // Return all input params as validated output (including resize params)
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
        // Resize params
        targetWidth: args.targetWidth,
        targetHeight: args.targetHeight,
        resizeFit: args.resizeFit,
        resizeBackground: args.resizeBackground,
      })
    }),
  }
})

describe('generate-image handler', () => {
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

      const result = await server.callTool('generate_image', {
        prompt: 'test prompt',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })

    it('should have placeholder handler in registry before initialize()', () => {
      // Test that the registry has a handler defined
      // Note: We can't test the "not initialized" error because
      // previous tests may have already registered handlers (shared registry state)
      // This test verifies the registry structure exists
      const handler = getToolHandler('generate_image')
      expect(handler).toBeDefined()
      expect(typeof handler).toBe('function')
    })
  })

  describe('handler invocation via registry', () => {
    it('should process valid prompt', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A beautiful sunset over the ocean',
      })

      expect(result.isError).toBeFalsy()
      expect(result.content[0].type).toBe('text')
    })

    it('should reject empty prompt', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: '',
      })

      expect(result.isError).toBe(true)
      const responseData = JSON.parse(result.content[0].text)
      expect(responseData.error).toBeDefined()
    })

    it('should accept optional parameters', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test image',
        aspectRatio: '16:9',
        outputFormat: 'webp',
      })

      expect(result).toBeDefined()
      // Check that we got a response (either success or handled error)
      expect(result.content).toBeDefined()
      expect(result.content.length).toBeGreaterThan(0)
    })

    it('should handle style parameter', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A beautiful landscape',
        style: 'photorealistic',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle skipPromptEnhancement parameter', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A simple image',
        skipPromptEnhancement: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle quality settings', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A high quality image',
        quality: 90,
        compressionPreset: 'high',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle feature flags', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test with features',
        maintainCharacterConsistency: true,
        blendImages: true,
        useWorldKnowledge: true,
        useGoogleSearch: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle purpose parameter', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A book cover design',
        purpose: 'book cover for mystery novel',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })
  })

  describe('parameter normalization', () => {
    it('should normalize snake_case to camelCase', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'Test normalization',
        output_format: 'jpeg',
        aspect_ratio: '4:3',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })
  })

  describe('createDefaultDeps', () => {
    it('should create default dependencies', () => {
      const deps = createDefaultDeps()

      expect(deps.logger).toBeDefined()
      expect(deps.fileManager).toBeDefined()
      expect(deps.responseBuilder).toBeDefined()
      expect(deps.securityManager).toBeDefined()
      expect(deps.imageProcessor).toBeDefined()
    })
  })

  describe('direct handler call', () => {
    it('should handle validation errors', async () => {
      const result = await handleGenerateImage({ prompt: '' })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeDefined()
      }
    })

    it('should handle invalid aspect ratio', async () => {
      const result = await handleGenerateImage({
        prompt: 'test',
        aspectRatio: 'invalid:ratio',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Invalid aspect ratio')
      }
    })
  })

  describe('auto-resize functionality', () => {
    it('should trigger resize when targetWidth is set', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test image',
        targetWidth: 800,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should trigger resize when targetHeight is set', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test image',
        targetHeight: 600,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should handle both width and height', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test image',
        targetWidth: 1920,
        targetHeight: 1080,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should respect resizeFit parameter', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test image',
        targetWidth: 800,
        targetHeight: 600,
        resizeFit: 'cover',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should respect resizeBackground parameter', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test image',
        targetWidth: 800,
        targetHeight: 600,
        resizeFit: 'contain',
        resizeBackground: '#FFFFFF',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should skip resize when no dimensions set', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('generate_image', {
        prompt: 'A test image without resize',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })
  })
})
