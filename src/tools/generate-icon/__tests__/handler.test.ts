/**
 * Handler Tests for Generate Icon Tool
 *
 * Tests for handler implementation covering:
 * - Happy path for icon generation
 * - Happy path for avatar generation
 * - Happy path for sticker generation
 * - Style variations
 * - Validation errors
 * - Parameter normalization
 *
 * @module tools/generate-icon/__tests__/handler.test
 */

import type { GenerateIconDeps } from '../handler'
import { createDefaultDeps, handleGenerateIcon } from '../handler'

// Mock config module
vi.mock('src/shared/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    success: true,
    data: {
      imageOutputDir: '/output',
      geminiApiKey: 'test-api-key',
    },
  }),
}))

// Mock dependencies
const mockImageData = Buffer.from('fake-image-data')
const mockFilePath = '/output/test-icon.png'

const createMockDeps = (overrides: Partial<GenerateIconDeps> = {}): Partial<GenerateIconDeps> => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  } as any,
  fileManager: {
    saveImage: vi.fn().mockResolvedValue({
      success: true,
      data: { filePath: mockFilePath },
    }),
    readImage: vi.fn(),
    fileExists: vi.fn(),
  } as any,
  responseBuilder: {
    buildSuccess: vi.fn().mockResolvedValue({
      content: [
        { type: 'text', text: 'Icon generated successfully' },
        { type: 'image', data: mockImageData.toString('base64'), mimeType: 'image/png' },
      ],
      isError: false,
    }),
    buildErrorResponse: vi.fn(),
  } as any,
  securityManager: {
    sanitizeFilePath: vi.fn().mockReturnValue({
      success: true,
      data: mockFilePath,
    }),
    validatePath: vi.fn(),
  } as any,
  imageProcessor: {
    convert: vi.fn(),
    resize: vi.fn(),
  } as any,
  geminiClient: {
    generateImage: vi.fn().mockResolvedValue({
      success: true,
      data: {
        imageData: mockImageData,
        mimeType: 'image/png',
      },
    }),
  } as any,
  ...overrides,
})

describe('handleGenerateIcon', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('happy path - icon generation', () => {
    it('should generate icon successfully with minimal params', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon({ description: 'shopping cart' }, deps)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.content).toBeDefined()
        expect(result.data.isError).toBeFalsy()
      }
    })

    it('should generate icon with all optional params', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon(
        {
          description: 'user profile',
          purpose: 'icon',
          style: 'outlined',
          size: '128',
          transparentBackground: true,
          fileName: 'user-icon',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should call geminiClient with correct aspect ratio', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateIcon({ description: 'test' }, deps)

      expect(mockGeminiClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          aspectRatio: '1:1',
        })
      )
    })
  })

  describe('happy path - avatar generation', () => {
    it('should generate avatar successfully', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon(
        {
          description: 'friendly cartoon face',
          purpose: 'avatar',
          style: 'flat',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should include avatar-specific prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateIcon({ description: 'business professional', purpose: 'avatar' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('avatar')
      expect(callArgs.prompt).toContain('circular')
    })
  })

  describe('happy path - sticker generation', () => {
    it('should generate sticker successfully', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon(
        {
          description: 'happy cat waving',
          purpose: 'sticker',
          style: 'hand-drawn',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should include sticker-specific prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateIcon({ description: 'excited emoji', purpose: 'sticker' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('sticker')
      expect(callArgs.prompt).toContain('Bold outlines')
    })
  })

  describe('style variations', () => {
    it.each(['flat', 'outlined', 'filled', 'gradient', '3d', 'hand-drawn'])(
      'should handle style: %s',
      async (style) => {
        const deps = createMockDeps()
        const result = await handleGenerateIcon({ description: 'test icon', style }, deps)

        expect(result.success).toBe(true)
      }
    )

    it('should include style modifier in prompt', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateIcon({ description: 'settings gear', style: 'gradient' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('gradient')
      expect(callArgs.prompt).toContain('smooth color')
    })
  })

  describe('validation errors', () => {
    it('should return error for empty description', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon({ description: '' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('cannot be empty')
      }
    })

    it('should return error for missing description', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon({}, deps)

      expect(result.success).toBe(false)
    })

    it('should return error for description exceeding limit', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon({ description: 'a'.repeat(1001) }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('1000 character limit')
      }
    })

    it('should return error for invalid purpose', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon({ description: 'test', purpose: 'invalid' }, deps)

      expect(result.success).toBe(false)
    })

    it('should return error for invalid style', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon({ description: 'test', style: 'invalid' }, deps)

      expect(result.success).toBe(false)
    })
  })

  describe('parameter normalization', () => {
    it('should normalize transparent_background to transparentBackground', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon(
        {
          description: 'test',
          transparent_background: false,
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize background_color to backgroundColor', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon(
        {
          description: 'test',
          background_color: '#FFFFFF',
          transparent_background: false,
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize file_name to fileName', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateIcon(
        {
          description: 'test',
          file_name: 'custom-name',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should include backgroundColor in prompt when transparentBackground is false', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateIcon(
        {
          description: 'test icon',
          transparentBackground: false,
          backgroundColor: '#FF5500',
        },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Background color: #FF5500')
      expect(callArgs.prompt).not.toContain('transparent background')
    })
  })

  describe('API error handling', () => {
    it('should return error when gemini client fails', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: false,
          error: new Error('API error'),
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      const result = await handleGenerateIcon({ description: 'test' }, deps)

      expect(result.success).toBe(false)
    })

    it('should return error when no image data received', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: Buffer.alloc(0), mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      const result = await handleGenerateIcon({ description: 'test' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image data')
      }
    })
  })

  describe('file operations', () => {
    it('should call fileManager.saveImage with correct path', async () => {
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: { filePath: mockFilePath },
        }),
      }
      const deps = createMockDeps({ fileManager: mockFileManager as any })

      await handleGenerateIcon({ description: 'test' }, deps)

      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        mockImageData,
        expect.objectContaining({
          outputPath: expect.stringContaining('.png'),
        })
      )
    })

    it('should return error when file save fails', async () => {
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: false,
          error: new Error('Save failed'),
        }),
      }
      const deps = createMockDeps({ fileManager: mockFileManager as any })

      const result = await handleGenerateIcon({ description: 'test' }, deps)

      expect(result.success).toBe(false)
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
})
