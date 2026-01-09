import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { validateBase64Image, validateImageBuffer, validateImagePath } from '../image-validator'

describe('image-validator', () => {
  describe('validateBase64Image', () => {
    const validBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='

    it('should return success for valid base64 image', () => {
      const result = validateBase64Image(validBase64)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.buffer).toBeInstanceOf(Buffer)
        expect(result.data.base64).toBe(validBase64)
      }
    })

    it('should return success with valid MIME type', () => {
      const result = validateBase64Image(validBase64, 'image/png')
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mimeType).toBe('image/png')
      }
    })

    it('should detect MIME type from data URI', () => {
      const dataUri = `data:image/png;base64,${validBase64}`
      const result = validateBase64Image(dataUri)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mimeType).toBe('image/png')
        expect(result.data.base64).toBe(validBase64)
      }
    })

    it('should return error for unsupported MIME type', () => {
      const result = validateBase64Image(validBase64, 'image/tiff')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(result.error.message).toContain('unsupported MIME type')
      }
    })

    it('should return error for invalid base64 format', () => {
      const result = validateBase64Image('not-valid-base64!')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('invalid base64 encoding')
      }
    })

    it('should return error for image exceeding 10MB', () => {
      const largeBinaryData = Buffer.alloc(11 * 1024 * 1024, 'a')
      const largeBase64 = largeBinaryData.toString('base64')

      const result = validateBase64Image(largeBase64)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds')
        expect(result.error.message).toContain('10.0MB')
      }
    })

    it('should accept all supported MIME types', () => {
      const supportedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp']
      for (const mimeType of supportedTypes) {
        const result = validateBase64Image(validBase64, mimeType)
        expect(result.success).toBe(true)
      }
    })
  })

  describe('validateImagePath', () => {
    it('should return error for non-existent file', () => {
      const result = validateImagePath('/nonexistent/path/image.png')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('file not found')
      }
    })

    it('should return error for unsupported extension', () => {
      // Use package.json which exists in any project
      const packageJsonPath = path.join(process.cwd(), 'package.json')
      const result = validateImagePath(packageJsonPath)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('unsupported extension')
      }
    })
  })

  describe('validateImageBuffer', () => {
    it('should return error for empty buffer', async () => {
      const result = await validateImageBuffer(Buffer.alloc(0))
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('empty buffer')
      }
    })

    it('should return error for buffer exceeding 10MB', async () => {
      const largeBinaryData = Buffer.alloc(11 * 1024 * 1024, 'a')
      const result = await validateImageBuffer(largeBinaryData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds')
      }
    })

    it('should return success for valid PNG buffer', async () => {
      // Minimal valid PNG (1x1 transparent pixel)
      const validPngBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
        'base64'
      )
      const result = await validateImageBuffer(validPngBuffer)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.width).toBe(1)
        expect(result.data.height).toBe(1)
        expect(result.data.format).toBe('png')
      }
    })

    it('should return error for invalid image data', async () => {
      const invalidData = Buffer.from('not an image')
      const result = await validateImageBuffer(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('unable to process image')
      }
    })
  })
})
