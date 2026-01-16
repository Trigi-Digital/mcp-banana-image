/**
 * Handler Tests for Blend Images Tool
 *
 * Tests handler implementation with mocked dependencies.
 *
 * @module tools/blend-images/__tests__/handler.test
 */

import * as fs from 'node:fs/promises'
import type { FileManager } from 'src/core/file-manager'
import type { ImageProvider } from 'src/core/providers/gemini/gemini-client'
import type { ResponseBuilder } from 'src/core/response-builder'
import { Err, GeminiAPIError, InputValidationError, Ok } from 'src/shared/result-types'
import type { SecurityManager } from 'src/shared/security'
import { type BlendImagesDeps, handleBlendImages } from '../handler'

// Mock fs module
vi.mock('node:fs/promises', () => ({
  stat: vi.fn(),
  open: vi.fn(),
  readFile: vi.fn(),
  access: vi.fn(),
  realpath: vi.fn(),
}))

// Mock sharp module for new helper functions
vi.mock('sharp', () => {
  const mockSharp = vi.fn(() => ({
    metadata: vi.fn().mockResolvedValue({ width: 512, height: 512, hasAlpha: false }),
    ensureAlpha: vi.fn().mockReturnThis(),
    raw: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue({
      data: Buffer.alloc(100, 255), // All opaque
      info: { channels: 4 },
    }),
    resize: vi.fn().mockReturnThis(),
    png: vi.fn().mockReturnThis(),
    composite: vi.fn().mockReturnThis(),
  }))
  // Add create static method
  mockSharp.cache = vi.fn()
  return { default: mockSharp }
})

// Mock helpers that use Sharp
vi.mock('../helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../helpers')>()
  return {
    ...actual,
    getImageDimensions: vi.fn().mockResolvedValue({ width: 512, height: 512 }),
    detectTransparencyWithSharp: vi.fn().mockResolvedValue(false),
    createCompositeImage: vi.fn().mockResolvedValue({
      success: true,
      data: Buffer.from('composite-image-data'),
    }),
  }
})

// Mock config
vi.mock('src/shared/config', () => ({
  getConfig: vi.fn(() => ({
    success: true,
    data: {
      geminiApiKey: 'test-key',
      imageOutputDir: '/test/output',
    },
  })),
}))

// Mock deprecation handler
vi.mock('src/tools/shared/deprecation-handler', () => ({
  checkDeprecations: vi.fn(),
  mapDeprecatedParams: vi.fn((_, params) => params),
}))

describe('handleBlendImages', () => {
  // Mock dependencies
  const mockLogger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }

  const mockFileManager: FileManager = {
    saveImage: vi.fn().mockResolvedValue(
      Ok({
        filePath: '/test/output/blended-123.png',
        fileUri: 'file:///test/output/blended-123.png',
        bytesWritten: 1024,
      })
    ),
    generateUniqueFilename: vi.fn(),
    ensureDirectoryExists: vi.fn(),
    buildFileUri: vi.fn(),
    shouldInlineBase64: vi.fn(),
    generateFileName: vi.fn(),
  } as unknown as FileManager

  const mockResponseBuilder: ResponseBuilder = {
    buildSuccess: vi.fn().mockResolvedValue({
      content: [{ type: 'text', text: 'Success' }],
      isError: false,
    }),
    buildError: vi.fn(),
    buildTextOnly: vi.fn(),
    buildSuccessResponse: vi.fn(),
    buildErrorResponse: vi.fn(),
  } as unknown as ResponseBuilder

  const mockSecurityManager: SecurityManager = {
    sanitizeFilePath: vi.fn().mockReturnValue(Ok('/safe/path/image.png')),
    validateApiKey: vi.fn(),
    sanitizePrompt: vi.fn((prompt: string) => prompt),
  } as unknown as SecurityManager

  const mockImageClient: ImageProvider = {
    generateImage: vi.fn().mockResolvedValue(
      Ok({
        imageData: Buffer.from('fake-image-data'),
        mimeType: 'image/png',
        metadata: {},
      })
    ),
  }

  const mockDeps: BlendImagesDeps = {
    logger: mockLogger as any,
    fileManager: mockFileManager,
    responseBuilder: mockResponseBuilder,
    securityManager: mockSecurityManager,
    imageClient: mockImageClient,
    config: {
      geminiApiKey: 'test-key',
      imageOutputDir: '/test/output',
    } as any,
  }

  beforeEach(() => {
    vi.clearAllMocks()

    // Setup default fs mocks
    vi.mocked(fs.stat).mockResolvedValue({ size: 1024 * 1024 } as any)
    vi.mocked(fs.access).mockResolvedValue(undefined)

    // Mock fs.realpath to return absolute path within cwd
    vi.mocked(fs.realpath).mockImplementation(async (pathArg) => {
      const p = String(pathArg)
      // If already absolute and starts with cwd, return as-is
      if (p.startsWith(process.cwd())) {
        return p
      }
      // Convert relative path to absolute within cwd
      return `${process.cwd()}/${p.replace(/^\.\//, '')}`
    })

    // PNG magic bytes for file content
    const pngMagicBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
      0x52,
    ])
    vi.mocked(fs.readFile).mockResolvedValue(pngMagicBytes)

    // Mock fs.open to fill buffer with PNG magic bytes
    vi.mocked(fs.open).mockResolvedValue({
      read: vi.fn().mockImplementation(async (buffer: Buffer, _offset: number, length: number) => {
        // Copy PNG magic bytes into the provided buffer
        pngMagicBytes.copy(buffer, 0, 0, Math.min(length, pngMagicBytes.length))
        return { bytesRead: Math.min(length, pngMagicBytes.length) }
      }),
      close: vi.fn().mockResolvedValue(undefined),
    } as any)
  })

  describe('input validation', () => {
    it('should reject missing imagePaths', async () => {
      const result = await handleBlendImages(
        {
          instruction: 'Blend images',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(InputValidationError)
      }
    })

    it('should reject missing instruction', async () => {
      const result = await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(InputValidationError)
      }
    })

    it('should reject too few images', async () => {
      const result = await handleBlendImages(
        {
          imagePaths: ['./single.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('minimum 2 images')
      }
    })

    it('should reject too many images', async () => {
      const result = await handleBlendImages(
        {
          imagePaths: ['./1.png', './2.png', './3.png', './4.png', './5.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('maximum 4 images')
      }
    })
  })

  describe('security validations', () => {
    it('should reject path traversal attempts', async () => {
      const result = await handleBlendImages(
        {
          imagePaths: ['../../../etc/passwd', './valid.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('path traversal')
      }
    })

    it('should reject http:// URLs', async () => {
      const result = await handleBlendImages(
        {
          imagePaths: ['http://evil.com/image.png', './valid.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('URLs not allowed')
      }
    })

    it('should reject https:// URLs', async () => {
      const result = await handleBlendImages(
        {
          imagePaths: ['./valid.png', 'https://evil.com/image.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
    })
  })

  describe('blend mode handling', () => {
    it.each(['seamless', 'collage', 'double-exposure', 'overlay'] as const)(
      'should handle blendMode: %s',
      async (mode) => {
        const result = await handleBlendImages(
          {
            imagePaths: ['./a.png', './b.png'],
            instruction: 'Blend images together',
            blendMode: mode,
          },
          mockDeps
        )

        expect(result.success).toBe(true)
        expect(mockImageClient.generateImage).toHaveBeenCalled()
      }
    )
  })

  describe('output format handling', () => {
    it('should use default output format (png)', async () => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalled()
    })

    it.each(['png', 'jpeg', 'webp'] as const)('should handle outputFormat: %s', async (format) => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend',
          outputFormat: format,
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalled()
    })
  })

  describe('parameter normalization', () => {
    it('should normalize snake_case parameters', async () => {
      await handleBlendImages(
        {
          image_paths: ['./a.png', './b.png'],
          blend_mode: 'collage',
          output_format: 'webp',
          instruction: 'Blend',
        },
        mockDeps
      )

      // Normalization converts snake_case to camelCase, so validation should pass
      expect(mockImageClient.generateImage).toHaveBeenCalled()
    })
  })

  describe('error handling', () => {
    it('should handle API errors gracefully', async () => {
      const failingClient: ImageProvider = {
        generateImage: vi.fn().mockResolvedValue(Err(new GeminiAPIError('API Error', 'Try again'))),
      }

      const depsWithFailingClient = {
        ...mockDeps,
        imageClient: failingClient,
      }

      const result = await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend',
        },
        depsWithFailingClient
      )

      expect(result.success).toBe(false)
    })

    it('should handle file not found errors', async () => {
      vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'))

      const result = await handleBlendImages(
        {
          imagePaths: ['./nonexistent.png', './b.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        // The error message may contain "not found" or "invalid" depending on which validation fails first
        expect(result.error.message).toMatch(/not found|invalid/i)
      }
    })

    it('should handle file too large errors', async () => {
      vi.mocked(fs.stat).mockResolvedValue({ size: 15 * 1024 * 1024 } as any) // 15MB

      const result = await handleBlendImages(
        {
          imagePaths: ['./large.png', './b.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds')
      }
    })
  })

  describe('successful blend operations', () => {
    it('should return success for valid blend request', async () => {
      const result = await handleBlendImages(
        {
          imagePaths: ['./image1.png', './image2.png'],
          instruction: 'Blend these images seamlessly',
        },
        mockDeps
      )

      expect(result.success).toBe(true)
      expect(mockLogger.info).toHaveBeenCalledWith(
        'blend-images-handler',
        expect.stringContaining('completed successfully'),
        expect.any(Object)
      )
    })

    it('should call image client with prompt containing blend mode', async () => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Create a collage',
          blendMode: 'collage',
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('collage'),
        }),
        expect.any(String)
      )
    })

    it('should save blended image using fileManager', async () => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend',
          outputFilename: 'custom-output.png',
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          outputPath: expect.stringContaining('custom-output.png'),
        })
      )
    })

    it('should use generated filename when not provided', async () => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend',
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          outputPath: expect.stringMatching(/blended-\d+-[a-f0-9]+\.png/),
        })
      )
    })
  })

  describe('opacity handling', () => {
    it('should pass opacity to blend prompt for overlay mode', async () => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Overlay images',
          blendMode: 'overlay',
          opacity: 0.5,
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('50%'),
        }),
        expect.any(String)
      )
    })

    it('should pass opacity to blend prompt for double-exposure mode', async () => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Double exposure',
          blendMode: 'double-exposure',
          opacity: 0.8,
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('80%'),
        }),
        expect.any(String)
      )
    })
  })

  describe('quality handling', () => {
    it('should call saveImage with proper options', async () => {
      await handleBlendImages(
        {
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend',
          quality: 90,
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalled()
    })
  })
})
