/**
 * Schema Tests for Generate Infographic Tool
 *
 * Tests Zod schema validation for generate_infographic tool parameters.
 *
 * @module tools/generate-infographic/__tests__/schema.test
 */

import {
  PERFORMANCE_GUARDS,
  checkLayoutAspectRatioCompat,
  generateInfographicSchema,
} from '../schema'

describe('generateInfographicSchema', () => {
  describe('content validation', () => {
    it('should accept valid content', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Create an infographic about 5 steps to productivity',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.content).toBe('Create an infographic about 5 steps to productivity')
      }
    })

    it('should accept content at minimum length (10 chars)', () => {
      const result = generateInfographicSchema.safeParse({
        content: '1234567890',
      })
      expect(result.success).toBe(true)
    })

    it('should accept content at maximum length (4000 chars)', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'a'.repeat(4000),
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty content', () => {
      const result = generateInfographicSchema.safeParse({
        content: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('too short')
      }
    })

    it('should reject content too short (< 10 chars)', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'short',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('too short')
      }
    })

    it('should reject content too long (> 4000 chars)', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'a'.repeat(4001),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('exceeds')
      }
    })

    it('should reject missing content', () => {
      const result = generateInfographicSchema.safeParse({})
      expect(result.success).toBe(false)
    })
  })

  describe('style validation', () => {
    it.each(['minimal', 'colorful', 'corporate', 'playful'] as const)(
      'should accept valid style: %s',
      (style) => {
        const result = generateInfographicSchema.safeParse({
          content: 'Test content for infographic',
          style,
        })
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.style).toBe(style)
        }
      }
    )

    it('should default to minimal when style not provided', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBe('minimal')
      }
    })

    it('should reject invalid style', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        style: 'invalid-style',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('layout validation', () => {
    it.each(['vertical', 'horizontal', 'grid', 'timeline'] as const)(
      'should accept valid layout: %s',
      (layout) => {
        const result = generateInfographicSchema.safeParse({
          content: 'Test content for infographic',
          layout,
        })
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.layout).toBe(layout)
        }
      }
    )

    it('should default to vertical when layout not provided', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.layout).toBe('vertical')
      }
    })

    it('should reject invalid layout', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        layout: 'diagonal',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('brandColors validation (AC-18)', () => {
    it('should accept valid hex color array', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['#FF5733', '#3366CC', '#00FF00'],
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.brandColors).toEqual(['#FF5733', '#3366CC', '#00FF00'])
      }
    })

    it('should accept lowercase hex colors', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['#ff5733', '#aabbcc'],
      })
      expect(result.success).toBe(true)
    })

    it('should accept mixed case hex colors', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['#Ff5733', '#AaBbCc'],
      })
      expect(result.success).toBe(true)
    })

    it('should reject shorthand hex colors (#FFF)', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['#FFF'],
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('strict hex format')
      }
    })

    it('should reject rgb() colors', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['rgb(255, 87, 51)'],
      })
      expect(result.success).toBe(false)
    })

    it('should reject named colors', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['red', 'blue'],
      })
      expect(result.success).toBe(false)
    })

    it('should reject hex without #', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['FF5733'],
      })
      expect(result.success).toBe(false)
    })

    it('should reject more than 5 brand colors', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666'],
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('maximum 5')
      }
    })

    it('should accept up to 5 brand colors', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandColors: ['#111111', '#222222', '#333333', '#444444', '#555555'],
      })
      expect(result.success).toBe(true)
    })

    it('should allow brandColors to be optional', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.brandColors).toBeUndefined()
      }
    })
  })

  describe('brandFont validation', () => {
    it('should accept valid brandFont', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        brandFont: 'Modern sans-serif like Helvetica',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.brandFont).toBe('Modern sans-serif like Helvetica')
      }
    })

    it('should allow brandFont to be optional', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.brandFont).toBeUndefined()
      }
    })
  })

  describe('outputFormat validation', () => {
    it.each(['png', 'jpeg', 'webp'] as const)('should accept valid outputFormat: %s', (format) => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        outputFormat: format,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe(format)
      }
    })

    it('should default to png when outputFormat not provided', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe('png')
      }
    })

    it('should reject invalid outputFormat', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        outputFormat: 'gif',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('quality validation', () => {
    it('should accept valid quality values', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        quality: 80,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.quality).toBe(80)
      }
    })

    it('should accept quality at minimum (1)', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        quality: 1,
      })
      expect(result.success).toBe(true)
    })

    it('should accept quality at maximum (100)', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        quality: 100,
      })
      expect(result.success).toBe(true)
    })

    it('should reject quality below minimum', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        quality: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject quality above maximum', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        quality: 101,
      })
      expect(result.success).toBe(false)
    })

    it('should default to 85 when quality not provided', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.quality).toBe(85)
      }
    })
  })

  describe('aspectRatio validation', () => {
    it.each(['1:1', '16:9', '9:16', '4:3', '3:4'] as const)(
      'should accept valid aspectRatio: %s',
      (ratio) => {
        const result = generateInfographicSchema.safeParse({
          content: 'Test content for infographic',
          aspectRatio: ratio,
        })
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.aspectRatio).toBe(ratio)
        }
      }
    )

    it('should reject invalid aspectRatio format', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        aspectRatio: 'invalid',
      })
      expect(result.success).toBe(false)
    })

    it('should allow aspectRatio to be optional', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.aspectRatio).toBeUndefined()
      }
    })
  })

  describe('iconHints validation', () => {
    it('should accept valid iconHints array', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        iconHints: ['chart', 'lightbulb', 'arrow'],
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.iconHints).toEqual(['chart', 'lightbulb', 'arrow'])
      }
    })

    it('should reject iconHints with file paths', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        iconHints: ['./icons/chart.png'],
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('text descriptions')
      }
    })

    it('should reject iconHints with file extensions', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        iconHints: ['chart.svg'],
      })
      expect(result.success).toBe(false)
    })

    it('should reject iconHints with backslash paths', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        iconHints: ['icons\\chart'],
      })
      expect(result.success).toBe(false)
    })

    it('should reject more than 10 iconHints', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        iconHints: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'],
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('maximum 10')
      }
    })

    it('should accept up to 10 iconHints', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        iconHints: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty iconHint strings', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        iconHints: ['chart', ''],
      })
      expect(result.success).toBe(false)
    })

    it('should allow iconHints to be optional', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.iconHints).toBeUndefined()
      }
    })
  })

  describe('outputFilename validation', () => {
    it('should accept valid outputFilename', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
        outputFilename: 'my-infographic.png',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('my-infographic.png')
      }
    })

    it('should allow outputFilename to be optional', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Test content for infographic',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBeUndefined()
      }
    })
  })

  describe('full parameter combinations', () => {
    it('should accept all valid parameters together', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Create an infographic about 5 steps to productivity',
        style: 'corporate',
        layout: 'timeline',
        brandColors: ['#FF5733', '#3366CC'],
        brandFont: 'Helvetica Neue',
        outputFormat: 'webp',
        quality: 90,
        outputFilename: 'productivity-infographic.webp',
        aspectRatio: '16:9',
        iconHints: ['clock', 'checklist', 'target'],
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBe('corporate')
        expect(result.data.layout).toBe('timeline')
        expect(result.data.brandColors).toEqual(['#FF5733', '#3366CC'])
        expect(result.data.brandFont).toBe('Helvetica Neue')
        expect(result.data.outputFormat).toBe('webp')
        expect(result.data.quality).toBe(90)
        expect(result.data.outputFilename).toBe('productivity-infographic.webp')
        expect(result.data.aspectRatio).toBe('16:9')
        expect(result.data.iconHints).toEqual(['clock', 'checklist', 'target'])
      }
    })

    it('should apply all defaults correctly', () => {
      const result = generateInfographicSchema.safeParse({
        content: 'Minimal content test',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.style).toBe('minimal')
        expect(result.data.layout).toBe('vertical')
        expect(result.data.outputFormat).toBe('png')
        expect(result.data.quality).toBe(85)
        expect(result.data.brandColors).toBeUndefined()
        expect(result.data.brandFont).toBeUndefined()
        expect(result.data.outputFilename).toBeUndefined()
        expect(result.data.aspectRatio).toBeUndefined()
        expect(result.data.iconHints).toBeUndefined()
      }
    })
  })
})

describe('checkLayoutAspectRatioCompat (AC-16)', () => {
  it('should return null for compatible layout and aspect ratio', () => {
    expect(checkLayoutAspectRatioCompat('vertical', '9:16')).toBeNull()
    expect(checkLayoutAspectRatioCompat('horizontal', '16:9')).toBeNull()
    expect(checkLayoutAspectRatioCompat('grid', '1:1')).toBeNull()
    expect(checkLayoutAspectRatioCompat('timeline', '16:9')).toBeNull()
  })

  it('should return warning for incompatible layout and aspect ratio', () => {
    const warning = checkLayoutAspectRatioCompat('timeline', '9:16')
    expect(warning).not.toBeNull()
    expect(warning).toContain('timeline')
    expect(warning).toContain('9:16')
  })

  it('should return warning for vertical layout with horizontal aspect ratio', () => {
    const warning = checkLayoutAspectRatioCompat('vertical', '16:9')
    expect(warning).not.toBeNull()
    expect(warning).toContain('vertical')
  })

  it('should return null when aspectRatio is undefined', () => {
    expect(checkLayoutAspectRatioCompat('vertical', undefined)).toBeNull()
    expect(checkLayoutAspectRatioCompat('timeline', undefined)).toBeNull()
  })

  it('should return null for unknown layout', () => {
    expect(checkLayoutAspectRatioCompat('unknown', '16:9')).toBeNull()
  })
})

describe('PERFORMANCE_GUARDS', () => {
  it('should have correct default values', () => {
    expect(PERFORMANCE_GUARDS.minContentLength).toBe(10)
    expect(PERFORMANCE_GUARDS.maxContentLength).toBe(4000)
    expect(PERFORMANCE_GUARDS.maxBrandColors).toBe(5)
    expect(PERFORMANCE_GUARDS.maxIconHints).toBe(10)
    expect(PERFORMANCE_GUARDS.apiTimeout).toBe(120000)
    expect(PERFORMANCE_GUARDS.defaultStyle).toBe('minimal')
    expect(PERFORMANCE_GUARDS.defaultLayout).toBe('vertical')
    expect(PERFORMANCE_GUARDS.defaultQuality).toBe(85)
    expect(PERFORMANCE_GUARDS.defaultOutputFormat).toBe('png')
  })

  it('should have all supported formats', () => {
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('png')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('jpeg')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('webp')
  })
})
