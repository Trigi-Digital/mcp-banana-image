/**
 * Tests for provider contract type guards
 */

import { Ok } from 'src/shared/result-types'
import {
  type GenerationParams,
  type GenerationResult,
  type ImageProvider,
  isGenerationParams,
  isGenerationResult,
  isImageProvider,
} from '../provider.contract'

describe('provider.contract', () => {
  describe('isImageProvider', () => {
    it('should return true for valid ImageProvider object', () => {
      const provider: ImageProvider = {
        generateImage: vi
          .fn()
          .mockResolvedValue(
            Ok({ imageData: Buffer.from(''), mimeType: 'image/png', metadata: {} })
          ),
      }
      expect(isImageProvider(provider)).toBe(true)
    })

    it('should return false for null', () => {
      expect(isImageProvider(null)).toBe(false)
    })

    it('should return false for undefined', () => {
      expect(isImageProvider(undefined)).toBe(false)
    })

    it('should return false for primitive types', () => {
      expect(isImageProvider('string')).toBe(false)
      expect(isImageProvider(123)).toBe(false)
      expect(isImageProvider(true)).toBe(false)
    })

    it('should return false for object without generateImage method', () => {
      expect(isImageProvider({})).toBe(false)
      expect(isImageProvider({ otherMethod: () => {} })).toBe(false)
    })

    it('should return false for object with non-function generateImage', () => {
      expect(isImageProvider({ generateImage: 'not a function' })).toBe(false)
      expect(isImageProvider({ generateImage: null })).toBe(false)
    })
  })

  describe('isGenerationParams', () => {
    it('should return true for valid GenerationParams with only prompt', () => {
      const params: GenerationParams = { prompt: 'Generate an image' }
      expect(isGenerationParams(params)).toBe(true)
    })

    it('should return true for valid GenerationParams with all optional fields', () => {
      const params: GenerationParams = {
        prompt: 'Generate an image',
        inputImage: 'base64data',
        aspectRatio: '16:9',
        imageSize: '1024x1024',
        useGoogleSearch: true,
      }
      expect(isGenerationParams(params)).toBe(true)
    })

    it('should return false for null', () => {
      expect(isGenerationParams(null)).toBe(false)
    })

    it('should return false for undefined', () => {
      expect(isGenerationParams(undefined)).toBe(false)
    })

    it('should return false for empty object', () => {
      expect(isGenerationParams({})).toBe(false)
    })

    it('should return false for object with empty prompt', () => {
      expect(isGenerationParams({ prompt: '' })).toBe(false)
    })

    it('should return false for object with non-string prompt', () => {
      expect(isGenerationParams({ prompt: 123 })).toBe(false)
      expect(isGenerationParams({ prompt: null })).toBe(false)
      expect(isGenerationParams({ prompt: undefined })).toBe(false)
    })
  })

  describe('isGenerationResult', () => {
    it('should return true for valid GenerationResult', () => {
      const result: GenerationResult = {
        imageData: Buffer.from('test image data'),
        mimeType: 'image/png',
        metadata: {
          model: 'gemini-pro',
          prompt: 'test prompt',
          timestamp: new Date(),
          inputImageProvided: false,
        },
      }
      expect(isGenerationResult(result)).toBe(true)
    })

    it('should return false for null', () => {
      expect(isGenerationResult(null)).toBe(false)
    })

    it('should return false for undefined', () => {
      expect(isGenerationResult(undefined)).toBe(false)
    })

    it('should return false for object without imageData', () => {
      expect(
        isGenerationResult({
          mimeType: 'image/png',
          metadata: {},
        })
      ).toBe(false)
    })

    it('should return false for object with non-Buffer imageData', () => {
      expect(
        isGenerationResult({
          imageData: 'not a buffer',
          mimeType: 'image/png',
          metadata: {},
        })
      ).toBe(false)
    })

    it('should return false for object without mimeType', () => {
      expect(
        isGenerationResult({
          imageData: Buffer.from('test'),
          metadata: {},
        })
      ).toBe(false)
    })

    it('should return false for object with non-string mimeType', () => {
      expect(
        isGenerationResult({
          imageData: Buffer.from('test'),
          mimeType: 123,
          metadata: {},
        })
      ).toBe(false)
    })

    it('should return false for object without metadata', () => {
      expect(
        isGenerationResult({
          imageData: Buffer.from('test'),
          mimeType: 'image/png',
        })
      ).toBe(false)
    })

    it('should return false for object with null metadata', () => {
      expect(
        isGenerationResult({
          imageData: Buffer.from('test'),
          mimeType: 'image/png',
          metadata: null,
        })
      ).toBe(false)
    })

    it('should return false for object with non-object metadata', () => {
      expect(
        isGenerationResult({
          imageData: Buffer.from('test'),
          mimeType: 'image/png',
          metadata: 'not an object',
        })
      ).toBe(false)
    })
  })
})
