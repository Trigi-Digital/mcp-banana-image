/**
 * Tests for Convert Image Schema
 */

import { type ConvertImageInput, convertImageSchema } from '../schema'

describe('convert-image schema', () => {
  describe('required parameters', () => {
    it('should accept valid input with required fields', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
      })
      expect(result.success).toBe(true)
    })

    it('should reject missing inputPath', () => {
      const result = convertImageSchema.safeParse({
        outputFormat: 'webp',
      })
      expect(result.success).toBe(false)
    })

    it('should reject missing outputFormat', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
      })
      expect(result.success).toBe(false)
    })

    it('should reject empty inputPath', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '',
        outputFormat: 'png',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })
  })

  describe('outputFormat validation', () => {
    it('should accept all supported output formats', () => {
      const formats = ['png', 'jpeg', 'webp', 'avif'] as const
      for (const format of formats) {
        const result = convertImageSchema.safeParse({
          inputPath: '/path/to/image.png',
          outputFormat: format,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject invalid output format', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'bmp',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('quality validation', () => {
    it('should accept valid quality values', () => {
      const validValues = [1, 50, 100]
      for (const quality of validValues) {
        const result = convertImageSchema.safeParse({
          inputPath: '/path/to/image.png',
          outputFormat: 'webp',
          quality,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject quality below minimum', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
        quality: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality above maximum', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
        quality: 101,
      })
      expect(result.success).toBe(false)
    })

    it('should reject non-integer quality', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
        quality: 50.5,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('must be an integer')
      }
    })
  })

  describe('compressionPreset validation', () => {
    it('should accept all supported compression presets', () => {
      const presets = ['lossless', 'high', 'balanced', 'maximum'] as const
      for (const preset of presets) {
        // Skip lossless with jpeg
        const result = convertImageSchema.safeParse({
          inputPath: '/path/to/image.png',
          outputFormat: 'png',
          compressionPreset: preset,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject invalid compression preset', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'png',
        compressionPreset: 'ultra',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('refinement validations', () => {
    it('should reject quality with lossless preset', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'png',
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
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'jpeg',
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('JPEG format does not support lossless')
      }
    })

    it('should accept PNG with lossless preset', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'png',
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(true)
    })

    it('should accept WebP with lossless preset', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('default values', () => {
    it('should apply default stripMetadata of true', () => {
      const result = convertImageSchema.parse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
      })
      expect(result.stripMetadata).toBe(true)
    })

    it('should allow overriding stripMetadata', () => {
      const result = convertImageSchema.parse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
        stripMetadata: false,
      })
      expect(result.stripMetadata).toBe(false)
    })
  })

  describe('optional parameters', () => {
    it('should accept all optional parameters', () => {
      const result = convertImageSchema.safeParse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
        compressionPreset: 'balanced',
        quality: 80,
        fileName: 'converted-image',
        stripMetadata: false,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('type inference', () => {
    it('should infer correct type for parsed data', () => {
      const result = convertImageSchema.parse({
        inputPath: '/path/to/image.png',
        outputFormat: 'webp',
      })

      const input: ConvertImageInput = result
      expect(input.inputPath).toBe('/path/to/image.png')
      expect(input.outputFormat).toBe('webp')
      expect(input.stripMetadata).toBe(true)
    })
  })
})
