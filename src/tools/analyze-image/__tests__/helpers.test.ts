/**
 * Helper Tests for Analyze Image Tool
 *
 * Tests pure helper functions: truncateAltText, detectMimeType, validateFileSize, etc.
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { detectMimeType, truncateAltText, validateFileSize, validateMimeType } from '../handler'

// Create temp directory for test files
const tempDir = path.join(process.cwd(), '.test-temp')

beforeAll(async () => {
  await fs.mkdir(tempDir, { recursive: true })
})

afterAll(async () => {
  await fs.rm(tempDir, { recursive: true, force: true })
})

describe('truncateAltText', () => {
  it('should return text unchanged if under limit', () => {
    const text = 'A golden retriever sitting on grass'
    expect(truncateAltText(text, 125)).toBe(text)
  })

  it('should truncate text at word boundary when possible', () => {
    const text =
      'A beautiful golden retriever is sitting on the lush green grass in a sunny backyard during a warm summer afternoon with flowers blooming'
    const result = truncateAltText(text, 125)

    expect(result.length).toBeLessThanOrEqual(125)
    expect(result.endsWith('…')).toBe(true)
  })

  it('should handle Unicode characters correctly (Pre-mortem #3)', () => {
    // Unicode string with emojis (each emoji is 1 character when using [...string])
    const text = '🐕 A cute dog 🐾 playing in the park 🌳 with a ball ⚽ under the sun ☀️ very happy'
    const result = truncateAltText(text, 50)

    // Use Unicode-aware length check
    expect([...result].length).toBeLessThanOrEqual(50)
  })

  it('should handle Japanese characters correctly', () => {
    const text = 'これは日本語のテキストです。とても長い文章で、125文字を超える可能性があります。'
    const result = truncateAltText(text, 30)

    expect([...result].length).toBeLessThanOrEqual(30)
    expect(result.endsWith('…')).toBe(true)
  })

  it('should use ellipsis character for truncation', () => {
    const text =
      'This is a very long description that needs to be truncated for accessibility compliance'
    const result = truncateAltText(text, 50)

    expect(result.endsWith('…')).toBe(true)
    expect(result.endsWith('...')).toBe(false) // Should use Unicode ellipsis
  })

  it('should default to 125 character limit', () => {
    const text = 'a'.repeat(200)
    const result = truncateAltText(text)

    expect([...result].length).toBeLessThanOrEqual(125)
  })
})

describe('detectMimeType', () => {
  it('should detect PNG from magic bytes', () => {
    // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
    const buffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0,
    ])
    expect(detectMimeType(buffer)).toBe('png')
  })

  it('should detect JPEG from magic bytes', () => {
    // JPEG magic bytes: FF D8 FF
    const buffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(detectMimeType(buffer)).toBe('jpeg')
  })

  it('should detect GIF from magic bytes', () => {
    // GIF magic bytes: 47 49 46 38 (GIF8)
    const buffer = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(detectMimeType(buffer)).toBe('gif')
  })

  it('should detect WebP from magic bytes', () => {
    // WebP magic bytes: 52 49 46 46 ... 57 45 42 50 (RIFF...WEBP)
    const buffer = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0,
    ])
    expect(detectMimeType(buffer)).toBe('webp')
  })

  it('should return unknown for unrecognized format', () => {
    const buffer = Buffer.from([0x00, 0x00, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(detectMimeType(buffer)).toBe('unknown')
  })
})

describe('validateFileSize', () => {
  it('should accept file within size limit', async () => {
    const testFile = path.join(tempDir, 'valid-size.txt')
    await fs.writeFile(testFile, 'Hello World')

    const result = await validateFileSize(testFile)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.size).toBeGreaterThan(0)
    }
  })

  it('should reject empty file (What-If #10)', async () => {
    const testFile = path.join(tempDir, 'empty-file.txt')
    await fs.writeFile(testFile, '')

    const result = await validateFileSize(testFile)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('file is empty')
    }
  })

  it('should accept normal file (placeholder for 10MB integration test)', async () => {
    // Note: We can't easily create a 10MB file in unit tests
    // This test verifies the normal path works - integration tests should test the limit
    const testFile = path.join(tempDir, 'valid-size-2.txt')
    await fs.writeFile(testFile, 'Test content')

    const result = await validateFileSize(testFile)
    expect(result.success).toBe(true) // Normal file should pass
  })
})

describe('validateMimeType', () => {
  it('should accept valid PNG file', async () => {
    const testFile = path.join(tempDir, 'test.png')
    // Write PNG magic bytes
    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0,
    ])
    await fs.writeFile(testFile, pngHeader)

    const result = await validateMimeType(testFile)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.mimeType).toBe('png')
    }
  })

  it('should accept valid JPEG file', async () => {
    const testFile = path.join(tempDir, 'test.jpg')
    // Write JPEG magic bytes
    const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    await fs.writeFile(testFile, jpegHeader)

    const result = await validateMimeType(testFile)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.mimeType).toBe('jpeg')
    }
  })

  it('should accept valid GIF file', async () => {
    const testFile = path.join(tempDir, 'test.gif')
    // Write GIF magic bytes
    const gifHeader = Buffer.from([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ])
    await fs.writeFile(testFile, gifHeader)

    const result = await validateMimeType(testFile)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.mimeType).toBe('gif')
    }
  })

  it('should accept valid WebP file', async () => {
    const testFile = path.join(tempDir, 'test.webp')
    // Write WebP magic bytes
    const webpHeader = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0,
    ])
    await fs.writeFile(testFile, webpHeader)

    const result = await validateMimeType(testFile)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.mimeType).toBe('webp')
    }
  })

  it('should reject unsupported format', async () => {
    const testFile = path.join(tempDir, 'test.unknown')
    // Write unknown magic bytes
    const unknownHeader = Buffer.from([0x00, 0x00, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    await fs.writeFile(testFile, unknownHeader)

    const result = await validateMimeType(testFile)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('unsupported image format')
    }
  })
})
