/**
 * Tests for Edit Image Handler
 *
 * Tests the edit_image tool handler integration with the tool registry.
 */

import { createMCPServer } from 'src/server/mcpServer'
import { getToolHandler } from 'src/tools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultDeps, handleEditImage } from '../handler'

// Mock the core providers module
vi.mock('src/core/providers', () => {
  return {
    createGeminiClient: vi.fn().mockImplementation(() => {
      const mockClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: {
            imageData: Buffer.from('mock-edited-image-data', 'utf-8'),
            mimeType: 'image/png',
            metadata: {
              model: 'gemini-3-pro-image-preview',
              prompt: 'edit prompt',
              timestamp: new Date(),
              inputImageProvided: true,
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
          data: 'Enhanced prompt for image editing',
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
          data: { filePath: './test-output/edited-image.png' },
        }),
        ensureDirectoryExists: vi.fn().mockReturnValue({
          success: true,
          data: undefined,
        }),
        generateFileName: vi.fn().mockReturnValue('edited-image.png'),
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
                  uri: 'file://./test-output/edited-image.png',
                  name: 'edited-image.png',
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

// Mock edit-image-loader
vi.mock('src/core/validation', async () => {
  const { Ok, Err, InputValidationError } = await vi.importActual('src/shared/result-types')

  return {
    loadEditImage: vi.fn().mockImplementation((inputImagePath, inputImage) => {
      if (!inputImagePath && !inputImage) {
        return Err(
          new InputValidationError(
            'Edit image loading failed: no image provided.',
            'Provide either inputImagePath or inputImage'
          )
        )
      }

      // Simulate file not found
      if (inputImagePath === '/nonexistent/image.png') {
        return Err(
          new InputValidationError(
            'Edit image loading failed: file not found at /nonexistent/image.png.',
            'Check the file path and ensure the file exists'
          )
        )
      }

      return Ok({
        base64: 'mockBase64Data',
        mimeType: 'image/png',
        width: 1024,
        height: 768,
        size: 102400,
      })
    }),
    loadEditImageFromPath: vi.fn(),
    loadEditImageFromBase64: vi.fn(),
    createEditImageLoader: vi.fn(),
  }
})

describe('edit-image handler', () => {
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

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Remove the background',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })

    it('should have placeholder handler in registry before initialize()', () => {
      const handler = getToolHandler('edit_image')
      expect(handler).toBeDefined()
      expect(typeof handler).toBe('function')
    })
  })

  describe('handler invocation via registry', () => {
    it('should process valid edit request with file path', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Remove the background',
      })

      expect(result.isError).toBeFalsy()
      expect(result.content[0].type).toBe('text')
    })

    it('should process valid edit request with base64 input', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImage: 'base64encodeddata',
        editPrompt: 'Add a sunset background',
      })

      expect(result.isError).toBeFalsy()
      expect(result.content[0].type).toBe('text')
    })

    it('should reject missing image source', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        editPrompt: 'Remove the background',
      })

      expect(result.isError).toBe(true)
      const responseData = JSON.parse(result.content[0].text)
      expect(responseData.error).toBeDefined()
    })

    it('should reject empty editPrompt', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        editPrompt: '',
      })

      expect(result.isError).toBe(true)
    })

    it('should accept optional parameters', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Crop to square format',
        aspectRatio: '1:1',
        preserveStyle: false,
        fileName: 'my-edited-image',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
      expect(result.content.length).toBeGreaterThan(0)
    })

    it('should handle preserveStyle true (default)', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Add some clouds',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })

    it('should handle preserveStyle false', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Convert to watercolor style',
        preserveStyle: false,
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })

    it('should handle aspect ratio change', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Extend the background',
        aspectRatio: '16:9',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })

    it('should handle both inputImagePath and inputImage provided (path takes priority)', async () => {
      const server = createMCPServer()
      server.initialize()

      // When both are provided, the handler should process successfully
      // The loadEditImage function determines priority (path is checked first)
      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        inputImage: 'base64encodeddata',
        editPrompt: 'Edit with both inputs',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })
  })

  describe('error handling', () => {
    it('should handle invalid file path', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/nonexistent/image.png',
        editPrompt: 'Edit this',
      })

      expect(result.isError).toBe(true)
      const responseData = JSON.parse(result.content[0].text)
      expect(responseData.error).toBeDefined()
    })

    it('should handle invalid aspect ratio', async () => {
      const result = await handleEditImage({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Crop this',
        aspectRatio: 'invalid:ratio',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Invalid option')
      }
    })
  })

  describe('parameter normalization', () => {
    it('should normalize snake_case to camelCase', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        input_image_path: '/path/to/image.png',
        edit_prompt: 'Test normalization',
        aspect_ratio: '4:3',
        preserve_style: true,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })

    it('should normalize instruction to editPrompt', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        instruction: 'Remove the background',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })

    it('should normalize prompt to editPrompt', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('edit_image', {
        inputImagePath: '/path/to/image.png',
        prompt: 'Add some text',
      })

      expect(result).toBeDefined()
      expect(result.isError).toBeFalsy()
    })
  })

  describe('createDefaultDeps', () => {
    it('should create default dependencies', () => {
      const deps = createDefaultDeps()

      expect(deps.logger).toBeDefined()
      expect(deps.fileManager).toBeDefined()
      expect(deps.responseBuilder).toBeDefined()
      expect(deps.securityManager).toBeDefined()
    })
  })

  describe('direct handler call', () => {
    it('should handle validation errors', async () => {
      const result = await handleEditImage({
        inputImagePath: '/path/to/image.png',
        editPrompt: '',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeDefined()
      }
    })

    it('should handle missing image source', async () => {
      const result = await handleEditImage({
        editPrompt: 'Edit this',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image provided')
      }
    })

    it('should handle successful edit', async () => {
      const result = await handleEditImage({
        inputImagePath: '/path/to/valid/image.png',
        editPrompt: 'Remove the background',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeDefined()
        expect(result.data.isError).toBeFalsy()
      }
    })
  })
})
