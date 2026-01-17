import { describe, expect, it } from 'vitest'
import { ZodError } from 'zod'
import {
  ASPECT_RATIOS,
  COMPRESSION_PRESETS,
  type GenerateImageInput,
  OUTPUT_FORMATS,
  generateImageSchema,
} from '../schema'

describe('generate-image schema', () => {
  describe('prompt validation', () => {
    it('should accept valid prompt', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'Generate a beautiful landscape',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty prompt', () => {
      const result = generateImageSchema.safeParse({
        prompt: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Prompt validation failed')
      }
    })

    it('should reject missing prompt', () => {
      const result = generateImageSchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('should reject prompt exceeding 4000 characters', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'a'.repeat(4001),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('exceeds 4000 character limit')
      }
    })

    it('should accept prompt at boundary (1 character)', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'a',
      })
      expect(result.success).toBe(true)
    })

    it('should accept prompt at boundary (4000 characters)', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'a'.repeat(4000),
      })
      expect(result.success).toBe(true)
    })
  })

  describe('default values (AC3)', () => {
    it('should apply default outputFormat of png', () => {
      const result = generateImageSchema.parse({
        prompt: 'test',
      })
      expect(result.outputFormat).toBe('png')
    })

    it('should apply default aspectRatio of 1:1', () => {
      const result = generateImageSchema.parse({
        prompt: 'test',
      })
      expect(result.aspectRatio).toBe('1:1')
    })

    it('should apply default stripMetadata of true', () => {
      const result = generateImageSchema.parse({
        prompt: 'test',
      })
      expect(result.stripMetadata).toBe(true)
    })

    it('should allow overriding defaults', () => {
      const result = generateImageSchema.parse({
        prompt: 'test',
        outputFormat: 'webp',
        aspectRatio: '16:9',
        stripMetadata: false,
      })
      expect(result.outputFormat).toBe('webp')
      expect(result.aspectRatio).toBe('16:9')
      expect(result.stripMetadata).toBe(false)
    })
  })

  describe('aspectRatio validation', () => {
    it('should accept all supported aspect ratios', () => {
      for (const ratio of ASPECT_RATIOS) {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          aspectRatio: ratio,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject invalid aspect ratio', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        aspectRatio: '4:1',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFormat validation', () => {
    it('should accept all supported output formats', () => {
      for (const format of OUTPUT_FORMATS) {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          outputFormat: format,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject invalid output format', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        outputFormat: 'bmp',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('compressionPreset validation', () => {
    it('should accept all supported compression presets', () => {
      for (const preset of COMPRESSION_PRESETS) {
        // Skip lossless with jpeg to avoid refinement error
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          outputFormat: 'png',
          compressionPreset: preset,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject invalid compression preset', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        compressionPreset: 'ultra',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('quality validation', () => {
    it('should accept valid quality values', () => {
      const validValues = [1, 50, 100]
      for (const quality of validValues) {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          quality,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject quality below minimum', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        quality: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality above maximum', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        quality: 101,
      })
      expect(result.success).toBe(false)
    })

    it('should reject non-integer quality', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        quality: 50.5,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('must be an integer')
      }
    })
  })

  describe('refinement validations', () => {
    it('should reject quality with lossless preset', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        quality: 80,
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'cannot specify custom quality with lossless'
        )
      }
    })

    it('should reject JPEG with lossless preset', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        outputFormat: 'jpeg',
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('JPEG format does not support lossless')
      }
    })

    it('should accept PNG with lossless preset', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        outputFormat: 'png',
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(true)
    })

    it('should accept WebP with lossless preset', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        outputFormat: 'webp',
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('boolean parameters', () => {
    it('should accept boolean blendImages', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        blendImages: true,
      })
      expect(result.success).toBe(true)
    })

    it('should accept boolean maintainCharacterConsistency', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        maintainCharacterConsistency: false,
      })
      expect(result.success).toBe(true)
    })

    it('should accept boolean useWorldKnowledge', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        useWorldKnowledge: true,
      })
      expect(result.success).toBe(true)
    })

    it('should reject non-boolean blendImages', () => {
      const result = generateImageSchema.safeParse({
        prompt: 'test',
        blendImages: 'true',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('error message format (AC4)', () => {
    it('should follow error template format', () => {
      const result = generateImageSchema.safeParse({
        prompt: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        const message = result.error.issues[0]?.message
        // Should follow "{Action} failed: {reason}. {suggestion}" pattern
        expect(message).toMatch(/validation failed:.*\./i)
      }
    })
  })

  describe('type inference', () => {
    it('should infer correct type for parsed data', () => {
      const result = generateImageSchema.parse({
        prompt: 'test',
      })

      // TypeScript will catch type errors at compile time
      const input: GenerateImageInput = result
      expect(input.prompt).toBe('test')
      expect(input.outputFormat).toBe('png')
      expect(input.aspectRatio).toBe('1:1')
    })
  })

  describe('resize parameters', () => {
    describe('targetWidth validation', () => {
      it('should accept valid targetWidth', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 800,
        })
        expect(result.success).toBe(true)
      })

      it('should accept boundary values', () => {
        const minResult = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 1,
        })
        expect(minResult.success).toBe(true)

        const maxResult = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 16384,
        })
        expect(maxResult.success).toBe(true)
      })

      it('should reject zero', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 0,
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain('minimum is 1 pixel')
        }
      })

      it('should reject negative', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: -100,
        })
        expect(result.success).toBe(false)
      })

      it('should reject above max', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 16385,
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain('maximum is 16384 pixels')
        }
      })

      it('should reject non-integer', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 800.5,
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain('must be an integer')
        }
      })
    })

    describe('targetHeight validation', () => {
      it('should accept valid targetHeight', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetHeight: 600,
        })
        expect(result.success).toBe(true)
      })

      it('should accept boundary values', () => {
        const minResult = generateImageSchema.safeParse({
          prompt: 'test',
          targetHeight: 1,
        })
        expect(minResult.success).toBe(true)

        const maxResult = generateImageSchema.safeParse({
          prompt: 'test',
          targetHeight: 16384,
        })
        expect(maxResult.success).toBe(true)
      })

      it('should reject zero', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetHeight: 0,
        })
        expect(result.success).toBe(false)
      })

      it('should reject above max', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetHeight: 16385,
        })
        expect(result.success).toBe(false)
      })

      it('should reject non-integer', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetHeight: 600.5,
        })
        expect(result.success).toBe(false)
      })
    })

    describe('resizeFit validation', () => {
      it('should accept all fit modes', () => {
        const fitModes = ['cover', 'contain', 'fill', 'inside', 'outside'] as const
        for (const fit of fitModes) {
          const result = generateImageSchema.safeParse({
            prompt: 'test',
            resizeFit: fit,
          })
          expect(result.success).toBe(true)
        }
      })

      it('should reject invalid fit mode', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          resizeFit: 'stretch',
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain('resizeFit validation failed')
        }
      })
    })

    describe('resizeBackground validation', () => {
      it('should accept valid hex colors', () => {
        const validColors = ['#FFFFFF', '#000000', '#FF5733', '#000000FF', '#FFFFFFCC']
        for (const color of validColors) {
          const result = generateImageSchema.safeParse({
            prompt: 'test',
            resizeBackground: color,
          })
          expect(result.success).toBe(true)
        }
      })

      it('should reject invalid hex formats', () => {
        const invalidColors = ['#GGG', 'red', 'rgb(255,0,0)', '#FFF', '000000', '#12345']
        for (const color of invalidColors) {
          const result = generateImageSchema.safeParse({
            prompt: 'test',
            resizeBackground: color,
          })
          expect(result.success).toBe(false)
        }
      })

      it('should show correct error message for invalid hex', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          resizeBackground: 'red',
        })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues[0]?.message).toContain('must be hex color')
        }
      })
    })

    describe('combined resize params', () => {
      it('should accept all resize params together', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 1920,
          targetHeight: 1080,
          resizeFit: 'cover',
          resizeBackground: '#FFFFFF',
        })
        expect(result.success).toBe(true)
      })

      it('should work with targetWidth only', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetWidth: 800,
        })
        expect(result.success).toBe(true)
      })

      it('should work with targetHeight only', () => {
        const result = generateImageSchema.safeParse({
          prompt: 'test',
          targetHeight: 600,
        })
        expect(result.success).toBe(true)
      })
    })
  })
})
