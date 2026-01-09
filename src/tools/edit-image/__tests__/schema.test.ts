/**
 * Tests for Edit Image Schema
 */

import { type EditImageInput, editImageSchema } from '../schema'

describe('edit-image schema', () => {
  describe('required parameters', () => {
    it('should accept valid input with required fields', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Remove the background',
      })
      expect(result.success).toBe(true)
    })

    it('should reject missing inputImagePath', () => {
      const result = editImageSchema.safeParse({
        editPrompt: 'Remove the background',
      })
      expect(result.success).toBe(false)
    })

    it('should reject missing editPrompt', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
      })
      expect(result.success).toBe(false)
    })

    it('should reject empty inputImagePath', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '',
        editPrompt: 'Edit this',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject empty editPrompt', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: '',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('editPrompt validation', () => {
    it('should accept prompt at boundary (4000 characters)', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'a'.repeat(4000),
      })
      expect(result.success).toBe(true)
    })

    it('should reject prompt exceeding 4000 characters', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'a'.repeat(4001),
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('exceeds 4000 character limit')
      }
    })
  })

  describe('optional parameters', () => {
    it('should accept all optional parameters', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Add a sunset background',
        inputImage: 'base64data',
        inputImageMimeType: 'image/png',
        aspectRatio: '16:9',
        preserveStyle: false,
        fileName: 'edited-image',
      })
      expect(result.success).toBe(true)
    })

    it('should apply default preserveStyle of true', () => {
      const result = editImageSchema.parse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Edit this',
      })
      expect(result.preserveStyle).toBe(true)
    })
  })

  describe('aspectRatio validation', () => {
    it('should accept valid aspect ratio', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Crop to square',
        aspectRatio: '1:1',
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid aspect ratio', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Crop',
        aspectRatio: '5:1',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('inputImageMimeType validation', () => {
    it('should accept valid MIME types', () => {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp']
      for (const mimeType of validTypes) {
        const result = editImageSchema.safeParse({
          inputImagePath: '/path/to/image.png',
          editPrompt: 'Edit',
          inputImageMimeType: mimeType,
        })
        expect(result.success).toBe(true)
      }
    })

    it('should reject invalid MIME type', () => {
      const result = editImageSchema.safeParse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Edit',
        inputImageMimeType: 'image/tiff',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('type inference', () => {
    it('should infer correct type for parsed data', () => {
      const result = editImageSchema.parse({
        inputImagePath: '/path/to/image.png',
        editPrompt: 'Edit this image',
      })

      const input: EditImageInput = result
      expect(input.inputImagePath).toBe('/path/to/image.png')
      expect(input.editPrompt).toBe('Edit this image')
      expect(input.preserveStyle).toBe(true)
    })
  })
})
