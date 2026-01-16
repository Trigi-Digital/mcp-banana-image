/**
 * Schema Tests for Generate Social Media Tool
 *
 * Tests for Zod validation schema covering:
 * - Required fields validation (content, platform)
 * - Optional fields with defaults
 * - Enum validation (style, contentType, textPosition)
 * - String length validation (content)
 * - Platform constants and aliases
 *
 * @module tools/generate-social-media/__tests__/schema.test
 */

import {
  OUTPUT_FORMATS,
  PLATFORM_ALIASES,
  PLATFORM_SETTINGS,
  SOCIAL_MEDIA_CONTENT_TYPES,
  SOCIAL_MEDIA_PLATFORMS,
  SOCIAL_MEDIA_STYLES,
  TEXT_POSITIONS,
  generateSocialMediaSchema,
} from '../schema'

describe('generateSocialMediaSchema', () => {
  describe('content field', () => {
    it('should accept valid content', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'summer sale announcement',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty content', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: '',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing content', () => {
      const result = generateSocialMediaSchema.safeParse({
        platform: 'instagram-post',
      })
      expect(result.success).toBe(false)
    })

    it('should reject content exceeding 2000 characters', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'a'.repeat(2001),
        platform: 'instagram-post',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('2000 character limit')
      }
    })

    it('should accept content at max length (2000)', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'a'.repeat(2000),
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('platform field', () => {
    it('should accept valid platform', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty platform', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
        platform: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing platform', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
      })
      expect(result.success).toBe(false)
    })

    it.each(SOCIAL_MEDIA_PLATFORMS)('should accept platform: %s', (platform) => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('style field', () => {
    it('should be optional', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBeUndefined()
      }
    })

    it.each(SOCIAL_MEDIA_STYLES)('should accept style: %s', (style) => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        style,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid style', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        style: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('contentType field', () => {
    it('should be optional', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.contentType).toBeUndefined()
      }
    })

    it.each(SOCIAL_MEDIA_CONTENT_TYPES)('should accept contentType: %s', (contentType) => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        contentType,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid contentType', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        contentType: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('textPosition field', () => {
    it('should be optional', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.textPosition).toBeUndefined()
      }
    })

    it.each(TEXT_POSITIONS)('should accept textPosition: %s', (textPosition) => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        textPosition,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid textPosition', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        textPosition: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFormat field', () => {
    it('should default to png when not provided', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe('png')
      }
    })

    it.each(OUTPUT_FORMATS)('should accept outputFormat: %s', (outputFormat) => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        outputFormat,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid outputFormat', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        outputFormat: 'gif',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFilename field', () => {
    it('should be optional', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test content',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBeUndefined()
      }
    })

    it('should accept custom filename', () => {
      const result = generateSocialMediaSchema.safeParse({
        content: 'test',
        platform: 'instagram-post',
        outputFilename: 'my-social-post',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('my-social-post')
      }
    })
  })

  describe('constants exports', () => {
    it('should export SOCIAL_MEDIA_PLATFORMS array with 9 platforms', () => {
      expect(SOCIAL_MEDIA_PLATFORMS).toEqual([
        'instagram-post',
        'instagram-story',
        'instagram-reel',
        'tiktok',
        'youtube-thumbnail',
        'twitter',
        'linkedin',
        'facebook-post',
        'pinterest',
      ])
      expect(SOCIAL_MEDIA_PLATFORMS.length).toBe(9)
    })

    it('should export SOCIAL_MEDIA_STYLES array with 5 styles', () => {
      expect(SOCIAL_MEDIA_STYLES).toEqual(['vibrant', 'minimal', 'professional', 'playful', 'bold'])
      expect(SOCIAL_MEDIA_STYLES.length).toBe(5)
    })

    it('should export SOCIAL_MEDIA_CONTENT_TYPES array with 7 types', () => {
      expect(SOCIAL_MEDIA_CONTENT_TYPES).toEqual([
        'announcement',
        'promotion',
        'quote',
        'behind-the-scenes',
        'tutorial',
        'product-showcase',
        'event',
      ])
      expect(SOCIAL_MEDIA_CONTENT_TYPES.length).toBe(7)
    })

    it('should export TEXT_POSITIONS array with 5 positions', () => {
      expect(TEXT_POSITIONS).toEqual(['top', 'bottom', 'left', 'right', 'center'])
      expect(TEXT_POSITIONS.length).toBe(5)
    })

    it('should export OUTPUT_FORMATS array', () => {
      expect(OUTPUT_FORMATS).toEqual(['png', 'jpeg', 'webp'])
    })
  })

  describe('platform aliases', () => {
    it('should have Instagram aliases', () => {
      expect(PLATFORM_ALIASES['ig']).toBe('instagram-post')
      expect(PLATFORM_ALIASES['insta']).toBe('instagram-post')
      expect(PLATFORM_ALIASES['instagram']).toBe('instagram-post')
      expect(PLATFORM_ALIASES['ig-story']).toBe('instagram-story')
      expect(PLATFORM_ALIASES['insta-story']).toBe('instagram-story')
      expect(PLATFORM_ALIASES['story']).toBe('instagram-story')
      expect(PLATFORM_ALIASES['stories']).toBe('instagram-story')
      expect(PLATFORM_ALIASES['ig-reel']).toBe('instagram-reel')
      expect(PLATFORM_ALIASES['insta-reel']).toBe('instagram-reel')
      expect(PLATFORM_ALIASES['reel']).toBe('instagram-reel')
      expect(PLATFORM_ALIASES['reels']).toBe('instagram-reel')
    })

    it('should have Facebook aliases', () => {
      expect(PLATFORM_ALIASES['fb']).toBe('facebook-post')
      expect(PLATFORM_ALIASES['facebook']).toBe('facebook-post')
    })

    it('should have YouTube aliases', () => {
      expect(PLATFORM_ALIASES['yt']).toBe('youtube-thumbnail')
      expect(PLATFORM_ALIASES['youtube']).toBe('youtube-thumbnail')
      expect(PLATFORM_ALIASES['yt-thumb']).toBe('youtube-thumbnail')
      expect(PLATFORM_ALIASES['thumbnail']).toBe('youtube-thumbnail')
    })

    it('should have TikTok aliases', () => {
      expect(PLATFORM_ALIASES['tt']).toBe('tiktok')
      expect(PLATFORM_ALIASES['tok']).toBe('tiktok')
    })

    it('should have LinkedIn aliases', () => {
      expect(PLATFORM_ALIASES['li']).toBe('linkedin')
      expect(PLATFORM_ALIASES['linked']).toBe('linkedin')
    })

    it('should have Twitter/X aliases', () => {
      expect(PLATFORM_ALIASES['tw']).toBe('twitter')
      expect(PLATFORM_ALIASES['x']).toBe('twitter')
    })

    it('should have Pinterest aliases', () => {
      expect(PLATFORM_ALIASES['pin']).toBe('pinterest')
      expect(PLATFORM_ALIASES['pins']).toBe('pinterest')
    })
  })

  describe('platform settings', () => {
    it('should have settings for all 9 platforms', () => {
      expect(Object.keys(PLATFORM_SETTINGS).length).toBe(9)
    })

    it('should have instagram-post with 1:1 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['instagram-post']
      expect(settings.aspectRatio).toBe('1:1')
      expect(settings.style).toBe('visually striking')
    })

    it('should have instagram-story with 9:16 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['instagram-story']
      expect(settings.aspectRatio).toBe('9:16')
    })

    it('should have instagram-reel with 9:16 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['instagram-reel']
      expect(settings.aspectRatio).toBe('9:16')
    })

    it('should have tiktok with 9:16 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['tiktok']
      expect(settings.aspectRatio).toBe('9:16')
    })

    it('should have youtube-thumbnail with 16:9 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['youtube-thumbnail']
      expect(settings.aspectRatio).toBe('16:9')
    })

    it('should have twitter with 16:9 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['twitter']
      expect(settings.aspectRatio).toBe('16:9')
    })

    it('should have linkedin with 1.91:1 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['linkedin']
      expect(settings.aspectRatio).toBe('1.91:1')
    })

    it('should have facebook-post with 1.91:1 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['facebook-post']
      expect(settings.aspectRatio).toBe('1.91:1')
    })

    it('should have pinterest with 2:3 aspect ratio', () => {
      const settings = PLATFORM_SETTINGS['pinterest']
      expect(settings.aspectRatio).toBe('2:3')
    })
  })
})
