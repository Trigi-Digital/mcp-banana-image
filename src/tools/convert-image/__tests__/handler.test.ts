/**
 * Tests for Convert Image Handler
 *
 * Tests the convert_image tool handler for format conversion without AI processing.
 */

import { createMCPServer } from 'src/server/mcpServer'
import { getToolHandler } from 'src/tools'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDefaultDeps, handleConvertImage } from '../handler'

// Mock fs/promises for file reading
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
      // Return mock PNG image data
      return Promise.resolve(Buffer.from('mock-png-image-data', 'utf-8'))
    }),
  }
})

// Mock the FileManager
vi.mock('src/core/file-manager', () => {
  return {
    createFileManager: vi.fn().mockImplementation(() => {
      return {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: {
            filePath: './test-output/converted-image.webp',
            fileUri: 'file:///test-output/converted-image.webp',
            bytesWritten: 1234,
          },
        }),
        ensureDirectoryExists: vi.fn().mockReturnValue({
          success: true,
          data: undefined,
        }),
        generateFileName: vi.fn().mockReturnValue('converted-image.webp'),
      }
    }),
  }
})

// Mock the ResponseBuilder
vi.mock('src/core/response-builder', () => {
  return {
    createResponseBuilder: vi.fn().mockImplementation(() => {
      return {
        buildSuccess: vi.fn().mockResolvedValue({
          content: [
            {
              type: 'text',
              text: 'Image saved successfully: converted-image.webp',
            },
            {
              type: 'image',
              data: 'bW9jay1jb252ZXJ0ZWQtaW1hZ2UtZGF0YQ==',
              mimeType: 'image/webp',
            },
            {
              type: 'resource',
              resource: {
                uri: 'file:///test-output/converted-image.webp',
                name: 'converted-image.webp',
                mimeType: 'image/webp',
              },
            },
          ],
          isError: false,
        }),
        buildSuccessResponse: vi.fn().mockReturnValue({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                type: 'resource',
                resource: {
                  uri: 'file://./test-output/converted-image.webp',
                  name: 'converted-image.webp',
                  mimeType: 'image/webp',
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

// Mock the ImageProcessor
vi.mock('src/core/image-processor', () => {
  return {
    createImageProcessor: vi.fn().mockImplementation(() => {
      return {
        convert: vi.fn().mockImplementation((input: Buffer, options: any) => {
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
              buffer: Buffer.from('mock-converted-image-data', 'utf-8'),
              format: options.outputFormat,
              size: 1234,
              metadata: {
                width: 1024,
                height: 768,
                format: options.outputFormat,
              },
            },
          }
        }),
      }
    }),
    // Export constants required by schema files
    OUTPUT_FORMATS: ['png', 'jpeg', 'webp', 'avif'] as const,
    COMPRESSION_PRESETS: ['lossless', 'high', 'balanced', 'maximum'] as const,
    RESIZE_FIT_MODES: ['cover', 'contain', 'fill', 'inside', 'outside'] as const,
    FORMAT_EXTENSIONS: { png: '.png', jpeg: '.jpg', webp: '.webp', avif: '.avif' },
    FORMAT_MIME_TYPES: {
      png: 'image/png',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      avif: 'image/avif',
    },
  }
})

// Mock the SecurityManager
vi.mock('src/shared/security', () => {
  return {
    createSecurityManager: vi.fn().mockImplementation(() => {
      return {
        sanitizeFilePath: vi.fn().mockImplementation((inputPath: string) => {
          // Simulate path traversal detection
          if (inputPath.includes('..')) {
            return {
              success: false,
              error: {
                code: 'SECURITY_ERROR',
                message:
                  'Path validation failed: traversal sequences detected. Use a direct file path without ".." components.',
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

// Mock config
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

describe('convert-image handler', () => {
  let originalApiKey: string | undefined

  beforeEach(() => {
    // Save original env
    originalApiKey = process.env['GEMINI_API_KEY']
    process.env['GEMINI_API_KEY'] = 'test-api-key'
    vi.clearAllMocks()
  })

  afterEach(() => {
    // Restore original env
    if (originalApiKey !== undefined) {
      process.env['GEMINI_API_KEY'] = originalApiKey
    } else {
      // Biome prefers undefined assignment over delete for performance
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

  describe('handleConvertImage', () => {
    it('should successfully convert PNG to WebP', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }
    })

    it('should successfully convert with compression preset', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'jpeg',
        compressionPreset: 'balanced',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }
    })

    it('should successfully convert with custom quality', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'webp',
        quality: 85,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }
    })

    it('should handle metadata stripping (default true)', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'jpeg',
        // stripMetadata defaults to true
      })

      expect(result.success).toBe(true)
    })

    it('should normalize parameter aliases', async () => {
      // Test snake_case aliases
      const result = await handleConvertImage({
        input_path: '/valid/image.png',
        output_format: 'webp',
        compression_preset: 'high',
        strip_metadata: false,
      })

      expect(result.success).toBe(true)
    })

    it('should return error for missing inputPath', async () => {
      const result = await handleConvertImage({
        outputFormat: 'webp',
      })

      expect(result.success).toBe(false)
    })

    it('should return error for missing outputFormat', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
      })

      expect(result.success).toBe(false)
    })

    it('should return error for invalid output format', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'gif' as any, // Invalid format
      })

      expect(result.success).toBe(false)
    })

    it('should block path traversal attempts', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/../../../etc/passwd',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(false)
    })

    it('should block URL paths (SSRF prevention)', async () => {
      const httpResult = await handleConvertImage({
        inputPath: 'http://evil.com/image.png',
        outputFormat: 'webp',
      })
      expect(httpResult.success).toBe(false)

      const httpsResult = await handleConvertImage({
        inputPath: 'https://evil.com/image.png',
        outputFormat: 'webp',
      })
      expect(httpsResult.success).toBe(false)
    })

    it('should return error for nonexistent file', async () => {
      const result = await handleConvertImage({
        inputPath: '/nonexistent/image.png',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(false)
    })

    it('should return error for permission denied', async () => {
      const result = await handleConvertImage({
        inputPath: '/noaccess/image.png',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(false)
    })

    it('should return error for empty file', async () => {
      const result = await handleConvertImage({
        inputPath: '/empty/image.png',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(false)
    })

    it('should use custom fileName when provided', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'jpeg',
        fileName: 'custom-output',
      })

      expect(result.success).toBe(true)
    })

    it('should preserve input filename when no custom fileName provided', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/my-photo.png',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(true)
    })
  })

  describe('MCP Server Integration', () => {
    it('should register convert_image handler after server initialization', () => {
      // Create and initialize server
      const server = createMCPServer()
      server.initialize()

      // Get handler from registry
      const handler = getToolHandler('convert_image')
      expect(handler).toBeDefined()
    })

    it('should handle convert_image tool call through MCP server', async () => {
      const server = createMCPServer()
      server.initialize()

      const result = await server.callTool('convert_image', {
        inputPath: '/valid/image.png',
        outputFormat: 'webp',
      })

      expect(result).toBeDefined()
      expect(result.content).toBeDefined()
    })
  })

  describe('Response Format (ADR-005)', () => {
    it('should return response with text, image, and resource content', async () => {
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'webp',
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
      // The convert_image handler does NOT import or use createGeminiClient
      // This test verifies that by checking the handler doesn't include Gemini dependency
      const deps = createDefaultDeps()

      // Verify no geminiClient in deps
      expect(deps).not.toHaveProperty('geminiClient')
      expect(deps).not.toHaveProperty('geminiTextClient')
      expect(deps).not.toHaveProperty('promptEnhancer')

      // Successful conversion should work without any API
      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(true)
    })
  })

  describe('Error Handling Edge Cases', () => {
    it('should return error when output path sanitization fails', async () => {
      // Create custom deps with failing securityManager for output path
      const mockSecurityManager = {
        sanitizeFilePath: vi.fn().mockImplementation((path: string) => {
          // First call (input path) succeeds, second call (output path) fails
          if (path.includes('test-output')) {
            return {
              success: false,
              error: {
                code: 'SECURITY_ERROR',
                message: 'Output path validation failed',
                suggestion: 'Use a valid output directory',
              },
            }
          }
          return { success: true, data: path }
        }),
        validatePath: vi.fn().mockReturnValue({ success: true, data: '/safe/path' }),
        validateImageFile: vi.fn().mockReturnValue({ success: true, data: undefined }),
      }

      const result = await handleConvertImage(
        {
          inputPath: '/valid/image.png',
          outputFormat: 'webp',
        },
        { securityManager: mockSecurityManager as any }
      )

      expect(result.success).toBe(false)
    })

    it('should return error when file save fails', async () => {
      // Create custom deps with failing fileManager
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: false,
          error: {
            code: 'FILE_OPERATION_ERROR',
            message: 'Failed to save image: disk full',
            suggestion: 'Free up disk space and try again',
          },
        }),
        ensureDirectoryExists: vi.fn().mockReturnValue({ success: true, data: undefined }),
        generateFileName: vi.fn().mockReturnValue('converted-image.webp'),
      }

      const result = await handleConvertImage(
        {
          inputPath: '/valid/image.png',
          outputFormat: 'webp',
        },
        { fileManager: mockFileManager as any }
      )

      expect(result.success).toBe(false)
    })

    it('should return error when ImageProcessor detects corrupt image', async () => {
      // Create custom deps with ImageProcessor that returns corrupt image error
      const mockImageProcessor = {
        convert: vi.fn().mockResolvedValue({
          success: false,
          error: {
            code: 'CORRUPT_IMAGE',
            message: 'Image processing failed: invalid or corrupt image data',
            suggestion: 'Provide a valid image file',
            retryable: false,
          },
        }),
      }

      const result = await handleConvertImage(
        {
          inputPath: '/valid/image.png',
          outputFormat: 'webp',
        },
        { imageProcessor: mockImageProcessor as any }
      )

      expect(result.success).toBe(false)
    })

    it('should return error when config retrieval fails', async () => {
      // Mock getConfig to fail
      const { getConfig } = await import('src/shared/config')
      vi.mocked(getConfig).mockReturnValueOnce({
        success: false,
        error: {
          code: 'CONFIG_ERROR',
          message: 'Configuration not loaded',
          suggestion: 'Check environment variables',
        },
      } as any)

      const result = await handleConvertImage({
        inputPath: '/valid/image.png',
        outputFormat: 'webp',
      })

      expect(result.success).toBe(false)
    })
  })
})
