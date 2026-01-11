/**
 * Schema Tests for Remove Background Tool
 *
 * Tests for Zod validation schema covering:
 * - Required fields validation (imagePath)
 * - Optional fields (outputFilename)
 * - Error messages format
 * - Performance guards constants
 *
 * @module tools/remove-background/__tests__/schema.test
 */

import { PERFORMANCE_GUARDS, removeBackgroundSchema } from '../schema'

describe('removeBackgroundSchema', () => {
  describe('imagePath field', () => {
    it('should accept valid imagePath', () => {
      const result = removeBackgroundSchema.safeParse({
        imagePath: '/path/to/image.png',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty imagePath', () => {
      const result = removeBackgroundSchema.safeParse({
        imagePath: '',
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('cannot be empty')
      }
    })

    it('should reject missing imagePath', () => {
      const result = removeBackgroundSchema.safeParse({})
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('imagePath is required')
      }
    })

    it('should accept various path formats', () => {
      const paths = [
        '/absolute/path/image.png',
        './relative/path.jpg',
        'simple.webp',
        'C:\\Windows\\path\\image.bmp',
        '../parent/image.gif',
      ]

      for (const imagePath of paths) {
        const result = removeBackgroundSchema.safeParse({ imagePath })
        expect(result.success).toBe(true)
      }
    })
  })

  describe('outputFilename field', () => {
    it('should be optional', () => {
      const result = removeBackgroundSchema.safeParse({
        imagePath: '/path/to/image.png',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBeUndefined()
      }
    })

    it('should accept custom filename', () => {
      const result = removeBackgroundSchema.safeParse({
        imagePath: '/path/to/image.png',
        outputFilename: 'my-custom-output',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('my-custom-output')
      }
    })

    it('should accept filename with extension', () => {
      const result = removeBackgroundSchema.safeParse({
        imagePath: '/path/to/image.png',
        outputFilename: 'output.png',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.outputFilename).toBe('output.png')
      }
    })
  })

  describe('MVP simplification', () => {
    it('should not accept outputFormat parameter (MVP)', () => {
      const result = removeBackgroundSchema.safeParse({
        imagePath: '/path/to/image.png',
        outputFormat: 'webp',
      })
      // Zod passthrough by default, so this should succeed but ignore extra field
      // OR we can check the parsed data doesn't include it
      expect(result.success).toBe(true)
      if (result.success) {
        // outputFormat should not be in the parsed data
        expect('outputFormat' in result.data).toBe(false)
      }
    })

    it('should not accept newBackground parameter (MVP)', () => {
      const result = removeBackgroundSchema.safeParse({
        imagePath: '/path/to/image.png',
        newBackground: '#FF0000',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        // newBackground should not be in the parsed data
        expect('newBackground' in result.data).toBe(false)
      }
    })
  })

  describe('error message format', () => {
    it('should have helpful error message for missing imagePath', () => {
      const result = removeBackgroundSchema.safeParse({})
      expect(result.success).toBe(false)
      if (!result.success) {
        const message = result.error.issues[0]?.message ?? ''
        // Error should follow format: "{Action} failed: {reason}. {suggestion}"
        expect(message).toContain('Background removal failed')
        expect(message).toContain('imagePath is required')
      }
    })

    it('should have helpful error message for empty imagePath', () => {
      const result = removeBackgroundSchema.safeParse({ imagePath: '' })
      expect(result.success).toBe(false)
      if (!result.success) {
        const message = result.error.issues[0]?.message ?? ''
        expect(message).toContain('Background removal failed')
        expect(message).toContain('cannot be empty')
      }
    })
  })
})

describe('PERFORMANCE_GUARDS', () => {
  it('should export maxInputSize as 10MB', () => {
    expect(PERFORMANCE_GUARDS.maxInputSize).toBe(10 * 1024 * 1024)
  })

  it('should export apiTimeout as 30 seconds', () => {
    expect(PERFORMANCE_GUARDS.apiTimeout).toBe(30000)
  })

  it('should export maxDimensions as 4096', () => {
    expect(PERFORMANCE_GUARDS.maxDimensions).toBe(4096)
  })

  it('should export supportedFormats array', () => {
    expect(PERFORMANCE_GUARDS.supportedFormats).toEqual([
      'jpeg',
      'jpg',
      'png',
      'webp',
      'gif',
      'bmp',
    ])
  })

  it('should have 6 supported formats', () => {
    expect(PERFORMANCE_GUARDS.supportedFormats.length).toBe(6)
  })
})
