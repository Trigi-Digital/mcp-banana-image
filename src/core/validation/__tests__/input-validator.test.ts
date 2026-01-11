import type { AspectRatio, GenerateImageParams } from 'src/shared/types/mcp'
import { describe, expect, it } from 'vitest'
import {
  validateBase64Image,
  validateCompressionPreset,
  validateGenerateImageParams,
  validateImagePath,
  validateOutputFormat,
  validatePrompt,
  validateQuality,
} from '../input-validator'

describe('input-validator', () => {
  describe('validatePrompt', () => {
    it('should return error for empty prompt', () => {
      const emptyPrompt = ''
      const result = validatePrompt(emptyPrompt)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(result.error.message).toContain('Prompt validation failed')
      }
    })

    it('should return error for prompt exceeding 4000 characters', () => {
      const longPrompt = 'a'.repeat(4001)
      const result = validatePrompt(longPrompt)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(result.error.message).toContain('Prompt validation failed')
      }
    })

    it('should return success for valid prompt', () => {
      const validPrompt = 'Generate a beautiful landscape'
      const result = validatePrompt(validPrompt)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBe(validPrompt)
      }
    })

    it('should return success for prompt at boundary (1 character)', () => {
      const boundaryPrompt = 'a'
      const result = validatePrompt(boundaryPrompt)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBe(boundaryPrompt)
      }
    })

    it('should return success for prompt at boundary (4000 characters)', () => {
      const boundaryPrompt = 'a'.repeat(4000)
      const result = validatePrompt(boundaryPrompt)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBe(boundaryPrompt)
      }
    })
  })

  describe('validateBase64Image', () => {
    it('should return success for BMP MIME type', () => {
      const base64Data =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
      const bmpMimeType = 'image/bmp'

      const result = validateBase64Image(base64Data, bmpMimeType)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeInstanceOf(Buffer)
      }
    })

    it('should return error for invalid base64 format', () => {
      const invalidBase64 = 'not-valid-base64-data!'
      const result = validateBase64Image(invalidBase64)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(result.error.message).toContain('Base64 validation failed')
      }
    })

    it('should return success for undefined image data', () => {
      const result = validateBase64Image(undefined)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeUndefined()
      }
    })

    it('should return error for image data exceeding 10MB', () => {
      const largeBinaryData = Buffer.alloc(11 * 1024 * 1024, 'a')
      const largeBase64 = largeBinaryData.toString('base64')

      const result = validateBase64Image(largeBase64)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(result.error.message).toContain('Image size exceeds')
        expect(result.error.message).toContain('10.0MB')
      }
    })

    it('should return error for unsupported MIME type', () => {
      const base64Data = 'dGVzdA=='
      const unsupportedMimeType = 'image/tiff'

      const result = validateBase64Image(base64Data, unsupportedMimeType)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(result.error.message).toContain('Unsupported MIME type')
      }
    })

    it('should handle data URI prefix', () => {
      const dataUri =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='

      const result = validateBase64Image(dataUri, 'image/png')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeInstanceOf(Buffer)
      }
    })
  })

  describe('validateImagePath', () => {
    it('should return success for undefined path', () => {
      const result = validateImagePath(undefined)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeUndefined()
      }
    })

    it('should return error for non-existent file', () => {
      const result = validateImagePath('/nonexistent/path/image.png')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(result.error.message).toContain('Input image file not found')
      }
    })
  })

  describe('validateOutputFormat', () => {
    it('should return success for valid formats', () => {
      const formats = ['png', 'jpeg', 'webp', 'avif'] as const
      for (const format of formats) {
        const result = validateOutputFormat(format)
        expect(result.success).toBe(true)
      }
    })

    it('should return success for undefined format', () => {
      const result = validateOutputFormat(undefined)
      expect(result.success).toBe(true)
    })

    it('should return error for invalid format', () => {
      const result = validateOutputFormat('bmp' as any)
      expect(result.success).toBe(false)
    })
  })

  describe('validateCompressionPreset', () => {
    it('should return success for valid presets', () => {
      const presets = ['lossless', 'high', 'balanced', 'maximum'] as const
      for (const preset of presets) {
        const result = validateCompressionPreset(preset)
        expect(result.success).toBe(true)
      }
    })

    it('should return success for undefined preset', () => {
      const result = validateCompressionPreset(undefined)
      expect(result.success).toBe(true)
    })

    it('should return error for invalid preset', () => {
      const result = validateCompressionPreset('ultra' as any)
      expect(result.success).toBe(false)
    })
  })

  describe('validateQuality', () => {
    it('should return success for valid quality values', () => {
      const result1 = validateQuality(1)
      expect(result1.success).toBe(true)

      const result50 = validateQuality(50)
      expect(result50.success).toBe(true)

      const result100 = validateQuality(100)
      expect(result100.success).toBe(true)
    })

    it('should return success for undefined quality', () => {
      const result = validateQuality(undefined)
      expect(result.success).toBe(true)
    })

    it('should return error for quality below minimum', () => {
      const result = validateQuality(0)
      expect(result.success).toBe(false)
    })

    it('should return error for quality above maximum', () => {
      const result = validateQuality(101)
      expect(result.success).toBe(false)
    })

    it('should return error for non-integer quality', () => {
      const result = validateQuality(50.5)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('must be an integer')
      }
    })
  })

  describe('validateGenerateImageParams', () => {
    it('should return error for invalid params', () => {
      const invalidParams: GenerateImageParams = {
        prompt: '',
      }

      const result = validateGenerateImageParams(invalidParams)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Prompt validation failed')
      }
    })

    it('should return success for valid params', () => {
      const validParams: GenerateImageParams = {
        prompt: 'Generate a beautiful landscape',
      }

      const result = validateGenerateImageParams(validParams)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(validParams)
      }
    })

    it('should return error for invalid new feature parameters', () => {
      const invalidParams: GenerateImageParams = {
        prompt: 'Generate a beautiful landscape',
        blendImages: 'true' as any,
      }

      const result = validateGenerateImageParams(invalidParams)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('blendImages must be a boolean value')
      }
    })

    it('should return success for valid new feature parameters', () => {
      const validParams: GenerateImageParams = {
        prompt: 'Generate a beautiful landscape',
        blendImages: true,
        maintainCharacterConsistency: false,
        useWorldKnowledge: true,
      }

      const result = validateGenerateImageParams(validParams)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(validParams)
      }
    })

    it('should return error for quality with lossless preset', () => {
      const params: GenerateImageParams = {
        prompt: 'test',
        quality: 80,
        compressionPreset: 'lossless',
      }

      const result = validateGenerateImageParams(params)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Cannot specify custom quality with lossless')
      }
    })

    it('should return error for JPEG with lossless preset', () => {
      const params: GenerateImageParams = {
        prompt: 'test',
        outputFormat: 'jpeg',
        compressionPreset: 'lossless',
      }

      const result = validateGenerateImageParams(params)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('JPEG format does not support lossless')
      }
    })
  })

  describe('validateGenerateImageParams with aspectRatio', () => {
    it('should accept all 10 supported aspect ratios', () => {
      const supportedRatios: AspectRatio[] = [
        '1:1',
        '2:3',
        '3:2',
        '3:4',
        '4:3',
        '4:5',
        '5:4',
        '9:16',
        '16:9',
        '21:9',
      ]

      for (const ratio of supportedRatios) {
        const result = validateGenerateImageParams({
          prompt: 'test',
          aspectRatio: ratio,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject invalid aspect ratio "4:1"', () => {
      const invalidParams: GenerateImageParams = {
        prompt: 'test',
        aspectRatio: '4:1' as AspectRatio,
      }

      const result = validateGenerateImageParams(invalidParams)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Invalid aspect ratio')
      }
    })

    it('should accept undefined aspectRatio (default)', () => {
      const validParams: GenerateImageParams = {
        prompt: 'test',
      }

      const result = validateGenerateImageParams(validParams)

      expect(result.success).toBe(true)
    })

    it('should include supported values list in validation error message', () => {
      const invalidParams: GenerateImageParams = {
        prompt: 'test',
        aspectRatio: 'invalid' as AspectRatio,
      }

      const result = validateGenerateImageParams(invalidParams)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('1:1')
        expect(result.error.message).toContain('21:9')
      }
    })
  })
})
