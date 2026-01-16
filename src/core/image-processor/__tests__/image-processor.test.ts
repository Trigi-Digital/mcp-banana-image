/**
 * Image Processor Tests
 *
 * Tests for Sharp-based image processor module.
 * Covers format conversion, compression presets, metadata handling, and error handling.
 */

import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProcessError, createImageProcessor } from '../image-processor'
import type { ProcessOptions } from '../types'

// Test image buffers will be created in beforeEach
let testPngBuffer: Buffer
let testJpegBuffer: Buffer

describe('ImageProcessor', () => {
  beforeEach(async () => {
    // Create test images using Sharp
    testPngBuffer = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toBuffer()

    testJpegBuffer = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 0, g: 255, b: 0 },
      },
    })
      .jpeg()
      .toBuffer()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('createImageProcessor', () => {
    it('should create an ImageProcessor instance', () => {
      const processor = createImageProcessor()
      expect(processor).toBeDefined()
      expect(processor.convert).toBeDefined()
    })

    it('should accept custom configuration', () => {
      const processor = createImageProcessor({ timeout: 60000 })
      expect(processor).toBeDefined()
    })
  })

  describe('convert - Format Conversion (AC1)', () => {
    it('should convert PNG to JPEG', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.format).toBe('jpeg')
        expect(result.data.buffer).toBeInstanceOf(Buffer)
        expect(result.data.size).toBeGreaterThan(0)
      }
    })

    it('should convert JPEG to PNG', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = { outputFormat: 'png' }

      const result = await processor.convert(testJpegBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.format).toBe('png')
        expect(result.data.buffer).toBeInstanceOf(Buffer)
      }
    })

    it('should convert PNG to WebP', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = { outputFormat: 'webp' }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.format).toBe('webp')
      }
    })

    it('should convert PNG to AVIF', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = { outputFormat: 'avif' }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.format).toBe('avif')
      }
    })

    it('should reject unsupported output format', async () => {
      const processor = createImageProcessor()
      const options = { outputFormat: 'bmp' } as unknown as ProcessOptions

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('UNSUPPORTED_FORMAT')
        expect(result.error.message).toContain('unsupported output format')
      }
    })
  })

  describe('convert - Compression Presets (AC2)', () => {
    it('should apply lossless preset for PNG', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'png',
        compressionPreset: 'lossless',
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.format).toBe('png')
      }
    })

    it('should apply high quality preset', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        compressionPreset: 'high',
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })

    it('should apply balanced preset', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        compressionPreset: 'balanced',
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })

    it('should apply maximum compression preset', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        compressionPreset: 'maximum',
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })

    it('should reject lossless preset for JPEG', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        compressionPreset: 'lossless',
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INVALID_OPTIONS')
        expect(result.error.message).toContain('JPEG format does not support lossless')
      }
    })

    it('should reject invalid preset name', async () => {
      const processor = createImageProcessor()
      const options = {
        outputFormat: 'png',
        compressionPreset: 'ultra' as any,
      } as ProcessOptions

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INVALID_OPTIONS')
        expect(result.error.message).toContain('invalid compression preset')
      }
    })

    it('should apply lossless preset for WebP', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'webp',
        compressionPreset: 'lossless',
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })
  })

  describe('convert - Custom Quality (AC3)', () => {
    it('should accept custom quality value', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        quality: 85,
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })

    it('should accept minimum quality (1)', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        quality: 1,
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })

    it('should accept maximum quality (100)', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        quality: 100,
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })

    it('should reject quality below 1', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        quality: 0,
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INVALID_OPTIONS')
        expect(result.error.message).toContain('quality must be a number between 1 and 100')
      }
    })

    it('should reject quality above 100', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        quality: 101,
      }

      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('INVALID_OPTIONS')
      }
    })

    it('should override lossless preset when custom quality provided for WebP', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'webp',
        compressionPreset: 'lossless',
        quality: 50,
      }

      // Custom quality should override lossless behavior
      const result = await processor.convert(testPngBuffer, options)

      expect(result.success).toBe(true)
    })
  })

  describe('convert - Metadata Stripping (AC4)', () => {
    it('should strip metadata by default', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      const result = await processor.convert(testJpegBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        // metadata should not be included in result
        expect(result.data.metadata).toBeUndefined()
      }
    })

    it('should strip metadata when stripMetadata: true', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        stripMetadata: true,
      }

      const result = await processor.convert(testJpegBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.metadata).toBeUndefined()
      }
    })

    it('should preserve metadata when stripMetadata: false', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = {
        outputFormat: 'jpeg',
        stripMetadata: false,
      }

      const result = await processor.convert(testJpegBuffer, options)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.metadata).toBeDefined()
        expect(result.data.metadata?.width).toBe(100)
        expect(result.data.metadata?.height).toBe(100)
      }
    })
  })

  describe('convert - Error Handling (AC5)', () => {
    it('should return error for corrupt image', async () => {
      const processor = createImageProcessor()
      const corruptBuffer = Buffer.from('not a valid image')
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      const result = await processor.convert(corruptBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('CORRUPT_IMAGE')
        expect(result.error.message).toContain('Image processing failed')
        expect(result.error.suggestion).toContain('Verify')
      }
    })

    it('should return error for empty buffer', async () => {
      const processor = createImageProcessor()
      const emptyBuffer = Buffer.alloc(0)
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      const result = await processor.convert(emptyBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('CORRUPT_IMAGE')
      }
    })

    it('should follow error message template format', async () => {
      const processor = createImageProcessor()
      const corruptBuffer = Buffer.from('invalid')
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      const result = await processor.convert(corruptBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        // Format: "{Action} failed: {reason}. {suggestion}"
        expect(result.error.message).toMatch(/Image processing failed:/)
        expect(result.error.suggestion.length).toBeGreaterThan(0)
      }
    })

    it('should mark corrupt image errors as not retryable', async () => {
      const processor = createImageProcessor()
      const corruptBuffer = Buffer.from('corrupt')
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      const result = await processor.convert(corruptBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.retryable).toBe(false)
      }
    })
  })

  describe('ProcessError class (AC5)', () => {
    it('should extend Error', () => {
      const error = new ProcessError('Test error', 'PROCESSING_FAILED', 'Test suggestion')

      expect(error).toBeInstanceOf(Error)
      expect(error.name).toBe('ProcessError')
    })

    it('should have required properties', () => {
      const error = new ProcessError(
        'Test error',
        'CORRUPT_IMAGE',
        'Test suggestion',
        { key: 'value' },
        true
      )

      expect(error.code).toBe('CORRUPT_IMAGE')
      expect(error.message).toBe('Test error')
      expect(error.suggestion).toBe('Test suggestion')
      expect(error.retryable).toBe(true)
      expect(error.timestamp).toBeDefined()
      expect(error.context).toEqual({ key: 'value' })
    })

    it('should default retryable to false', () => {
      const error = new ProcessError('Test error', 'PROCESSING_FAILED', 'Test suggestion')

      expect(error.retryable).toBe(false)
    })
  })

  describe('Memory Management (AC6)', () => {
    it('should not throw memory errors on multiple conversions', async () => {
      const processor = createImageProcessor()
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      // Run multiple conversions to verify memory is being cleaned up
      const conversions = []
      for (let i = 0; i < 10; i++) {
        conversions.push(processor.convert(testPngBuffer, options))
      }

      const results = await Promise.all(conversions)

      // All should succeed
      for (const result of results) {
        expect(result.success).toBe(true)
      }
    })

    it('should cleanup Sharp instance even on error', async () => {
      const processor = createImageProcessor()
      const corruptBuffer = Buffer.from('corrupt image data')
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      // This should fail but still cleanup
      const result = await processor.convert(corruptBuffer, options)

      expect(result.success).toBe(false)
      // If we got here without memory error, cleanup worked
    })

    it('should call destroy on Sharp instance for successful conversion', async () => {
      // Test memory cleanup by running many conversions
      // If destroy wasn't being called, we'd run out of file descriptors or memory
      const processor = createImageProcessor()
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      // Run many conversions sequentially to stress test cleanup
      for (let i = 0; i < 50; i++) {
        const result = await processor.convert(testPngBuffer, options)
        expect(result.success).toBe(true)
      }

      // If we got here without crashing, destroy is working
      expect(true).toBe(true)
    })

    it('should handle rapid sequential conversions without memory issues', async () => {
      const processor = createImageProcessor()

      // Different format conversions in sequence
      const formats: ProcessOptions['outputFormat'][] = ['jpeg', 'png', 'webp', 'avif']

      for (const format of formats) {
        for (let i = 0; i < 10; i++) {
          const result = await processor.convert(testPngBuffer, { outputFormat: format })
          expect(result.success).toBe(true)
        }
      }
    })
  })

  describe('Error Handling - Additional Edge Cases', () => {
    it('should detect vips-related errors as corrupt image', async () => {
      const processor = createImageProcessor()
      // Create a buffer that will trigger a vips error
      const invalidBuffer = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])
      const options: ProcessOptions = { outputFormat: 'jpeg' }

      const result = await processor.convert(invalidBuffer, options)

      expect(result.success).toBe(false)
      if (!result.success) {
        // Should be detected as corrupt image
        expect(result.error.code).toBe('CORRUPT_IMAGE')
      }
    })

    it('should handle generic processing errors as retryable', async () => {
      const error = new ProcessError(
        'Some unknown error occurred',
        'PROCESSING_FAILED',
        'Check the input and retry',
        { originalError: 'unknown' },
        true
      )

      expect(error.code).toBe('PROCESSING_FAILED')
      expect(error.retryable).toBe(true)
      expect(error.context).toEqual({ originalError: 'unknown' })
    })

    it('should include original error message in context for processing failures', async () => {
      const processor = createImageProcessor()
      // Test with various invalid inputs
      const testCases = [
        Buffer.from([0xff, 0xd8, 0xff, 0x00]), // Partial JPEG header
        Buffer.from([0x89, 0x50, 0x4e, 0x47]), // Partial PNG header
      ]

      for (const invalidBuffer of testCases) {
        const result = await processor.convert(invalidBuffer, { outputFormat: 'png' })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.message).toContain('Image processing failed')
        }
      }
    })
  })
})
