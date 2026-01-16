/**
 * Tests for Resize Image Schema
 *
 * Tests the resize_image tool schema validation.
 */

import { describe, expect, it } from 'vitest'
import { resizeImageSchema } from '../schema'

describe('resizeImageSchema', () => {
  describe('valid inputs', () => {
    it('should accept width only', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
      })
      expect(result.success).toBe(true)
    })

    it('should accept height only', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        height: 600,
      })
      expect(result.success).toBe(true)
    })

    it('should accept both width and height', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        height: 600,
      })
      expect(result.success).toBe(true)
    })

    it('should accept all fit modes', () => {
      const fitModes = ['cover', 'contain', 'fill', 'inside', 'outside']
      for (const fit of fitModes) {
        const result = resizeImageSchema.safeParse({
          inputPath: '/valid/image.png',
          width: 800,
          fit,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should accept all output formats', () => {
      const formats = ['png', 'jpeg', 'webp', 'avif']
      for (const outputFormat of formats) {
        const result = resizeImageSchema.safeParse({
          inputPath: '/valid/image.png',
          width: 800,
          outputFormat,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should accept valid hex background colors', () => {
      const colors = ['#FFFFFF', '#000000', '#FF5500', '#FFFFFFFF']
      for (const background of colors) {
        const result = resizeImageSchema.safeParse({
          inputPath: '/valid/image.png',
          width: 800,
          background,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should accept quality values 1-100', () => {
      const result1 = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        quality: 1,
      })
      expect(result1.success).toBe(true)

      const result100 = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        quality: 100,
      })
      expect(result100.success).toBe(true)
    })
  })

  describe('invalid inputs', () => {
    it('should reject missing inputPath', () => {
      const result = resizeImageSchema.safeParse({
        width: 800,
      })
      expect(result.success).toBe(false)
    })

    it('should reject empty inputPath', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '',
        width: 800,
      })
      expect(result.success).toBe(false)
    })

    it('should reject neither width nor height', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
      })
      expect(result.success).toBe(false)
    })

    it('should reject width less than 1', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject height less than 1', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        height: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject width greater than 16384', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 16385,
      })
      expect(result.success).toBe(false)
    })

    it('should reject invalid fit mode', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        fit: 'invalid',
      })
      expect(result.success).toBe(false)
    })

    it('should reject invalid output format', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        outputFormat: 'gif',
      })
      expect(result.success).toBe(false)
    })

    it('should reject invalid background color', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        background: 'red',
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality with lossless preset', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        quality: 80,
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(false)
    })

    it('should reject JPEG with lossless preset', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        outputFormat: 'jpeg',
        compressionPreset: 'lossless',
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality less than 1', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        quality: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality greater than 100', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
        quality: 101,
      })
      expect(result.success).toBe(false)
    })
  })

  describe('default values', () => {
    it('should default stripMetadata to true', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.stripMetadata).toBe(true)
      }
    })

    it('should default withoutEnlargement to false', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.withoutEnlargement).toBe(false)
      }
    })

    it('should default withoutReduction to false', () => {
      const result = resizeImageSchema.safeParse({
        inputPath: '/valid/image.png',
        width: 800,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.withoutReduction).toBe(false)
      }
    })
  })
})
