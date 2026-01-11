/**
 * Schema Tests for Generate UGC Tool
 *
 * Tests Zod schema validation for generate_ugc tool parameters.
 *
 * @module tools/generate-ugc/__tests__/schema.test
 */

import {
  OUTPUT_FORMATS,
  UGC_AUTHENTICITY_PROMPTS,
  UGC_MOODS,
  UGC_SCENARIOS,
  UGC_SETTINGS,
  generateUgcSchema,
} from '../schema'

describe('generateUgcSchema', () => {
  describe('description validation', () => {
    it('should accept valid description', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Person enjoying morning coffee at home',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBe('Person enjoying morning coffee at home')
      }
    })

    it('should reject empty description', () => {
      const result = generateUgcSchema.safeParse({
        description: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing description', () => {
      const result = generateUgcSchema.safeParse({})
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('description is required')
      }
    })

    it('should reject description exceeding 2000 characters', () => {
      const longDescription = 'a'.repeat(2001)
      const result = generateUgcSchema.safeParse({
        description: longDescription,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('2000 character limit')
      }
    })

    it('should accept description at exactly 2000 characters', () => {
      const maxDescription = 'a'.repeat(2000)
      const result = generateUgcSchema.safeParse({
        description: maxDescription,
      })
      expect(result.success).toBe(true)
    })
  })

  describe('scenario validation', () => {
    it.each(UGC_SCENARIOS)('should accept valid scenario: %s', (scenario) => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        scenario,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.scenario).toBe(scenario)
      }
    })

    it('should reject invalid scenario', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        scenario: 'invalid-scenario',
      })
      expect(result.success).toBe(false)
    })

    it('should accept missing scenario (optional)', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.scenario).toBeUndefined()
      }
    })
  })

  describe('setting validation', () => {
    it.each(UGC_SETTINGS)('should accept valid setting: %s', (setting) => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        setting,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.setting).toBe(setting)
      }
    })

    it('should reject invalid setting', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        setting: 'invalid-setting',
      })
      expect(result.success).toBe(false)
    })

    it('should accept missing setting (optional)', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.setting).toBeUndefined()
      }
    })
  })

  describe('mood validation', () => {
    it.each(UGC_MOODS)('should accept valid mood: %s', (mood) => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        mood,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mood).toBe(mood)
      }
    })

    it('should reject invalid mood', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        mood: 'invalid-mood',
      })
      expect(result.success).toBe(false)
    })

    it('should accept missing mood (optional)', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mood).toBeUndefined()
      }
    })
  })

  describe('productInScene validation', () => {
    it('should accept valid productInScene', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        productInScene: 'Wireless headphones',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.productInScene).toBe('Wireless headphones')
      }
    })

    it('should reject productInScene exceeding 500 characters', () => {
      const longProduct = 'a'.repeat(501)
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        productInScene: longProduct,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('500 character limit')
      }
    })

    it('should accept missing productInScene (optional)', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.productInScene).toBeUndefined()
      }
    })
  })

  describe('demographicHints validation', () => {
    it('should accept valid demographicHints', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        demographicHints: 'Young professional, diverse',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.demographicHints).toBe('Young professional, diverse')
      }
    })

    it('should reject demographicHints exceeding 300 characters', () => {
      const longHints = 'a'.repeat(301)
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        demographicHints: longHints,
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('300 character limit')
      }
    })

    it('should accept missing demographicHints (optional)', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.demographicHints).toBeUndefined()
      }
    })
  })

  describe('platform validation', () => {
    it('should accept valid platform', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        platform: 'instagram-post',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.platform).toBe('instagram-post')
      }
    })

    it('should reject invalid platform', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        platform: 'invalid-platform',
      })
      expect(result.success).toBe(false)
    })

    it('should accept missing platform (optional)', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.platform).toBeUndefined()
      }
    })
  })

  describe('outputFormat validation', () => {
    it.each(OUTPUT_FORMATS)('should accept valid outputFormat: %s', (format) => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        outputFormat: format,
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe(format)
      }
    })

    it('should default to png when outputFormat not provided', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFormat).toBe('png')
      }
    })

    it('should reject invalid outputFormat', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        outputFormat: 'gif',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('outputFilename validation', () => {
    it('should accept valid outputFilename', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
        outputFilename: 'my-ugc-image',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('my-ugc-image')
      }
    })

    it('should accept missing outputFilename (optional)', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Test content',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBeUndefined()
      }
    })
  })

  describe('full input validation', () => {
    it('should accept complete valid input with all parameters', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Person enjoying morning coffee',
        scenario: 'lifestyle',
        productInScene: 'Premium coffee mug',
        setting: 'home',
        mood: 'relaxed',
        demographicHints: 'Young professional',
        platform: 'instagram-post',
        outputFormat: 'jpeg',
        outputFilename: 'coffee-ugc',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({
          description: 'Person enjoying morning coffee',
          scenario: 'lifestyle',
          productInScene: 'Premium coffee mug',
          setting: 'home',
          mood: 'relaxed',
          demographicHints: 'Young professional',
          platform: 'instagram-post',
          outputFormat: 'jpeg',
          outputFilename: 'coffee-ugc',
        })
      }
    })

    it('should accept minimal valid input with only description', () => {
      const result = generateUgcSchema.safeParse({
        description: 'Person enjoying coffee',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({
          description: 'Person enjoying coffee',
          outputFormat: 'png',
        })
      }
    })
  })
})

describe('UGC Constants', () => {
  it('should have 7 scenarios', () => {
    expect(UGC_SCENARIOS).toHaveLength(7)
  })

  it('should have 10 settings', () => {
    expect(UGC_SETTINGS).toHaveLength(10)
  })

  it('should have 7 moods', () => {
    expect(UGC_MOODS).toHaveLength(7)
  })

  it('should have 10 authenticity prompts', () => {
    expect(UGC_AUTHENTICITY_PROMPTS).toHaveLength(10)
  })

  it('should have 3 output formats', () => {
    expect(OUTPUT_FORMATS).toHaveLength(3)
  })
})
