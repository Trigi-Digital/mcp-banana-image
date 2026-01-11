/**
 * Schema Tests for Blend Images Tool
 *
 * Tests Zod schema validation for blend_images tool parameters.
 *
 * @module tools/blend-images/__tests__/schema.test
 */

import { PERFORMANCE_GUARDS, blendImagesSchema } from '../schema'

describe('blendImagesSchema', () => {
  describe('imagePaths validation', () => {
    it('should accept valid array with 2 images', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./image1.png', './image2.jpg'],
        instruction: 'Blend these images together',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imagePaths).toHaveLength(2)
      }
    })

    it('should accept valid array with 3 images', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./image1.png', './image2.jpg', './image3.webp'],
        instruction: 'Blend these images together',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imagePaths).toHaveLength(3)
      }
    })

    it('should accept valid array with 4 images (maximum)', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./img1.png', './img2.png', './img3.png', './img4.png'],
        instruction: 'Create a collage',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imagePaths).toHaveLength(4)
      }
    })

    it('should reject array with fewer than 2 images', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./single.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('minimum 2 images required')
      }
    })

    it('should reject empty array', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: [],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('minimum 2 images required')
      }
    })

    it('should reject array with more than 4 images', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./1.png', './2.png', './3.png', './4.png', './5.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('maximum 4 images allowed')
      }
    })

    it('should reject missing imagePaths', () => {
      const result = blendImagesSchema.safeParse({
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
    })

    it('should reject empty string in imagePaths array', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./valid.png', ''],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })
  })

  describe('path traversal prevention', () => {
    it('should reject paths containing ".."', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./valid.png', '../../../etc/passwd'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('path traversal')
      }
    })

    it('should reject paths with hidden path traversal', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./images/../../../secret.png', './valid.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('path traversal')
      }
    })

    it('should accept paths without traversal sequences', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./images/photo.png', '/absolute/path/image.jpg'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('SSRF prevention', () => {
    it('should reject http:// URLs', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['http://evil.com/image.png', './valid.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('URLs not allowed')
      }
    })

    it('should reject https:// URLs', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./valid.png', 'https://evil.com/image.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('URLs not allowed')
      }
    })

    it('should reject AWS metadata endpoint', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['http://169.254.169.254/latest/meta-data/', './valid.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
    })

    it('should reject URLs case-insensitively', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['HTTP://EVIL.COM/image.png', './valid.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('instruction validation', () => {
    it('should accept valid instruction', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Place the subject from image 1 on the background of image 2',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty instruction', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing instruction', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
      })
      expect(result.success).toBe(false)
    })

    it('should reject instruction exceeding max length', () => {
      const longInstruction = 'a'.repeat(PERFORMANCE_GUARDS.maxInstructionLength + 1)
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: longInstruction,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('exceeds')
      }
    })

    it('should accept instruction at max length', () => {
      const maxInstruction = 'a'.repeat(PERFORMANCE_GUARDS.maxInstructionLength)
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: maxInstruction,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('blendMode validation', () => {
    it.each(['seamless', 'collage', 'double-exposure', 'overlay'] as const)(
      'should accept valid blendMode: %s',
      (mode) => {
        const result = blendImagesSchema.safeParse({
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend images',
          blendMode: mode,
        })
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.blendMode).toBe(mode)
        }
      }
    )

    it('should default to seamless when blendMode not provided', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.blendMode).toBe('seamless')
      }
    })

    it('should reject invalid blendMode', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        blendMode: 'invalid-mode',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFormat validation', () => {
    it.each(['png', 'jpeg', 'webp'] as const)('should accept valid outputFormat: %s', (format) => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        outputFormat: format,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe(format)
      }
    })

    it('should default to png when outputFormat not provided', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe('png')
      }
    })

    it('should reject invalid outputFormat', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        outputFormat: 'gif',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('quality validation', () => {
    it('should accept valid quality values', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        quality: 80,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.quality).toBe(80)
      }
    })

    it('should accept quality at minimum (1)', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        quality: 1,
      })
      expect(result.success).toBe(true)
    })

    it('should accept quality at maximum (100)', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        quality: 100,
      })
      expect(result.success).toBe(true)
    })

    it('should reject quality below minimum', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        quality: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality above maximum', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        quality: 101,
      })
      expect(result.success).toBe(false)
    })

    it('should default to 85 when quality not provided', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.quality).toBe(85)
      }
    })
  })

  describe('opacity validation', () => {
    it('should accept valid opacity values', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        opacity: 0.5,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.opacity).toBe(0.5)
      }
    })

    it('should accept opacity at minimum (0)', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        opacity: 0,
      })
      expect(result.success).toBe(true)
    })

    it('should accept opacity at maximum (1)', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        opacity: 1,
      })
      expect(result.success).toBe(true)
    })

    it('should reject opacity below minimum', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        opacity: -0.1,
      })
      expect(result.success).toBe(false)
    })

    it('should reject opacity above maximum', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        opacity: 1.1,
      })
      expect(result.success).toBe(false)
    })

    it('should default to 0.7 when opacity not provided', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.opacity).toBe(0.7)
      }
    })
  })

  describe('aspectRatio validation', () => {
    it.each(['1:1', '16:9', '4:3', '9:16', '21:9'])(
      'should accept valid aspectRatio: %s',
      (ratio) => {
        const result = blendImagesSchema.safeParse({
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend images',
          aspectRatio: ratio,
        })
        expect(result.success).toBe(true)
      }
    )

    it('should reject invalid aspectRatio format', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        aspectRatio: 'invalid',
      })
      expect(result.success).toBe(false)
    })

    it('should allow aspectRatio to be optional', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.aspectRatio).toBeUndefined()
      }
    })
  })

  describe('resizeBehavior validation', () => {
    it.each(['stretch', 'contain', 'cover', 'none'] as const)(
      'should accept valid resizeBehavior: %s',
      (behavior) => {
        const result = blendImagesSchema.safeParse({
          imagePaths: ['./a.png', './b.png'],
          instruction: 'Blend images',
          resizeBehavior: behavior,
        })
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.resizeBehavior).toBe(behavior)
        }
      }
    )

    it('should default to contain when resizeBehavior not provided', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.resizeBehavior).toBe('contain')
      }
    })

    it('should reject invalid resizeBehavior', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        resizeBehavior: 'fill',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFilename validation', () => {
    it('should accept valid outputFilename', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
        outputFilename: 'my-blend.png',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('my-blend.png')
      }
    })

    it('should allow outputFilename to be optional', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend images',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBeUndefined()
      }
    })
  })

  describe('full parameter combinations', () => {
    it('should accept all valid parameters together', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./background.jpg', './subject.png', './overlay.png'],
        instruction: 'Place subject on background with overlay',
        blendMode: 'overlay',
        outputFormat: 'webp',
        quality: 90,
        outputFilename: 'composite.webp',
        opacity: 0.8,
        aspectRatio: '16:9',
        resizeBehavior: 'cover',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imagePaths).toHaveLength(3)
        expect(result.data.blendMode).toBe('overlay')
        expect(result.data.outputFormat).toBe('webp')
        expect(result.data.quality).toBe(90)
        expect(result.data.outputFilename).toBe('composite.webp')
        expect(result.data.opacity).toBe(0.8)
        expect(result.data.aspectRatio).toBe('16:9')
        expect(result.data.resizeBehavior).toBe('cover')
      }
    })

    it('should apply all defaults correctly', () => {
      const result = blendImagesSchema.safeParse({
        imagePaths: ['./a.png', './b.png'],
        instruction: 'Blend',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.blendMode).toBe('seamless')
        expect(result.data.outputFormat).toBe('png')
        expect(result.data.quality).toBe(85)
        expect(result.data.opacity).toBe(0.7)
        expect(result.data.resizeBehavior).toBe('contain')
        expect(result.data.outputFilename).toBeUndefined()
        expect(result.data.aspectRatio).toBeUndefined()
      }
    })
  })
})

describe('PERFORMANCE_GUARDS', () => {
  it('should have correct default values', () => {
    expect(PERFORMANCE_GUARDS.maxImagesCount).toBe(4)
    expect(PERFORMANCE_GUARDS.maxInputSizePerImage).toBe(10 * 1024 * 1024)
    expect(PERFORMANCE_GUARDS.maxTotalInputSize).toBe(20 * 1024 * 1024)
    expect(PERFORMANCE_GUARDS.apiTimeout).toBe(120000)
    expect(PERFORMANCE_GUARDS.maxRetryAttempts).toBe(2)
    expect(PERFORMANCE_GUARDS.defaultBlendMode).toBe('seamless')
    expect(PERFORMANCE_GUARDS.defaultOpacity).toBe(0.7)
    expect(PERFORMANCE_GUARDS.defaultQuality).toBe(85)
    expect(PERFORMANCE_GUARDS.defaultOutputFormat).toBe('png')
    expect(PERFORMANCE_GUARDS.defaultResizeBehavior).toBe('contain')
    expect(PERFORMANCE_GUARDS.maxInstructionLength).toBe(2000)
  })

  it('should have all supported formats', () => {
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('jpeg')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('jpg')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('png')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('webp')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('gif')
  })
})
