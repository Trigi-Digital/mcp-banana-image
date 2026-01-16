/**
 * Schema Tests for Generate Icon Tool
 *
 * Tests for Zod validation schema covering:
 * - Required fields validation
 * - Optional fields with defaults
 * - Enum validation (purpose, style)
 * - String length validation
 *
 * @module tools/generate-icon/__tests__/schema.test
 */

import { ICON_PURPOSES, ICON_SIZES, ICON_STYLES, generateIconSchema } from '../schema'

describe('generateIconSchema', () => {
  describe('description field', () => {
    it('should accept valid description', () => {
      const result = generateIconSchema.safeParse({
        description: 'shopping cart',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty description', () => {
      const result = generateIconSchema.safeParse({
        description: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing description', () => {
      const result = generateIconSchema.safeParse({})
      expect(result.success).toBe(false)
    })

    it('should reject description exceeding 1000 characters', () => {
      const result = generateIconSchema.safeParse({
        description: 'a'.repeat(1001),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('1000 character limit')
      }
    })

    it('should accept description at max length (1000)', () => {
      const result = generateIconSchema.safeParse({
        description: 'a'.repeat(1000),
      })
      expect(result.success).toBe(true)
    })
  })

  describe('purpose field', () => {
    it('should default to icon when not provided', () => {
      const result = generateIconSchema.safeParse({
        description: 'test icon',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.purpose).toBe('icon')
      }
    })

    it.each(ICON_PURPOSES)('should accept purpose: %s', (purpose) => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        purpose,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid purpose', () => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        purpose: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('style field', () => {
    it('should default to flat when not provided', () => {
      const result = generateIconSchema.safeParse({
        description: 'test icon',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBe('flat')
      }
    })

    it.each(ICON_STYLES)('should accept style: %s', (style) => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        style,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid style', () => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        style: 'invalid',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('size field', () => {
    it('should default to 256 when not provided', () => {
      const result = generateIconSchema.safeParse({
        description: 'test icon',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.size).toBe('256')
      }
    })

    it.each(['16', '32', '64', '128', '256', '512'])('should accept size: %s', (size) => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        size,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid size', () => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        size: '100',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('transparentBackground field', () => {
    it('should default to true when not provided', () => {
      const result = generateIconSchema.safeParse({
        description: 'test icon',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.transparentBackground).toBe(true)
      }
    })

    it('should accept false', () => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        transparentBackground: false,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.transparentBackground).toBe(false)
      }
    })
  })

  describe('backgroundColor field', () => {
    it('should be optional', () => {
      const result = generateIconSchema.safeParse({
        description: 'test icon',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.backgroundColor).toBeUndefined()
      }
    })

    it('should accept hex color', () => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        backgroundColor: '#FFFFFF',
      })
      expect(result.success).toBe(true)
    })

    it('should accept named color', () => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        backgroundColor: 'white',
      })
      expect(result.success).toBe(true)
    })
  })

  describe('fileName field', () => {
    it('should be optional', () => {
      const result = generateIconSchema.safeParse({
        description: 'test icon',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.fileName).toBeUndefined()
      }
    })

    it('should accept custom filename', () => {
      const result = generateIconSchema.safeParse({
        description: 'test',
        fileName: 'my-icon',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.fileName).toBe('my-icon')
      }
    })
  })

  describe('constants exports', () => {
    it('should export ICON_PURPOSES array', () => {
      expect(ICON_PURPOSES).toEqual(['icon', 'avatar', 'sticker'])
    })

    it('should export ICON_STYLES array', () => {
      expect(ICON_STYLES).toEqual(['flat', 'outlined', 'filled', 'gradient', '3d', 'hand-drawn'])
    })

    it('should export ICON_SIZES array', () => {
      expect(ICON_SIZES).toEqual(['16', '32', '64', '128', '256', '512'])
    })
  })
})
