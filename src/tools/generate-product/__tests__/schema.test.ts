/**
 * Schema Tests for Generate Product Tool
 *
 * Tests for Zod validation schema covering:
 * - Required fields validation
 * - Optional fields with defaults
 * - Enum validation (background, lighting, style, platform, productCategory)
 * - String length validation (productDescription, context)
 *
 * @module tools/generate-product/__tests__/schema.test
 */

import {
  MARKETPLACE_PLATFORMS,
  OUTPUT_FORMATS,
  PRODUCT_ASPECT_RATIOS,
  PRODUCT_BACKGROUNDS,
  PRODUCT_CATEGORIES,
  PRODUCT_LIGHTING,
  PRODUCT_STYLES,
  generateProductSchema,
} from '../schema'

describe('generateProductSchema', () => {
  describe('productDescription field', () => {
    it('should accept valid productDescription', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'handmade leather wallet',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty productDescription', () => {
      const result = generateProductSchema.safeParse({
        productDescription: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing productDescription', () => {
      const result = generateProductSchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('should reject productDescription exceeding 2000 characters', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'a'.repeat(2001),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('2000 character limit')
      }
    })

    it('should accept productDescription at max length (2000)', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'a'.repeat(2000),
      })
      expect(result.success).toBe(true)
    })
  })

  describe('style field', () => {
    it('should be optional', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBeUndefined()
      }
    })

    it.each(PRODUCT_STYLES)('should accept style: %s', (style) => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        style,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid style', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        style: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('background field', () => {
    it('should default to white when not provided', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.background).toBe('white')
      }
    })

    it.each(PRODUCT_BACKGROUNDS)('should accept background: %s', (background) => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        background,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid background', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        background: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('lighting field', () => {
    it('should default to studio when not provided', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.lighting).toBe('studio')
      }
    })

    it.each(PRODUCT_LIGHTING)('should accept lighting: %s', (lighting) => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        lighting,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid lighting', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        lighting: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('context field', () => {
    it('should be optional', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.context).toBeUndefined()
      }
    })

    it('should accept valid context', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        context: 'on a wooden table in a cozy kitchen',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty context when provided', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        context: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject context exceeding 500 characters', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        context: 'a'.repeat(501),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('500 character limit')
      }
    })

    it('should accept context at max length (500)', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        context: 'a'.repeat(500),
      })
      expect(result.success).toBe(true)
    })
  })

  describe('platform field', () => {
    it('should default to general when not provided', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.platform).toBe('general')
      }
    })

    it.each(MARKETPLACE_PLATFORMS)('should accept platform: %s', (platform) => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        platform,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid platform', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        platform: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('productCategory field', () => {
    it('should default to general when not provided', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.productCategory).toBe('general')
      }
    })

    it.each(PRODUCT_CATEGORIES)('should accept productCategory: %s', (productCategory) => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        productCategory,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid productCategory', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        productCategory: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('aspectRatio field', () => {
    it('should default to 1:1 when not provided', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.aspectRatio).toBe('1:1')
      }
    })

    it.each(PRODUCT_ASPECT_RATIOS)('should accept aspectRatio: %s', (aspectRatio) => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        aspectRatio,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid aspectRatio', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        aspectRatio: '2:1',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFormat field', () => {
    it('should default to png when not provided', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe('png')
      }
    })

    it.each(OUTPUT_FORMATS)('should accept outputFormat: %s', (outputFormat) => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        outputFormat,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid outputFormat', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        outputFormat: 'gif',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFilename field', () => {
    it('should be optional', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test product',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBeUndefined()
      }
    })

    it('should accept custom filename', () => {
      const result = generateProductSchema.safeParse({
        productDescription: 'test',
        outputFilename: 'my-product-photo',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('my-product-photo')
      }
    })
  })

  describe('constants exports', () => {
    it('should export PRODUCT_BACKGROUNDS array', () => {
      expect(PRODUCT_BACKGROUNDS).toEqual(['white', 'gradient', 'lifestyle', 'contextual'])
    })

    it('should export PRODUCT_LIGHTING array', () => {
      expect(PRODUCT_LIGHTING).toEqual(['soft', 'dramatic', 'natural', 'studio'])
    })

    it('should export PRODUCT_ASPECT_RATIOS array', () => {
      expect(PRODUCT_ASPECT_RATIOS).toEqual(['1:1', '4:3', '3:4', '16:9'])
    })

    it('should export PRODUCT_STYLES array', () => {
      expect(PRODUCT_STYLES).toEqual(['clean', 'warm', 'premium', 'rustic', 'minimal'])
    })

    it('should export MARKETPLACE_PLATFORMS array', () => {
      expect(MARKETPLACE_PLATFORMS).toEqual(['amazon', 'shopee', 'tokopedia', 'general'])
    })

    it('should export PRODUCT_CATEGORIES array', () => {
      expect(PRODUCT_CATEGORIES).toEqual([
        'general',
        'food',
        'fashion',
        'electronics',
        'jewelry',
        'furniture',
      ])
    })

    it('should export OUTPUT_FORMATS array', () => {
      expect(OUTPUT_FORMATS).toEqual(['png', 'jpeg', 'webp'])
    })
  })
})
