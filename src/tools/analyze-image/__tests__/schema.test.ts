/**
 * Schema Tests for Analyze Image Tool
 *
 * Tests Zod schema validation for analyze_image parameters.
 */

import { PERFORMANCE_GUARDS, analyzeImageSchema } from '../schema'

describe('analyzeImageSchema', () => {
  describe('required parameters', () => {
    it('should accept valid imagePath', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.imagePath).toBe('/path/to/image.jpg')
      }
    })

    it('should reject missing imagePath', () => {
      const result = analyzeImageSchema.safeParse({})

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('imagePath is required')
      }
    })

    it('should reject empty imagePath', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('imagePath cannot be empty')
      }
    })
  })

  describe('analysisType validation', () => {
    it('should default to description', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.analysisType).toBe('description')
      }
    })

    it.each(['description', 'alt-text', 'tags', 'detailed'] as const)(
      'should accept valid analysisType: %s',
      (type) => {
        const result = analyzeImageSchema.safeParse({
          imagePath: '/path/to/image.jpg',
          analysisType: type,
        })

        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.analysisType).toBe(type)
        }
      }
    )

    it('should reject invalid analysisType', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        analysisType: 'invalid',
      })

      expect(result.success).toBe(false)
    })
  })

  describe('analysisTypes array validation (SCAMPER: Combine)', () => {
    it('should accept valid analysisTypes array', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        analysisTypes: ['alt-text', 'tags'],
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.analysisTypes).toEqual(['alt-text', 'tags'])
      }
    })

    it('should reject invalid values in analysisTypes array', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        analysisTypes: ['alt-text', 'invalid'],
      })

      expect(result.success).toBe(false)
    })
  })

  describe('optional parameters', () => {
    it('should accept extractText boolean', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        extractText: true,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.extractText).toBe(true)
      }
    })

    it('should default extractText to false', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.extractText).toBe(false)
      }
    })

    it('should accept focusOn string up to 100 chars', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        focusOn: 'colors and composition',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.focusOn).toBe('colors and composition')
      }
    })

    it('should reject focusOn longer than 100 chars', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        focusOn: 'a'.repeat(101),
      })

      expect(result.success).toBe(false)
    })

    it('should accept context string up to 500 chars', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        context: 'This is a product image for an e-commerce site',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.context).toBe('This is a product image for an e-commerce site')
      }
    })

    it('should reject context longer than 500 chars', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        context: 'a'.repeat(501),
      })

      expect(result.success).toBe(false)
    })

    it('should accept includeModeration boolean', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        includeModeration: true,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.includeModeration).toBe(true)
      }
    })

    it('should accept skipCache boolean', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        skipCache: true,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.skipCache).toBe(true)
      }
    })
  })

  describe('model validation', () => {
    it('should default to gemini-3-flash-preview', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.model).toBe('gemini-3-flash-preview')
      }
    })

    it.each(['gemini-3-flash-preview', 'gemini-3-pro-preview'] as const)(
      'should accept valid model: %s',
      (model) => {
        const result = analyzeImageSchema.safeParse({
          imagePath: '/path/to/image.jpg',
          model,
        })

        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.model).toBe(model)
        }
      }
    )

    it('should reject invalid model', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        model: 'gpt-4',
      })

      expect(result.success).toBe(false)
    })
  })

  describe('timeout validation', () => {
    it('should default to 30000', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.timeout).toBe(30000)
      }
    })

    it('should accept timeout within range (5000-120000)', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        timeout: 60000,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.timeout).toBe(60000)
      }
    })

    it('should reject timeout below 5000', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        timeout: 1000,
      })

      expect(result.success).toBe(false)
    })

    it('should reject timeout above 120000', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        timeout: 200000,
      })

      expect(result.success).toBe(false)
    })
  })

  describe('outputFilename validation', () => {
    it('should accept valid outputFilename', () => {
      const result = analyzeImageSchema.safeParse({
        imagePath: '/path/to/image.jpg',
        outputFilename: 'analysis-result.json',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('analysis-result.json')
      }
    })
  })
})

describe('PERFORMANCE_GUARDS', () => {
  it('should have correct max input size (10MB)', () => {
    expect(PERFORMANCE_GUARDS.maxInputSize).toBe(10 * 1024 * 1024)
  })

  it('should have correct API timeout (30s)', () => {
    expect(PERFORMANCE_GUARDS.apiTimeout).toBe(30000)
  })

  it('should have correct max alt-text length (125)', () => {
    expect(PERFORMANCE_GUARDS.maxAltTextLength).toBe(125)
  })

  it('should have correct max tag count (20)', () => {
    expect(PERFORMANCE_GUARDS.maxTagCount).toBe(20)
  })

  it('should include all supported formats', () => {
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('jpeg')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('jpg')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('png')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('webp')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('gif')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('heic')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('heif')
  })

  it('should have 1 hour cache TTL', () => {
    expect(PERFORMANCE_GUARDS.cacheTtlMs).toBe(60 * 60 * 1000)
  })
})
