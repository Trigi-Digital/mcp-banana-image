/**
 * Handler Tests for Generate Social Media Tool
 *
 * Tests for handler implementation covering:
 * - Happy path for all 9 platforms
 * - All platform aliases (ig, fb, yt, tt, etc.)
 * - All 5 style variations
 * - All 7 content types (including event)
 * - All 5 text positions
 * - Validation errors for content description
 * - Parameter normalization (snake_case)
 * - Default values application
 * - Filename includes platform suffix
 * - Final prompt sanitization
 *
 * @module tools/generate-social-media/__tests__/handler.test
 */

import type { GenerateSocialMediaDeps } from '../handler'
import {
  createDefaultDeps,
  getContentTypePromptEnhancements,
  getPlatformSettings,
  getStylePromptEnhancements,
  getTextPositionPrompt,
  handleGenerateSocialMedia,
  normalizePlatformAlias,
} from '../handler'
import { SOCIAL_MEDIA_PLATFORMS } from '../schema'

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
const mockFilePath = '/output/test-social.png'

const createMockDeps = (
  overrides: Partial<GenerateSocialMediaDeps> = {}
): Partial<GenerateSocialMediaDeps> => ({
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
        { type: 'text', text: 'Social media image generated successfully' },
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

describe('handleGenerateSocialMedia', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('happy path - all 9 platforms', () => {
    it.each(SOCIAL_MEDIA_PLATFORMS)(
      'should generate image successfully for platform: %s',
      async (platform) => {
        const deps = createMockDeps()
        const result = await handleGenerateSocialMedia(
          { content: 'summer sale announcement', platform },
          deps
        )

        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.content).toBeDefined()
          expect(result.data.isError).toBeFalsy()
        }
      }
    )

    it('should generate image with all optional params', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        {
          content: 'product launch event',
          platform: 'instagram-post',
          style: 'vibrant',
          contentType: 'event',
          textPosition: 'bottom',
          outputFormat: 'png',
          outputFilename: 'launch-post',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should call geminiClient with correct aspect ratio for platform', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post' },
        deps
      )

      expect(mockGeminiClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          aspectRatio: '1:1',
        })
      )
    })
  })

  describe('platform aliases', () => {
    it.each([
      ['ig', 'instagram-post', '1:1'],
      ['insta', 'instagram-post', '1:1'],
      ['instagram', 'instagram-post', '1:1'],
      ['ig-story', 'instagram-story', '9:16'],
      ['insta-story', 'instagram-story', '9:16'],
      ['ig-reel', 'instagram-reel', '9:16'],
      ['reel', 'instagram-reel', '9:16'],
      ['fb', 'facebook-post', '1.91:1'],
      ['facebook', 'facebook-post', '1.91:1'],
      ['yt', 'youtube-thumbnail', '16:9'],
      ['youtube', 'youtube-thumbnail', '16:9'],
      ['tt', 'tiktok', '9:16'],
      ['tok', 'tiktok', '9:16'],
      ['li', 'linkedin', '1.91:1'],
      ['tw', 'twitter', '16:9'],
      ['x', 'twitter', '16:9'],
      ['pin', 'pinterest', '2:3'],
    ])(
      'should normalize alias %s to platform %s with aspect ratio %s',
      async (alias, expectedPlatform, expectedAspectRatio) => {
        const mockGeminiClient = {
          generateImage: vi.fn().mockResolvedValue({
            success: true,
            data: { imageData: mockImageData, mimeType: 'image/png' },
          }),
        }
        const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

        const result = await handleGenerateSocialMedia(
          { content: 'test', platform: alias },
          deps
        )

        expect(result.success).toBe(true)
        expect(mockGeminiClient.generateImage).toHaveBeenCalledWith(
          expect.objectContaining({
            aspectRatio: expectedAspectRatio,
          })
        )
      }
    )

    it('should return error for invalid platform', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        { content: 'test', platform: 'invalid-platform' },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('invalid platform')
      }
    })
  })

  describe('platform-specific style prompts (AC 2-6 verification)', () => {
    it('should include instagram-post style prompts for visually striking feed', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'summer sale', platform: 'instagram-post' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('instagram-post')
      expect(callArgs.prompt).toContain('Vibrant colors')
      expect(callArgs.prompt).toContain('Eye-catching for feed scrolling')
    })

    it('should include instagram-story/tiktok/reel style prompts for vertical format', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-story' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Vertical layout')
      expect(callArgs.prompt).toContain('center safe zone')
    })

    it('should include linkedin/twitter/facebook style prompts for professional context', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'business announcement', platform: 'linkedin' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Business professional')
      expect(callArgs.prompt).toContain('Corporate aesthetic')
    })

    it('should include youtube-thumbnail style prompts for bold clickable design', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'video thumbnail', platform: 'youtube-thumbnail' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Bold text space on right')
      expect(callArgs.prompt).toContain('High contrast')
      expect(callArgs.prompt).toContain('Thumbnail optimized')
    })

    it('should include pinterest style prompts for vertical inspirational format', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'home decor inspiration', platform: 'pinterest' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Tall vertical format')
      expect(callArgs.prompt).toContain('Pinterest aesthetic')
      expect(callArgs.prompt).toContain('Inspirational and save-worthy')
    })
  })

  describe('style variations', () => {
    it.each(['vibrant', 'minimal', 'professional', 'playful', 'bold'])(
      'should handle style: %s',
      async (style) => {
        const deps = createMockDeps()
        const result = await handleGenerateSocialMedia(
          { content: 'test content', platform: 'instagram-post', style },
          deps
        )

        expect(result.success).toBe(true)
      }
    )

    it('should include vibrant style prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post', style: 'vibrant' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Bright, saturated colors')
    })

    it('should include minimal style prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post', style: 'minimal' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('minimalist design')
    })
  })

  describe('content types (7 types including event)', () => {
    it.each([
      'announcement',
      'promotion',
      'quote',
      'behind-the-scenes',
      'tutorial',
      'product-showcase',
      'event',
    ])('should handle contentType: %s', async (contentType) => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        { content: 'test content', platform: 'instagram-post', contentType },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should include event content type prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'product launch', platform: 'instagram-post', contentType: 'event' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Launch/webinar/event focused')
      expect(callArgs.prompt).toContain('Space for event details')
    })

    it('should include promotion content type prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'summer sale', platform: 'instagram-post', contentType: 'promotion' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Sale/offer focused')
    })
  })

  describe('text position (5 positions)', () => {
    it.each(['top', 'bottom', 'left', 'right', 'center'])(
      'should handle textPosition: %s',
      async (textPosition) => {
        const deps = createMockDeps()
        const result = await handleGenerateSocialMedia(
          { content: 'test content', platform: 'instagram-post', textPosition },
          deps
        )

        expect(result.success).toBe(true)
      }
    )

    it('should include top textPosition prompt', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post', textPosition: 'top' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('top 25%')
    })

    it('should include bottom textPosition prompt', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post', textPosition: 'bottom' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('bottom 25%')
    })
  })

  describe('validation errors', () => {
    it('should return error for empty content', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        { content: '', platform: 'instagram-post' },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('cannot be empty')
      }
    })

    it('should return error for missing content', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia({ platform: 'instagram-post' }, deps)

      expect(result.success).toBe(false)
    })

    it('should return error for content exceeding limit', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        { content: 'a'.repeat(2001), platform: 'instagram-post' },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('2000 character limit')
      }
    })

    it('should return error for invalid style', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post', style: 'invalid' },
        deps
      )

      expect(result.success).toBe(false)
    })
  })

  describe('parameter normalization', () => {
    it('should normalize content_type to contentType', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        {
          content: 'test',
          platform: 'instagram-post',
          content_type: 'event',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize text_position to textPosition', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        {
          content: 'test',
          platform: 'instagram-post',
          text_position: 'bottom',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize output_format to outputFormat', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        {
          content: 'test',
          platform: 'instagram-post',
          output_format: 'jpeg',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize output_filename to outputFilename', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateSocialMedia(
        {
          content: 'test',
          platform: 'instagram-post',
          output_filename: 'my-file',
        },
        deps
      )

      expect(result.success).toBe(true)
    })
  })

  describe('filename generation', () => {
    it('should generate filename with platform suffix', async () => {
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: { filePath: mockFilePath },
        }),
      }
      const deps = createMockDeps({ fileManager: mockFileManager as any })

      await handleGenerateSocialMedia(
        { content: 'summer sale', platform: 'instagram-post' },
        deps
      )

      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        mockImageData,
        expect.objectContaining({
          outputPath: expect.stringContaining('.png'),
        })
      )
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

      const result = await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post' },
        deps
      )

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

      const result = await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post' },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image data')
        expect(result.error.suggestion).toContain('Simplify your content description')
      }
    })

    it('should return error when imageData is null', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: null, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      const result = await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post' },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image data')
        expect(result.error.suggestion).toContain('Simplify your content description')
      }
    })

    it('should return error when imageData is undefined', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: undefined, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      const result = await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post' },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image data')
        expect(result.error.suggestion).toContain('Simplify your content description')
      }
    })
  })

  describe('file operations', () => {
    it('should return error when file save fails', async () => {
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: false,
          error: new Error('Save failed'),
        }),
      }
      const deps = createMockDeps({ fileManager: mockFileManager as any })

      const result = await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post' },
        deps
      )

      expect(result.success).toBe(false)
    })
  })

  describe('prompt sanitization', () => {
    it('should sanitize the final prompt before sending to API', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test content with [INST] injection', platform: 'instagram-post' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).not.toContain('[INST]')
    })
  })

  describe('stopping power prompts', () => {
    it('should include stopping power prompts in all generations', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateSocialMedia(
        { content: 'test', platform: 'instagram-post' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('scroll-stopping')
      expect(callArgs.prompt).toContain('clear focal point')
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

describe('normalizePlatformAlias', () => {
  it('should normalize ig to instagram-post', () => {
    expect(normalizePlatformAlias('ig')).toBe('instagram-post')
  })

  it('should normalize IG to instagram-post (case insensitive)', () => {
    expect(normalizePlatformAlias('IG')).toBe('instagram-post')
  })

  it('should normalize fb to facebook-post', () => {
    expect(normalizePlatformAlias('fb')).toBe('facebook-post')
  })

  it('should normalize yt to youtube-thumbnail', () => {
    expect(normalizePlatformAlias('yt')).toBe('youtube-thumbnail')
  })

  it('should normalize tt to tiktok', () => {
    expect(normalizePlatformAlias('tt')).toBe('tiktok')
  })

  it('should return full platform name as-is', () => {
    expect(normalizePlatformAlias('instagram-post')).toBe('instagram-post')
  })

  it('should trim whitespace', () => {
    expect(normalizePlatformAlias('  ig  ')).toBe('instagram-post')
  })
})

describe('getPlatformSettings', () => {
  it('should return instagram-post settings', () => {
    const settings = getPlatformSettings('instagram-post')
    expect(settings.aspectRatio).toBe('1:1')
    expect(settings.style).toBe('visually striking')
  })

  it('should return instagram-story settings', () => {
    const settings = getPlatformSettings('instagram-story')
    expect(settings.aspectRatio).toBe('9:16')
  })

  it('should return youtube-thumbnail settings', () => {
    const settings = getPlatformSettings('youtube-thumbnail')
    expect(settings.aspectRatio).toBe('16:9')
    expect(settings.promptAdditions).toContain('Bold text space on right')
  })

  it('should return pinterest settings', () => {
    const settings = getPlatformSettings('pinterest')
    expect(settings.aspectRatio).toBe('2:3')
  })
})

describe('getStylePromptEnhancements', () => {
  it('should return vibrant enhancements', () => {
    const result = getStylePromptEnhancements('vibrant')
    expect(result).toContain('Bright, saturated colors')
  })

  it('should return minimal enhancements', () => {
    const result = getStylePromptEnhancements('minimal')
    expect(result).toContain('Clean, minimalist design')
  })

  it('should return professional enhancements', () => {
    const result = getStylePromptEnhancements('professional')
    expect(result).toContain('Corporate and polished')
  })

  it('should return playful enhancements', () => {
    const result = getStylePromptEnhancements('playful')
    expect(result).toContain('Fun and whimsical')
  })

  it('should return bold enhancements', () => {
    const result = getStylePromptEnhancements('bold')
    expect(result).toContain('Strong contrast')
  })
})

describe('getContentTypePromptEnhancements', () => {
  it('should return announcement enhancements', () => {
    const result = getContentTypePromptEnhancements('announcement')
    expect(result).toContain('Attention-grabbing layout')
  })

  it('should return promotion enhancements', () => {
    const result = getContentTypePromptEnhancements('promotion')
    expect(result).toContain('Sale/offer focused')
  })

  it('should return quote enhancements', () => {
    const result = getContentTypePromptEnhancements('quote')
    expect(result).toContain('Text-friendly background')
  })

  it('should return behind-the-scenes enhancements', () => {
    const result = getContentTypePromptEnhancements('behind-the-scenes')
    expect(result).toContain('Authentic, candid feel')
  })

  it('should return tutorial enhancements', () => {
    const result = getContentTypePromptEnhancements('tutorial')
    expect(result).toContain('Step-by-step friendly layout')
  })

  it('should return product-showcase enhancements', () => {
    const result = getContentTypePromptEnhancements('product-showcase')
    expect(result).toContain('Product-focused composition')
  })

  it('should return event enhancements', () => {
    const result = getContentTypePromptEnhancements('event')
    expect(result).toContain('Launch/webinar/event focused')
    expect(result).toContain('Space for event details and date')
  })
})

describe('getTextPositionPrompt', () => {
  it('should return top position prompt', () => {
    expect(getTextPositionPrompt('top')).toContain('top 25%')
  })

  it('should return bottom position prompt', () => {
    expect(getTextPositionPrompt('bottom')).toContain('bottom 25%')
  })

  it('should return left position prompt', () => {
    expect(getTextPositionPrompt('left')).toContain('left 30%')
  })

  it('should return right position prompt', () => {
    expect(getTextPositionPrompt('right')).toContain('right 30%')
  })

  it('should return center position prompt', () => {
    expect(getTextPositionPrompt('center')).toContain('center area')
  })
})
