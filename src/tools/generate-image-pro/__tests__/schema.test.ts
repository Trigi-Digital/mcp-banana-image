/**
 * Tests for Generate Image Pro Schema
 */

import {
  ASPECT_RATIOS,
  type GenerateImageProInput,
  OUTPUT_FORMATS,
  generateImageProSchema,
} from '../schema'

describe('generate-image-pro schema', () => {
  describe('full parameter support', () => {
    it('should accept all parameters', () => {
      const result = generateImageProSchema.safeParse({
        prompt: 'A professional photo of a product',
        fileName: 'product-hero',
        inputImagePath: '/path/to/reference.png',
        inputImage: 'base64data',
        inputImageMimeType: 'image/png',
        blendImages: true,
        maintainCharacterConsistency: true,
        useWorldKnowledge: true,
        useGoogleSearch: false,
        aspectRatio: '16:9',
        imageSize: '4K',
        purpose: 'marketing',
        outputFormat: 'webp',
        compressionPreset: 'high',
        quality: 90,
        stripMetadata: false,
      })
      expect(result.success).toBe(true)
    })

    it('should require only prompt', () => {
      const result = generateImageProSchema.safeParse({
        prompt: 'Simple prompt',
      })
      expect(result.success).toBe(true)
    })

    it('should apply default values', () => {
      const result = generateImageProSchema.parse({
        prompt: 'Test prompt',
      })
      expect(result.outputFormat).toBe('png')
      expect(result.aspectRatio).toBe('1:1')
      expect(result.stripMetadata).toBe(true)
    })
  })

  describe('constants export', () => {
    it('should export ASPECT_RATIOS', () => {
      expect(ASPECT_RATIOS).toBeDefined()
      expect(ASPECT_RATIOS).toContain('1:1')
      expect(ASPECT_RATIOS).toContain('16:9')
    })

    it('should export OUTPUT_FORMATS', () => {
      expect(OUTPUT_FORMATS).toBeDefined()
      expect(OUTPUT_FORMATS).toContain('png')
      expect(OUTPUT_FORMATS).toContain('webp')
    })
  })

  describe('type inference', () => {
    it('should infer correct type for parsed data', () => {
      const result = generateImageProSchema.parse({
        prompt: 'Test',
        aspectRatio: '4:3',
        outputFormat: 'jpeg',
      })

      const input: GenerateImageProInput = result
      expect(input.prompt).toBe('Test')
      expect(input.aspectRatio).toBe('4:3')
      expect(input.outputFormat).toBe('jpeg')
    })
  })
})
