/**
 * Schema Tests for Generate Character Set Tool
 *
 * @module tools/generate-character-set/__tests__/schema.test
 */

import { SUPPORTED_EXPRESSIONS, SUPPORTED_POSES } from '../constants'
import { PERFORMANCE_GUARDS, generateCharacterSetSchema } from '../schema'

describe('generateCharacterSetSchema', () => {
  describe('characterDescription validation', () => {
    it('should accept valid character description', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot with blue eyes',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty characterDescription', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('at least')
      }
    })

    it('should reject characterDescription that is too short', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'short',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          `${PERFORMANCE_GUARDS.minDescriptionLength}`
        )
      }
    })

    it('should reject characterDescription that is too long', () => {
      const longDescription = 'a'.repeat(PERFORMANCE_GUARDS.maxDescriptionLength + 1)
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: longDescription,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('exceeds')
      }
    })

    it('should accept characterDescription at max length', () => {
      const maxDescription = 'a'.repeat(PERFORMANCE_GUARDS.maxDescriptionLength)
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: maxDescription,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('referenceImage validation', () => {
    it('should accept valid local file path', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        referenceImage: '/path/to/image.png',
      })
      expect(result.success).toBe(true)
    })

    it('should reject path with traversal sequences', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        referenceImage: '/path/../to/image.png',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('traversal')
      }
    })

    it.each(['http://', 'https://', 'file://', 'data:'])(
      'should reject %s URL scheme',
      (scheme) => {
        const result = generateCharacterSetSchema.safeParse({
          characterDescription: 'A friendly robot mascot',
          referenceImage: `${scheme}example.com/image.png`,
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain('URL schemes not allowed')
        }
      }
    )
  })

  describe('poses validation', () => {
    it('should accept valid poses array', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        poses: ['front', 'back', 'side-left'],
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid pose values', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        poses: ['front', 'invalid-pose'],
      })
      expect(result.success).toBe(false)
    })

    it('should accept all supported poses', () => {
      for (const pose of SUPPORTED_POSES) {
        const result = generateCharacterSetSchema.safeParse({
          characterDescription: 'A friendly robot mascot',
          poses: [pose],
        })
        expect(result.success).toBe(true)
      }
    })
  })

  describe('expressions validation', () => {
    it('should accept valid expressions array', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        expressions: ['happy', 'sad', 'surprised'],
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid expression values', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        expressions: ['happy', 'invalid-expression'],
      })
      expect(result.success).toBe(false)
    })

    it('should accept all supported expressions', () => {
      for (const expression of SUPPORTED_EXPRESSIONS) {
        const result = generateCharacterSetSchema.safeParse({
          characterDescription: 'A friendly robot mascot',
          expressions: [expression],
        })
        expect(result.success).toBe(true)
      }
    })
  })

  describe('poses + expressions combined validation', () => {
    it('should reject when poses × expressions exceeds max', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        poses: ['front', 'back', 'side-left'],
        expressions: ['happy', 'sad', 'surprised'],
      })
      // 3 × 3 = 9 > 8
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('×')
        expect(result.error.issues[0]?.message).toContain('9')
      }
    })

    it('should accept when poses × expressions equals max', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        poses: ['front', 'back'],
        expressions: ['happy', 'sad', 'surprised', 'surprised'],
      })
      // 2 × 4 = 8 = max
      expect(result.success).toBe(true)
    })

    it('should accept when poses × expressions is under max', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        poses: ['front', 'back'],
        expressions: ['happy', 'sad'],
      })
      // 2 × 2 = 4 < 8
      expect(result.success).toBe(true)
    })
  })

  describe('style validation', () => {
    it.each(['cartoon', 'realistic', 'anime', 'chibi', 'pixel-art'])(
      'should accept %s style',
      (style) => {
        const result = generateCharacterSetSchema.safeParse({
          characterDescription: 'A friendly robot mascot',
          style,
        })
        expect(result.success).toBe(true)
      }
    )

    it('should default to cartoon style', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBe('cartoon')
      }
    })

    it('should reject invalid style', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        style: 'invalid-style',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFormat validation', () => {
    it.each(['png', 'jpeg', 'webp'])('should accept %s format', (format) => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        outputFormat: format,
      })
      expect(result.success).toBe(true)
    })

    it('should default to png format', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe('png')
      }
    })
  })

  describe('quality validation', () => {
    it('should accept quality between 1 and 100', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        quality: 50,
      })
      expect(result.success).toBe(true)
    })

    it('should reject quality below 1', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        quality: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality above 100', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        quality: 101,
      })
      expect(result.success).toBe(false)
    })

    it('should default to 85', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.quality).toBe(85)
      }
    })
  })

  describe('aspectRatio validation', () => {
    it.each(['1:1', '16:9', '9:16', '4:3', '3:4'])('should accept %s aspect ratio', (ratio) => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        aspectRatio: ratio,
      })
      expect(result.success).toBe(true)
    })

    it('should default to 1:1', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.aspectRatio).toBe('1:1')
      }
    })
  })

  describe('size validation', () => {
    it.each(['2k', '4k'])('should accept %s size', (size) => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        size,
      })
      expect(result.success).toBe(true)
    })

    it('should default to 2k', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.size).toBe('2k')
      }
    })
  })

  describe('previewMode validation', () => {
    it('should accept true', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        previewMode: true,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.previewMode).toBe(true)
      }
    })

    it('should accept false', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        previewMode: false,
      })
      expect(result.success).toBe(true)
    })

    it('should default to false', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.previewMode).toBe(false)
      }
    })
  })

  describe('outputMode validation', () => {
    it.each(['individual', 'sprite-sheet'])('should accept %s output mode', (mode) => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
        outputMode: mode,
      })
      expect(result.success).toBe(true)
    })

    it('should default to individual', () => {
      const result = generateCharacterSetSchema.safeParse({
        characterDescription: 'A friendly robot mascot',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputMode).toBe('individual')
      }
    })
  })
})
