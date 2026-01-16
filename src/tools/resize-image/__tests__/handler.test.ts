/**
 * Tests for Resize Image Handler
 *
 * Tests the resize_image tool handler for image resizing without AI processing.
 */

import { createMCPServer } from 'src/server/mcpServer'
import { getToolHandler } from 'src/tools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultDeps, handleResizeImage } from '../handler'

vi.mock('node:fs/promises', () => {
  return {
    readFile: vi.fn().mockImplementation((filePath: string) => {
      if (filePath.includes('nonexistent')) {
        const error = new Error('File not found') as NodeJS.ErrnoException
        error.code = 'ENOENT'
        return Promise.reject(error)
      }
      if (filePath.includes('noaccess')) {
        const error = new Error('Permission denied') as NodeJS.ErrnoException
        error.code = 'EACCES'
        return Promise.reject(error)
      }
      if (filePath.includes('empty')) {
        return Promise.resolve(Buffer.alloc(0))
      }
      return Promise.resolve(Buffer.from('mock-png-image-data', 'utf-8'))
    }),
  }
})

vi.mock('src/core/file-manager', () => {
  return {
    createFileManager: vi.fn().mockImplementation(() => {
      return {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: {
            filePath: './test-output/resized-image.png',
            fileUri: 'file:///test-output/resized-image.png',
            bytesWritten: 1234,
          },
        }),
        ensureDirectoryExists: vi.fn().mockReturnValue({
          success: true,
          data: undefined,
        }),
        generateFileName: vi.fn().mockReturnValue('resized-image.png'),
      }
    }),
  }
})

vi.mock('src/core/response-builder', () => {
  return {
    createResponseBuilder: vi.fn().mockImplementation(() => {
      return {
        buildSuccess: vi.fn().mockResolvedValue({
          content: [
            {
              type: 'text',
              text: 'Image saved successfully: resized-image.png',
            },
            {
              type: 'image',
              data: 'bW9jay1yZXNpemVkLWltYWdlLWRhdGE=',
              mimeType: 'image/png',
            },
            {
              type: 'resource',
              resource: {
                uri: 'file:///test-output/resized-image.png',
                name: 'resized-image.png',
                mimeType: 'image/png',
              },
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

vi.mock('src/core/image-processor', () => {
  return {
    createImageProcessor: vi.fn().mockImplementation(() => {
      return {
        resize: vi.fn().mockImplementation((input: Buffer, options: any) => {
          if (input.length === 0) {
            return {
              success: false,
              error: {
                code: 'CORRUPT_IMAGE',
                message: 'Invalid or corrupt image data',
                suggestion: 'Provide a valid image file',
                retryable: false,
              },
            }
          }
          return {
            success: true,
            data: {
              buffer: Buffer.from('mock-resized-image-data', 'utf-8'),
              format: options.outputFormat || 'png',
              size: 1234,
              width: options.width || 800,
              height: options.height || 600,
              metadata: {
                width: options.width || 800,
                height: options.height || 600,
                format: options.outputFormat || 'png',
              },
            },
          }
        }),
        convert: vi.fn(),
      }
    }),
    FORMAT_EXTENSIONS: {
      png: '.png',
      jpeg: '.jpg',
      webp: '.webp',
      avif: '.avif',
    },
    RESIZE_FIT_MODES: ['cover', 'contain', 'fill', 'inside', 'outside'],
    OUTPUT_FORMATS: ['png', 'jpeg', 'webp', 'avif'],
    COMPRESSION_PRESETS: ['lossless', 'high', 'balanced', 'maximum'],
  }
})

vi.mock('src/shared/security', () => {
  return {
    createSecurityManager: vi.fn().mockImplementation(() => {
      return {
        sanitizeFilePath: vi.fn().mockImplementation((inputPath: string) => {
          if (inputPath.includes('..')) {
            return {
              success: false,
              error: {
                code: 'SECURITY_ERROR',
                message: 'Path validation failed: traversal sequences detected.',
                suggestion: 'Use a direct file path without ".." components.',
              },
            }
          }
          return { success: true, data: inputPath }
        }),
        validatePath: vi.fn().mockReturnValue({ success: true, data: '/safe/path' }),
        validateImageFile: vi.fn().mockReturnValue({ success: true, data: undefined }),
      }
    }),
    sanitizePrompt: vi.fn().mockImplementation((prompt: string) => prompt),
  }
})

vi.mock('src/shared/config', () => {
  return {
    getConfig: vi.fn().mockReturnValue({
      success: true,
      data: {
        imageOutputDir: './test-output',
        apiKey: 'test-key',
      },
    }),
  }
})

describe('resize-image handler', () => {
  let originalApiKey: string | undefined

  beforeEach(() => {
    originalApiKey = process.env['GEMINI_API_KEY']
    process.env['GEMINI_API_KEY'] = 'test-api-key'
    vi.clearAllMocks()
  })

  afterEach(() => {
    if (originalApiKey !== undefined) {
      process.env['GEMINI_API_KEY'] = originalApiKey
    } else {
      process.env['GEMINI_API_KEY'] = undefined
    }
  })

  describe('createDefaultDeps', () => {
    it('should create default dependencies', () => {
      const deps = createDefaultDeps()
      expect(deps).toHaveProperty('logger')
      expect(deps).toHaveProperty('fileManager')
      expect(deps).toHaveProperty('responseBuilder')
      expect(deps).toHaveProperty('securityManager')
      expect(deps).toHaveProperty('imageProcessor')
    })
  })

  describe('handleResizeImage', () => {
    it('should successfully resize image with width only', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }
    })

    it('should successfully resize image with height only', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        height: 600,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }
    })

    it('should successfully resize image with both dimensions', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
        height: 600,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }
    })

    it('should successfully resize with fit mode', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
        height: 600,
        fit: 'contain',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }
    })

    it('should successfully resize with output format', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
        outputFormat: 'webp',
      })

      expect(result.success).toBe(true)
    })

    it('should normalize parameter aliases', async () => {
      const result = await handleResizeImage({
        input_path: '/valid/image.png',
        without_enlargement: true,
        output_format: 'jpeg',
        width: 400,
      })

      expect(result.success).toBe(true)
    })

    it('should return error when neither width nor height provided', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
      })

      expect(result.success).toBe(false)
    })

    it('should return error for missing inputPath', async () => {
      const result = await handleResizeImage({
        width: 800,
      })

      expect(result.success).toBe(false)
    })

    it('should block path traversal attempts', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/../../../etc/passwd',
        width: 800,
      })

      expect(result.success).toBe(false)
    })

    it('should block URL paths (SSRF prevention)', async () => {
      const httpResult = await handleResizeImage({
        inputPath: 'http://evil.com/image.png',
        width: 800,
      })
      expect(httpResult.success).toBe(false)

      const httpsResult = await handleResizeImage({
        inputPath: 'https://evil.com/image.png',
        width: 800,
      })
      expect(httpsResult.success).toBe(false)
    })

    it('should return error for nonexistent file', async () => {
      const result = await handleResizeImage({
        inputPath: '/nonexistent/image.png',
        width: 800,
      })

      expect(result.success).toBe(false)
    })

    it('should return error for permission denied', async () => {
      const result = await handleResizeImage({
        inputPath: '/noaccess/image.png',
        width: 800,
      })

      expect(result.success).toBe(false)
    })

    it('should return error for empty file', async () => {
      const result = await handleResizeImage({
        inputPath: '/empty/image.png',
        width: 800,
      })

      expect(result.success).toBe(false)
    })

    it('should use custom fileName when provided', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
        fileName: 'custom-output',
      })

      expect(result.success).toBe(true)
    })

    it('should handle withoutEnlargement option', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
        withoutEnlargement: true,
      })

      expect(result.success).toBe(true)
    })

    it('should handle withoutReduction option', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
        withoutReduction: true,
      })

      expect(result.success).toBe(true)
    })

    it('should handle background color option', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
        height: 600,
        fit: 'contain',
        background: '#FFFFFF',
      })

      expect(result.success).toBe(true)
    })
  })

  describe('MCP Server Integration', () => {
    it('should register resize_image handler after server initialization', () => {
      const server = createMCPServer()
      server.initialize()

      const handler = getToolHandler('resize_image')
      expect(handler).toBeDefined()
    })

    it('should handle resize_image tool call through MCP server', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('resize_image', {
        inputPath: '/valid/image.png',
        width: 800,
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })
  })

  describe('Response Format (ADR-005)', () => {
    it('should return response with text, image, and resource content', async () => {
      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.content).toBeDefined()
        expect(Array.isArray(result.data.content)).toBe(true)
        expect(result.data.isError).toBe(false)
      }
    })
  })

  describe('No API Calls (AC#1)', () => {
    it('should not make any Gemini API calls', async () => {
      const deps = createDefaultDeps()

      expect(deps).not.toHaveProperty('geminiClient')
      expect(deps).not.toHaveProperty('geminiTextClient')
      expect(deps).not.toHaveProperty('promptEnhancer')

      const result = await handleResizeImage({
        inputPath: '/valid/image.png',
        width: 800,
      })

      expect(result.success).toBe(true)
    })
  })
})
