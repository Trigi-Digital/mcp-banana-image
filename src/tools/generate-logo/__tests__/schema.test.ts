/**
 * Tests for Generate Logo Schema
 *
 * @module tools/generate-logo/__tests__/schema.test
 */

import { LOGO_ASPECT_RATIOS, LOGO_STYLES, NAMED_COLORS, generateLogoSchema } from '../schema'

describe('generateLogoSchema', () => {
  describe('businessName validation', () => {
    it('should accept valid business name', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.businessName).toBe('TechStart')
      }
    })

    it('should reject empty business name', () => {
      const result = generateLogoSchema.safeParse({
        businessName: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        const firstIssue = result.error.issues[0]
        expect(firstIssue?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing business name', () => {
      const result = generateLogoSchema.safeParse({})
      expect(result.success).toBe(false)
      // Zod returns 'invalid_type' error for missing required fields
    })

    it('should reject business name exceeding 100 characters', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'A'.repeat(101),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        const firstIssue = result.error.issues[0]
        expect(firstIssue?.message).toContain('exceeds 100 character limit')
      }
    })

    it('should accept business name at max length (100 characters)', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'A'.repeat(100),
      })
      expect(result.success).toBe(true)
    })
  })

  describe('tagline validation', () => {
    it('should accept valid tagline', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        tagline: 'Innovation Made Simple',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.tagline).toBe('Innovation Made Simple')
      }
    })

    it('should accept empty/undefined tagline', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.tagline).toBeUndefined()
      }
    })

    it('should reject tagline exceeding 150 characters', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        tagline: 'A'.repeat(151),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        const firstIssue = result.error.issues[0]
        expect(firstIssue?.message).toContain('exceeds 150 character limit')
      }
    })
  })

  describe('style validation', () => {
    it('should accept all valid styles', () => {
      for (const style of LOGO_STYLES) {
        const result = generateLogoSchema.safeParse({
          businessName: 'TechStart',
          style,
        })
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.style).toBe(style)
        }
      }
    })

    it('should default to modern style when not provided', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBe('modern')
      }
    })

    it('should reject invalid style', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        style: 'invalid-style',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('color validation', () => {
    it('should accept valid hex colors with 6 digits', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        primaryColor: '#FF5733',
        secondaryColor: '#000000',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.primaryColor).toBe('#FF5733')
        expect(result.data.secondaryColor).toBe('#000000')
      }
    })

    it('should accept valid hex colors with 3 digits', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        primaryColor: '#F53',
        secondaryColor: '#000',
      })
      expect(result.success).toBe(true)
    })

    it('should accept named colors', () => {
      for (const color of NAMED_COLORS) {
        const result = generateLogoSchema.safeParse({
          businessName: 'TechStart',
          primaryColor: color,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should accept named colors case-insensitively', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        primaryColor: 'RED',
        secondaryColor: 'Blue',
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid color format', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        primaryColor: 'not-a-color',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        const firstIssue = result.error.issues[0]
        expect(firstIssue?.message).toContain('invalid color format')
      }
    })

    it('should reject hex color without hash', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        primaryColor: 'FF5733',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('iconOnly validation', () => {
    it('should accept iconOnly as true', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        iconOnly: true,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.iconOnly).toBe(true)
      }
    })

    it('should accept iconOnly as false', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        iconOnly: false,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.iconOnly).toBe(false)
      }
    })

    it('should default to false when not provided', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.iconOnly).toBe(false)
      }
    })
  })

  describe('aspectRatio validation', () => {
    it('should accept all valid aspect ratios', () => {
      for (const ratio of LOGO_ASPECT_RATIOS) {
        const result = generateLogoSchema.safeParse({
          businessName: 'TechStart',
          aspectRatio: ratio,
        })
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.aspectRatio).toBe(ratio)
        }
      }
    })

    it('should default to 1:1 when not provided', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.aspectRatio).toBe('1:1')
      }
    })

    it('should reject invalid aspect ratio', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        aspectRatio: '4:3',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('transparentBackground validation', () => {
    it('should default to true when not provided', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.transparentBackground).toBe(true)
      }
    })

    it('should accept false value', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        transparentBackground: false,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.transparentBackground).toBe(false)
      }
    })
  })

  describe('fileName validation', () => {
    it('should accept valid fileName', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        fileName: 'my-custom-logo',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.fileName).toBe('my-custom-logo')
      }
    })

    it('should accept undefined fileName', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.fileName).toBeUndefined()
      }
    })
  })

  describe('businessDescription validation', () => {
    it('should accept valid business description', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        businessDescription: 'A technology startup focused on AI solutions',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.businessDescription).toBe('A technology startup focused on AI solutions')
      }
    })

    it('should reject description exceeding 500 characters', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        businessDescription: 'A'.repeat(501),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        const firstIssue = result.error.issues[0]
        expect(firstIssue?.message).toContain('exceeds 500 character limit')
      }
    })
  })

  describe('complete valid input', () => {
    it('should accept complete valid input with all fields', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
        tagline: 'Innovation Made Simple',
        style: 'modern',
        primaryColor: '#3B82F6',
        secondaryColor: '#1E40AF',
        iconOnly: false,
        aspectRatio: '1:1',
        transparentBackground: true,
        fileName: 'techstart-logo',
        businessDescription: 'A technology startup focused on AI solutions',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({
          businessName: 'TechStart',
          tagline: 'Innovation Made Simple',
          style: 'modern',
          primaryColor: '#3B82F6',
          secondaryColor: '#1E40AF',
          iconOnly: false,
          aspectRatio: '1:1',
          transparentBackground: true,
          fileName: 'techstart-logo',
          outputVariants: false,
          businessDescription: 'A technology startup focused on AI solutions',
        })
      }
    })

    it('should accept minimal valid input with defaults', () => {
      const result = generateLogoSchema.safeParse({
        businessName: 'TechStart',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({
          businessName: 'TechStart',
          style: 'modern',
          iconOnly: false,
          aspectRatio: '1:1',
          transparentBackground: true,
          outputVariants: false,
        })
      }
    })
  })
})
