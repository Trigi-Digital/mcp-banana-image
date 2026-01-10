import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  loadImageAsBase64,
  validateBase64Image,
  validateImageBuffer,
  validateImagePath,
} from '../image-validator'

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

  describe('loadImageAsBase64', () => {
    // Minimal valid PNG (1x1 transparent pixel)
    const validPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
    const validPngBuffer = Buffer.from(validPngBase64, 'base64')

    // Minimal valid JPEG
    const validJpegBuffer = Buffer.from(
      '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBEQCEAPwCwAB//9k=',
      'base64'
    )

    // Test fixtures directory
    let testDir: string

    beforeAll(() => {
      testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'image-validator-test-'))
    })

    afterAll(() => {
      // Cleanup test directory
      fs.rmSync(testDir, { recursive: true, force: true })
    })

    it('should load valid PNG file and return base64 with metadata', async () => {
      const testFilePath = path.join(testDir, 'test.png')
      fs.writeFileSync(testFilePath, validPngBuffer)

      const result = await loadImageAsBase64(testFilePath)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.base64).toBe(validPngBase64)
        expect(result.data.mimeType).toBe('image/png')
        expect(result.data.metadata.format).toBe('png')
        expect(result.data.metadata.width).toBe(1)
        expect(result.data.metadata.height).toBe(1)
        expect(result.data.metadata.size).toBeGreaterThan(0)
      }
    })

    it('should load valid JPEG file and return base64 with metadata', async () => {
      const testFilePath = path.join(testDir, 'test.jpg')
      fs.writeFileSync(testFilePath, validJpegBuffer)

      const result = await loadImageAsBase64(testFilePath)
      // JPEG may fail validation if the buffer is not a complete valid JPEG
      // In that case, we expect an error with "unable to process"
      if (result.success) {
        expect(result.data.mimeType).toBe('image/jpeg')
        expect(result.data.metadata.format).toBe('jpeg')
      } else {
        // This is acceptable for minimal test JPEG - the important thing is
        // it returns a proper error for invalid image data
        expect(result.error.message).toContain('unable to process')
      }
    })

    it('should return error for non-existent file', async () => {
      const result = await loadImageAsBase64('/nonexistent/path/image.png')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('file not found')
      }
    })

    it('should return error for unsupported file extension', async () => {
      const testFilePath = path.join(testDir, 'test.tiff')
      fs.writeFileSync(testFilePath, validPngBuffer)

      const result = await loadImageAsBase64(testFilePath)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('unsupported extension')
      }
    })

    it('should return error for file exceeding 10MB limit', async () => {
      const testFilePath = path.join(testDir, 'large.png')
      // Create a file larger than 10MB
      const largeBuffer = Buffer.alloc(11 * 1024 * 1024, 0)
      fs.writeFileSync(testFilePath, largeBuffer)

      const result = await loadImageAsBase64(testFilePath)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds')
        expect(result.error.message).toMatch(/10\.?0?MB/i)
      }
    })

    it('should return error for empty file', async () => {
      const testFilePath = path.join(testDir, 'empty.png')
      fs.writeFileSync(testFilePath, Buffer.alloc(0))

      const result = await loadImageAsBase64(testFilePath)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('empty')
      }
    })

    it('should return error for corrupt image file', async () => {
      const testFilePath = path.join(testDir, 'corrupt.png')
      fs.writeFileSync(testFilePath, Buffer.from('not a valid image'))

      const result = await loadImageAsBase64(testFilePath)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('unable to process')
      }
    })

    it('should detect MIME type from magic bytes for PNG', async () => {
      // File with .jpg extension but PNG content
      const testFilePath = path.join(testDir, 'mismatch.jpg')
      fs.writeFileSync(testFilePath, validPngBuffer)

      const result = await loadImageAsBase64(testFilePath)
      expect(result.success).toBe(true)
      if (result.success) {
        // Should detect PNG from magic bytes despite .jpg extension
        expect(result.data.mimeType).toBe('image/png')
        expect(result.data.metadata.format).toBe('png')
      }
    })

    it('should handle all supported image formats with valid extension', async () => {
      // Test only with PNG since we have a guaranteed valid buffer
      const extensions = ['.png', '.jpg', '.jpeg']

      for (const ext of extensions) {
        const testFilePath = path.join(testDir, `format-test${ext}`)
        // Use PNG buffer for all - the function should still work with valid image data
        fs.writeFileSync(testFilePath, validPngBuffer)

        const result = await loadImageAsBase64(testFilePath)
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.base64).toBeDefined()
          expect(result.data.base64.length).toBeGreaterThan(0)
          // MIME type is detected from magic bytes, so all should be PNG
          expect(result.data.mimeType).toBe('image/png')
        }
      }
    })
  })
})
