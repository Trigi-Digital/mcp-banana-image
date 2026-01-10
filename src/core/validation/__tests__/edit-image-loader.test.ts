import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createEditImageLoader,
  loadEditImage,
  loadEditImageFromBase64,
  loadEditImageFromPath,
} from '../edit-image-loader'

describe('edit-image-loader', () => {
  // Minimal valid PNG (1x1 transparent pixel)
  const validPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='
  const validPngBuffer = Buffer.from(validPngBase64, 'base64')

  // Test fixtures directory
  let testDir: string
  let validTestImagePath: string

  beforeAll(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-image-loader-test-'))
    validTestImagePath = path.join(testDir, 'test-image.png')
    fs.writeFileSync(validTestImagePath, validPngBuffer)
  })

  afterAll(() => {
    fs.rmSync(testDir, { recursive: true, force: true })
  })

  describe('loadEditImageFromPath', () => {
    describe('Security: Path Traversal Prevention (AC #3)', () => {
      it('should reject path with traversal sequences', async () => {
        const result = await loadEditImageFromPath('../etc/passwd')

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.code).toBe('SECURITY_ERROR')
          expect(result.error.message).toContain('Edit image loading failed')
          expect(result.error.message).toContain('traversal')
        }
      })

      it('should reject path with multiple traversal sequences', async () => {
        const result = await loadEditImageFromPath('../../../../../../etc/passwd')

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.code).toBe('SECURITY_ERROR')
        }
      })

      it('should reject hidden traversal in path', async () => {
        const result = await loadEditImageFromPath('/safe/path/../../../etc/passwd')

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.code).toBe('SECURITY_ERROR')
        }
      })
    })

    describe('Security: SSRF Prevention (AC #4)', () => {
      it('should reject HTTP URLs', async () => {
        const result = await loadEditImageFromPath('http://malicious.com/image.png')

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.code).toBe('SECURITY_ERROR')
          expect(result.error.message).toContain('Edit image loading failed')
          expect(result.error.message).toContain('URLs not allowed')
        }
      })

      it('should reject HTTPS URLs', async () => {
        const result = await loadEditImageFromPath('https://evil.org/payload.jpg')

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.code).toBe('SECURITY_ERROR')
          expect(result.error.message).toContain('URLs not allowed')
        }
      })

      it('should reject data URLs', async () => {
        const result = await loadEditImageFromPath('data:image/png;base64,abc123')

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.code).toBe('SECURITY_ERROR')
          expect(result.error.message).toContain('data: URLs not allowed')
        }
      })

      it('should reject file:// URLs', async () => {
        const result = await loadEditImageFromPath('file:///etc/passwd')

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.code).toBe('SECURITY_ERROR')
          expect(result.error.message).toContain('file:// URLs not allowed')
        }
      })
    })

    describe('Input Image Validation (AC #1, #5)', () => {
      it('should load valid image file successfully', async () => {
        const result = await loadEditImageFromPath(validTestImagePath, {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data.base64).toBe(validPngBase64)
          expect(result.data.mimeType).toBe('image/png')
          expect(result.data.width).toBe(1)
          expect(result.data.height).toBe(1)
          expect(result.data.size).toBeGreaterThan(0)
        }
      })

      it('should reject non-existent file', async () => {
        const result = await loadEditImageFromPath(path.join(testDir, 'nonexistent.png'), {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.message).toContain('Edit image loading failed')
          expect(result.error.message).toContain('file not found')
        }
      })

      it('should reject unsupported file extension', async () => {
        const unsupportedPath = path.join(testDir, 'file.tiff')
        fs.writeFileSync(unsupportedPath, validPngBuffer)

        const result = await loadEditImageFromPath(unsupportedPath, {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.message).toContain('unsupported extension')
        }
      })

      it('should reject file exceeding 10MB', async () => {
        const largePath = path.join(testDir, 'large.png')
        fs.writeFileSync(largePath, Buffer.alloc(11 * 1024 * 1024, 0))

        const result = await loadEditImageFromPath(largePath, {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.message).toContain('exceeds')
        }
      })

      it('should reject empty file', async () => {
        const emptyPath = path.join(testDir, 'empty.png')
        fs.writeFileSync(emptyPath, Buffer.alloc(0))

        const result = await loadEditImageFromPath(emptyPath, {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.message).toContain('empty')
        }
      })

      it('should reject corrupt image file', async () => {
        const corruptPath = path.join(testDir, 'corrupt.png')
        fs.writeFileSync(corruptPath, Buffer.from('not a valid image'))

        const result = await loadEditImageFromPath(corruptPath, {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.message).toContain('unable to process')
        }
      })
    })

    describe('Base64 Encoding (AC #6)', () => {
      it('should return correct base64 encoding', async () => {
        const result = await loadEditImageFromPath(validTestImagePath, {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(true)
        if (result.success) {
          // Verify base64 can be decoded back to original buffer
          const decodedBuffer = Buffer.from(result.data.base64, 'base64')
          expect(decodedBuffer.equals(validPngBuffer)).toBe(true)
        }
      })

      it('should detect MIME type from file content', async () => {
        // Create file with .jpg extension but PNG content
        const mismatchPath = path.join(testDir, 'mismatch.jpg')
        fs.writeFileSync(mismatchPath, validPngBuffer)

        const result = await loadEditImageFromPath(mismatchPath, {
          allowedBasePaths: [testDir],
        })

        expect(result.success).toBe(true)
        if (result.success) {
          // Should detect PNG from magic bytes despite .jpg extension
          expect(result.data.mimeType).toBe('image/png')
        }
      })
    })
  })

  describe('loadEditImageFromBase64', () => {
    it('should validate and process valid base64 image', async () => {
      const result = await loadEditImageFromBase64(validPngBase64)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.base64).toBe(validPngBase64)
        expect(result.data.mimeType).toBe('image/png')
        expect(result.data.width).toBe(1)
        expect(result.data.height).toBe(1)
      }
    })

    it('should accept data URI format', async () => {
      const dataUri = `data:image/png;base64,${validPngBase64}`
      const result = await loadEditImageFromBase64(dataUri)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mimeType).toBe('image/png')
      }
    })

    it('should reject invalid base64', async () => {
      const result = await loadEditImageFromBase64('not-valid-base64!')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Edit image validation failed')
      }
    })

    it('should reject base64 exceeding 10MB', async () => {
      const largeBase64 = Buffer.alloc(11 * 1024 * 1024, 'a').toString('base64')
      const result = await loadEditImageFromBase64(largeBase64)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds')
      }
    })

    it('should use provided MIME type override', async () => {
      const result = await loadEditImageFromBase64(validPngBase64, 'image/png')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mimeType).toBe('image/png')
      }
    })
  })

  describe('loadEditImage', () => {
    it('should require at least one input', async () => {
      const result = await loadEditImage()

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image provided')
        expect(result.error.message).toContain('inputImagePath')
        expect(result.error.message).toContain('inputImage')
      }
    })

    it('should prefer file path when both are provided', async () => {
      const result = await loadEditImage(validTestImagePath, validPngBase64, undefined, {
        allowedBasePaths: [testDir],
      })

      expect(result.success).toBe(true)
    })

    it('should load from base64 when only base64 provided', async () => {
      const result = await loadEditImage(undefined, validPngBase64)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.mimeType).toBe('image/png')
      }
    })

    it('should load from path when only path provided', async () => {
      const result = await loadEditImage(validTestImagePath, undefined, undefined, {
        allowedBasePaths: [testDir],
      })

      expect(result.success).toBe(true)
    })
  })

  describe('createEditImageLoader factory', () => {
    it('should create loader with configuration', async () => {
      const loader = createEditImageLoader({
        allowedBasePaths: [testDir],
      })

      const result = await loader.loadFromPath(validTestImagePath)
      expect(result.success).toBe(true)
    })

    it('should provide loadFromBase64 method', async () => {
      const loader = createEditImageLoader()
      const result = await loader.loadFromBase64(validPngBase64)

      expect(result.success).toBe(true)
    })

    it('should provide unified load method', async () => {
      const loader = createEditImageLoader({
        allowedBasePaths: [testDir],
      })
      const result = await loader.load(validTestImagePath)

      expect(result.success).toBe(true)
    })
  })

  describe('Error Message Context (AC: Edit-specific messages)', () => {
    it('should include "Edit image" prefix in path errors', async () => {
      const result = await loadEditImageFromPath('../traversal/attack')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Edit image loading failed')
      }
    })

    it('should include "Edit image" prefix in base64 errors', async () => {
      const result = await loadEditImageFromBase64('invalid!')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Edit image validation failed')
      }
    })

    it('should include "Edit image" prefix in unified load errors', async () => {
      const result = await loadEditImage()

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('Edit image loading failed')
      }
    })
  })
})
