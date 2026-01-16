/**
 * Style Transfer Schema Tests
 *
 * Tests for Zod validation schema of the style_transfer tool.
 *
 * @module tools/style-transfer/__tests__/schema.test
 */

import { PERFORMANCE_GUARDS, styleTransferSchema } from '../schema'

describe('styleTransferSchema', () => {
  describe('referenceStyleImage validation', () => {
    it('should accept valid file path', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/path/to/style.jpg',
        contentDescription: 'A mountain landscape at sunset',
      })
      expect(result.success).toBe(true)
    })

    it('should reject path traversal sequences', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '../../../etc/passwd',
        contentDescription: 'test',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('path traversal')
      }
    })

    it.each(['http://', 'https://', 'file://', 'data:'])(
      'should reject %s URL scheme',
      (scheme) => {
        const result = styleTransferSchema.safeParse({
          referenceStyleImage: `${scheme}example.com/image.jpg`,
          contentDescription: 'test',
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain('URL schemes not allowed')
        }
      }
    )
  })

  describe('referenceStyleImages validation', () => {
    it('should accept array of valid paths', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImages: ['/path/to/style1.jpg', '/path/to/style2.jpg'],
        contentDescription: 'A mountain landscape',
      })
      expect(result.success).toBe(true)
    })

    it('should reject array exceeding max size', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImages: ['/a.jpg', '/b.jpg', '/c.jpg', '/d.jpg'],
        contentDescription: 'test',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('maximum 3')
      }
    })

    it('should reject URLs in array', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImages: ['/local.jpg', 'https://remote.com/image.jpg'],
        contentDescription: 'test',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('mutual exclusion: reference images', () => {
    it('should reject both referenceStyleImage AND referenceStyleImages', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/single.jpg',
        referenceStyleImages: ['/multi1.jpg', '/multi2.jpg'],
        contentDescription: 'test',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'both referenceStyleImage and referenceStyleImages'
        )
      }
    })

    it('should reject when no reference is provided', () => {
      const result = styleTransferSchema.safeParse({
        contentDescription: 'A beautiful landscape',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('no style reference provided')
      }
    })
  })

  describe('mutual exclusion: content sources', () => {
    it('should accept contentDescription only', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'A peaceful forest scene',
      })
      expect(result.success).toBe(true)
    })

    it('should accept contentImage only', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentImage: '/content.jpg',
      })
      expect(result.success).toBe(true)
    })

    it('should reject both contentDescription AND contentImage', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'A landscape',
        contentImage: '/content.jpg',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'both contentDescription and contentImage'
        )
      }
    })

    it('should reject neither content source (unless analyzeStyleOnly)', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('no content source provided')
      }
    })

    it('should allow no content when analyzeStyleOnly is true', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        analyzeStyleOnly: true,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('styleStrength validation', () => {
    it('should accept values in range 0.1-1.0', () => {
      const validValues = [0.1, 0.3, 0.5, 0.8, 1.0]
      for (const value of validValues) {
        const result = styleTransferSchema.safeParse({
          referenceStyleImage: '/style.jpg',
          contentDescription: 'test',
          styleStrength: value,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject values below 0.1', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        styleStrength: 0.05,
      })
      expect(result.success).toBe(false)
    })

    it('should reject values above 1.0', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        styleStrength: 1.5,
      })
      expect(result.success).toBe(false)
    })

    it('should default to 0.8', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.styleStrength).toBe(PERFORMANCE_GUARDS.defaultStyleStrength)
      }
    })
  })

  describe('preserveElements validation', () => {
    it('should accept valid preserve elements', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        preserveElements: ['colors', 'composition', 'subject'],
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid preserve elements', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        preserveElements: ['invalid_element'],
      })
      expect(result.success).toBe(false)
    })
  })

  describe('styleAspects validation', () => {
    it('should accept valid style aspects', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        styleAspects: ['color', 'texture', 'brushwork'],
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid style aspects', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        styleAspects: ['not_a_valid_aspect'],
      })
      expect(result.success).toBe(false)
    })
  })

  describe('output options validation', () => {
    it.each(['png', 'jpeg', 'webp'])('should accept %s output format', (format) => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        outputFormat: format,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid output format', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        outputFormat: 'gif',
      })
      expect(result.success).toBe(false)
    })

    it('should accept quality in range 1-100', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        quality: 75,
      })
      expect(result.success).toBe(true)
    })

    it.each(['1:1', '16:9', '9:16', '4:3', '3:4'])('should accept %s aspect ratio', (ratio) => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        aspectRatio: ratio,
      })
      expect(result.success).toBe(true)
    })

    it.each(['2k', '4k'])('should accept %s size', (size) => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
        size: size,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('contentDescription length validation', () => {
    it('should accept description within limits', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'A beautiful mountain landscape at sunset with golden light',
      })
      expect(result.success).toBe(true)
    })

    it('should reject description exceeding max length', () => {
      const longDescription = 'x'.repeat(PERFORMANCE_GUARDS.maxContentDescriptionLength + 1)
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: longDescription,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('exceeds')
      }
    })
  })

  describe('defaults', () => {
    it('should apply all defaults correctly', () => {
      const result = styleTransferSchema.safeParse({
        referenceStyleImage: '/style.jpg',
        contentDescription: 'test',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.styleStrength).toBe(0.8)
        expect(result.data.outputFormat).toBe('png')
        expect(result.data.quality).toBe(85)
        expect(result.data.aspectRatio).toBe('1:1')
        expect(result.data.size).toBe('2k')
        expect(result.data.analyzeStyleOnly).toBe(false)
      }
    })
  })
})
