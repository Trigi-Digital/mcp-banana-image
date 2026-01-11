/**
 * Helper Functions Tests for Generate Social Media Tool
 *
 * Tests for pure helper functions (split from handler.test.ts):
 * - normalizePlatformAlias
 * - getPlatformSettings
 * - getStylePromptEnhancements
 * - getContentTypePromptEnhancements
 * - getTextPositionPrompt
 *
 * @module tools/generate-social-media/__tests__/helpers.test
 */

import {
  getContentTypePromptEnhancements,
  getPlatformSettings,
  getStylePromptEnhancements,
  getTextPositionPrompt,
  normalizePlatformAlias,
} from '../handler'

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

  it('should normalize story to instagram-story', () => {
    expect(normalizePlatformAlias('story')).toBe('instagram-story')
  })

  it('should normalize stories to instagram-story', () => {
    expect(normalizePlatformAlias('stories')).toBe('instagram-story')
  })

  it('should return full platform name as-is', () => {
    expect(normalizePlatformAlias('instagram-post')).toBe('instagram-post')
  })

  it('should trim whitespace', () => {
    expect(normalizePlatformAlias('  ig  ')).toBe('instagram-post')
  })

  it('should normalize tw to twitter', () => {
    expect(normalizePlatformAlias('tw')).toBe('twitter')
  })

  it('should normalize x to twitter', () => {
    expect(normalizePlatformAlias('x')).toBe('twitter')
  })

  it('should normalize li to linkedin', () => {
    expect(normalizePlatformAlias('li')).toBe('linkedin')
  })

  it('should normalize pin to pinterest', () => {
    expect(normalizePlatformAlias('pin')).toBe('pinterest')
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

  it('should return instagram-reel settings', () => {
    const settings = getPlatformSettings('instagram-reel')
    expect(settings.aspectRatio).toBe('9:16')
  })

  it('should return tiktok settings', () => {
    const settings = getPlatformSettings('tiktok')
    expect(settings.aspectRatio).toBe('9:16')
  })

  it('should return youtube-thumbnail settings', () => {
    const settings = getPlatformSettings('youtube-thumbnail')
    expect(settings.aspectRatio).toBe('16:9')
    expect(settings.promptAdditions).toContain('Bold text space on right')
  })

  it('should return twitter settings', () => {
    const settings = getPlatformSettings('twitter')
    expect(settings.aspectRatio).toBe('16:9')
  })

  it('should return linkedin settings', () => {
    const settings = getPlatformSettings('linkedin')
    expect(settings.aspectRatio).toBe('1.91:1')
  })

  it('should return facebook-post settings', () => {
    const settings = getPlatformSettings('facebook-post')
    expect(settings.aspectRatio).toBe('1.91:1')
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

  it('should return empty array for unknown style', () => {
    const result = getStylePromptEnhancements('unknown' as any)
    expect(result).toEqual([])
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

  it('should return empty array for unknown content type', () => {
    const result = getContentTypePromptEnhancements('unknown' as any)
    expect(result).toEqual([])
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

  it('should return empty string for unknown position', () => {
    expect(getTextPositionPrompt('unknown' as any)).toBe('')
  })
})
