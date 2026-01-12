/**
 * Handler Tests for Generate Infographic Tool
 *
 * Tests handler implementation with mocked dependencies.
 *
 * @module tools/generate-infographic/__tests__/handler.test
 */

import type { FileManager } from 'src/core/file-manager'
import type { ImageProvider } from 'src/core/providers/gemini/gemini-client'
import type { ResponseBuilder } from 'src/core/response-builder'
import { Err, GeminiAPIError, InputValidationError, Ok } from 'src/shared/result-types'
import { type GenerateInfographicDeps, handleGenerateInfographic } from '../handler'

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

describe('handleGenerateInfographic', () => {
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
        filePath: '/test/output/infographic-123.png',
        fileUri: 'file:///test/output/infographic-123.png',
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

  const mockImageClient: ImageProvider = {
    generateImage: vi.fn().mockResolvedValue(
      Ok({
        imageData: Buffer.from('fake-infographic-data'),
        mimeType: 'image/png',
        metadata: {},
      })
    ),
  }

  const mockDeps: GenerateInfographicDeps = {
    logger: mockLogger as any,
    fileManager: mockFileManager,
    responseBuilder: mockResponseBuilder,
    imageClient: mockImageClient,
    config: {
      geminiApiKey: 'test-key',
      imageOutputDir: '/test/output',
    } as any,
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('input validation', () => {
    it('should reject missing content', async () => {
      const result = await handleGenerateInfographic({}, mockDeps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(InputValidationError)
      }
    })

    it('should reject content too short', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'short',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('too short')
      }
    })

    it('should reject content too long', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'a'.repeat(4001),
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds')
      }
    })

    it('should reject invalid style', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'Valid content for infographic',
          style: 'invalid-style',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
    })

    it('should reject invalid layout', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'Valid content for infographic',
          layout: 'diagonal',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
    })

    it('should reject invalid brand color format (AC-18)', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'Valid content for infographic',
          brandColors: ['red'], // Named color not allowed
        },
        mockDeps
      )

      expect(result.success).toBe(false)
    })

    it('should reject shorthand hex colors (AC-18)', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'Valid content for infographic',
          brandColors: ['#FFF'],
        },
        mockDeps
      )

      expect(result.success).toBe(false)
    })

    it('should reject iconHints with file paths', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'Valid content for infographic',
          iconHints: ['./icons/chart.png'],
        },
        mockDeps
      )

      expect(result.success).toBe(false)
    })
  })

  describe('style handling', () => {
    it.each(['minimal', 'colorful', 'corporate', 'playful'] as const)(
      'should handle style: %s',
      async (style) => {
        const result = await handleGenerateInfographic(
          {
            content: 'Create an infographic about productivity',
            style,
          },
          mockDeps
        )

        expect(result.success).toBe(true)
        expect(mockImageClient.generateImage).toHaveBeenCalled()
      }
    )
  })

  describe('layout handling', () => {
    it.each(['vertical', 'horizontal', 'grid', 'timeline'] as const)(
      'should handle layout: %s',
      async (layout) => {
        const result = await handleGenerateInfographic(
          {
            content: 'Create an infographic about productivity',
            layout,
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
      await handleGenerateInfographic(
        {
          content: 'Create an infographic about productivity',
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalled()
    })

    it.each(['png', 'jpeg', 'webp'] as const)('should handle outputFormat: %s', async (format) => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic about productivity',
          outputFormat: format,
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalled()
    })
  })

  describe('parameter normalization', () => {
    it('should normalize snake_case parameters', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic about productivity',
          output_format: 'webp',
          brand_colors: ['#FF5733'],
          aspect_ratio: '16:9',
        },
        mockDeps
      )

      // Normalization converts snake_case to camelCase, so validation should pass
      expect(mockImageClient.generateImage).toHaveBeenCalled()
    })
  })

  describe('layout-aspectRatio compatibility (AC-16)', () => {
    it('should add warning for incompatible layout and aspect ratio', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create a timeline infographic',
          layout: 'timeline',
          aspectRatio: '9:16', // Incompatible with timeline
        },
        mockDeps
      )

      // Should still succeed but log warning (message contains correlationId + warning text)
      const infoCalls = mockLogger.info.mock.calls
      const warningCall = infoCalls.find((call) =>
        String(call[1]).includes('Layout-aspect ratio warning')
      )
      expect(warningCall).toBeDefined()
    })

    it('should not warn for compatible layout and aspect ratio', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create a timeline infographic',
          layout: 'timeline',
          aspectRatio: '16:9', // Compatible with timeline
        },
        mockDeps
      )

      // Should not have layout compatibility warning
      const warningCalls = mockLogger.info.mock.calls.filter((call) =>
        String(call[1]).includes('Layout-aspect ratio warning')
      )
      expect(warningCalls.length).toBe(0)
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

      const result = await handleGenerateInfographic(
        {
          content: 'Create an infographic about productivity',
        },
        depsWithFailingClient
      )

      expect(result.success).toBe(false)
    })

    it('should handle file save errors', async () => {
      const failingFileManager = {
        ...mockFileManager,
        saveImage: vi.fn().mockResolvedValue(Err(new Error('Disk full'))),
      }

      const depsWithFailingFileManager = {
        ...mockDeps,
        fileManager: failingFileManager as any,
      }

      const result = await handleGenerateInfographic(
        {
          content: 'Create an infographic about productivity',
        },
        depsWithFailingFileManager
      )

      expect(result.success).toBe(false)
    })
  })

  describe('successful generation', () => {
    it('should return success for valid request', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'Create an infographic about 5 steps to productivity',
        },
        mockDeps
      )

      expect(result.success).toBe(true)
      expect(mockLogger.info).toHaveBeenCalledWith(
        'generate-infographic-handler',
        expect.stringContaining('generated successfully'),
        expect.any(Object)
      )
    })

    it('should call image client with prompt containing style', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
          style: 'corporate',
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('professional'),
        }),
        expect.any(String)
      )
    })

    it('should call image client with prompt containing layout', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
          layout: 'timeline',
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('timeline'),
        }),
        expect.any(String)
      )
    })

    it('should save infographic using fileManager', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
          outputFilename: 'my-infographic.png',
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          outputPath: expect.stringContaining('my-infographic.png'),
        })
      )
    })

    it('should use generated filename when not provided', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          outputPath: expect.stringMatching(/infographic-\d+-[a-f0-9]+\.png/),
        })
      )
    })
  })

  describe('brand colors handling', () => {
    it('should include brand colors in prompt', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
          brandColors: ['#FF5733', '#3366CC'],
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('#FF5733'),
        }),
        expect.any(String)
      )
    })
  })

  describe('icon hints handling', () => {
    it('should include icon hints in prompt', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
          iconHints: ['chart', 'lightbulb'],
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('chart'),
        }),
        expect.any(String)
      )
    })
  })

  describe('aspect ratio handling', () => {
    it('should pass aspect ratio to image client', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
          aspectRatio: '16:9',
        },
        mockDeps
      )

      expect(mockImageClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          aspectRatio: '16:9',
        }),
        expect.any(String)
      )
    })
  })

  describe('quality handling', () => {
    it('should call saveImage with proper options', async () => {
      await handleGenerateInfographic(
        {
          content: 'Create an infographic',
          quality: 90,
        },
        mockDeps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalled()
    })
  })

  describe('all parameters together', () => {
    it('should handle all valid parameters', async () => {
      const result = await handleGenerateInfographic(
        {
          content: 'Create an infographic about productivity tips',
          style: 'corporate',
          layout: 'timeline',
          brandColors: ['#FF5733', '#3366CC'],
          brandFont: 'Helvetica',
          outputFormat: 'webp',
          quality: 90,
          outputFilename: 'productivity.webp',
          aspectRatio: '16:9',
          iconHints: ['clock', 'checklist'],
        },
        mockDeps
      )

      expect(result.success).toBe(true)
      expect(mockImageClient.generateImage).toHaveBeenCalled()
      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        expect.any(Buffer),
        expect.objectContaining({
          outputPath: expect.stringContaining('productivity.webp'),
        })
      )
    })
  })
})
