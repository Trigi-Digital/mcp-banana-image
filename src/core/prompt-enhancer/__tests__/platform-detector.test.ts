/**
 * Platform Detector Tests
 *
 * Unit tests for platform detection functionality.
 */

import { detectPlatform } from '../platform-detector'

describe('PlatformDetector', () => {
  describe('Instagram Detection', () => {
    it('should detect Instagram post', () => {
      const result = detectPlatform('Create an Instagram post for my brand')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('instagram-post')
      expect(result?.aspectRatio).toBe('1:1')
      expect(result?.styleSuggestion).toContain('Vibrant')
    })

    it('should detect Instagram photo', () => {
      const result = detectPlatform('An Instagram photo of food')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('instagram-post')
      expect(result?.aspectRatio).toBe('1:1')
    })

    it('should detect Instagram story', () => {
      const result = detectPlatform('Make an Instagram story')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('instagram-story')
      expect(result?.aspectRatio).toBe('9:16')
      expect(result?.styleSuggestion).toContain('mobile-optimized')
    })

    it('should detect Instagram stories (plural)', () => {
      const result = detectPlatform('Instagram stories for my account')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('instagram-story')
    })

    it('should detect Instagram reel', () => {
      const result = detectPlatform('An Instagram reel thumbnail')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('instagram-story')
      expect(result?.aspectRatio).toBe('9:16')
    })

    it('should detect generic Instagram mention', () => {
      const result = detectPlatform('Something for Instagram')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('instagram')
      expect(result?.aspectRatio).toBe('4:5')
    })
  })

  describe('LinkedIn Detection', () => {
    it('should detect LinkedIn', () => {
      const result = detectPlatform('A LinkedIn banner for professionals')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('linkedin')
      expect(result?.aspectRatio).toBe('1.91:1')
      expect(result?.styleSuggestion).toContain('Professional')
    })

    it('should be case insensitive', () => {
      const result = detectPlatform('LINKEDIN post')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('linkedin')
    })
  })

  describe('Twitter/X Detection', () => {
    it('should detect Twitter', () => {
      const result = detectPlatform('A Twitter header image')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('twitter')
      expect(result?.aspectRatio).toBe('16:9')
      expect(result?.styleSuggestion).toContain('Eye-catching')
    })

    it('should detect x.com reference', () => {
      const result = detectPlatform('Image for x.com profile')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('twitter')
    })

    it('should detect tweet mention', () => {
      const result = detectPlatform('A tweet image')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('twitter')
    })
  })

  describe('Pinterest Detection', () => {
    it('should detect Pinterest', () => {
      const result = detectPlatform('A Pinterest pin for recipes')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('pinterest')
      expect(result?.aspectRatio).toBe('2:3')
      expect(result?.styleSuggestion).toContain('Inspirational')
    })
  })

  describe('TikTok Detection', () => {
    it('should detect TikTok', () => {
      const result = detectPlatform('A TikTok video thumbnail')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('tiktok')
      expect(result?.aspectRatio).toBe('9:16')
      expect(result?.styleSuggestion).toContain('Dynamic')
    })
  })

  describe('Facebook Detection', () => {
    it('should detect Facebook', () => {
      const result = detectPlatform('A Facebook cover photo')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('facebook')
      expect(result?.aspectRatio).toBe('1.91:1')
      expect(result?.styleSuggestion).toContain('Social')
    })
  })

  describe('YouTube Detection', () => {
    it('should detect YouTube thumbnail', () => {
      const result = detectPlatform('A YouTube thumbnail for my video')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('youtube-thumbnail')
      expect(result?.aspectRatio).toBe('16:9')
      expect(result?.styleSuggestion).toContain('Bold')
    })

    it('should detect YouTube cover', () => {
      const result = detectPlatform('YouTube cover image')

      expect(result).toBeDefined()
      expect(result?.platform).toBe('youtube-thumbnail')
    })

    it('should not detect generic YouTube mention', () => {
      // Generic YouTube without thumbnail/cover should not match
      const result = detectPlatform('YouTube')

      expect(result).toBeUndefined()
    })
  })

  describe('No Platform Detection', () => {
    it('should return undefined for generic prompts', () => {
      const result = detectPlatform('A beautiful sunset over mountains')

      expect(result).toBeUndefined()
    })

    it('should return undefined for empty string', () => {
      const result = detectPlatform('')

      expect(result).toBeUndefined()
    })

    it('should return undefined for unrelated content', () => {
      const result = detectPlatform('Product photography for catalog')

      expect(result).toBeUndefined()
    })
  })

  describe('Priority Order', () => {
    it('should prioritize Instagram post over generic Instagram', () => {
      const result = detectPlatform('Instagram post about travel')

      expect(result?.platform).toBe('instagram-post')
    })

    it('should prioritize Instagram story over generic Instagram', () => {
      const result = detectPlatform('Instagram story content')

      expect(result?.platform).toBe('instagram-story')
    })
  })
})
