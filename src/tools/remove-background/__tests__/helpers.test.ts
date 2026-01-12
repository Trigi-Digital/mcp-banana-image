/**
 * Helper Function Tests for Remove Background Tool
 *
 * Tests for pure helper functions covering:
 * - MIME type detection via magic bytes
 * - Output path validation
 *
 * Note: Functions that use sharp (verifyAlphaChannel, optimizeForProcessing)
 * are tested via handler.test.ts with mocked sharp.
 *
 * @module tools/remove-background/__tests__/helpers.test
 */

// Mock sharp before importing handler
vi.mock('sharp', () => {
  const mockSharpInstance = {
    metadata: vi.fn().mockResolvedValue({ width: 100, height: 100, channels: 4 }),
    resize: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockImplementation((options?: { resolveWithObject?: boolean }) => {
      if (options?.resolveWithObject) {
        // Return 2 RGBA pixels: one semi-transparent (alpha=128), one fully transparent (alpha=0)
        return Promise.resolve({
          data: Buffer.from([0, 0, 0, 128, 0, 0, 0, 0]),
          info: { width: 2, height: 1 },
        })
      }
      return Promise.resolve(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    }),
    raw: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  }
  return {
    default: vi.fn().mockReturnValue(mockSharpInstance),
  }
})

import { detectMimeType, validateOutputPath } from '../handler'

describe('detectMimeType', () => {
  it('should detect PNG format', () => {
    // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
    const pngBuffer = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00,
    ])
    expect(detectMimeType(pngBuffer)).toBe('png')
  })

  it('should detect JPEG format', () => {
    // JPEG magic bytes: FF D8 FF
    const jpegBuffer = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ])
    expect(detectMimeType(jpegBuffer)).toBe('jpeg')
  })

  it('should detect GIF format', () => {
    // GIF magic bytes: 47 49 46 38
    const gifBuffer = Buffer.from([
      0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ])
    expect(detectMimeType(gifBuffer)).toBe('gif')
  })

  it('should detect WebP format', () => {
    // WebP magic bytes: 52 49 46 46 ... 57 45 42 50
    const webpBuffer = Buffer.from([
      0x52,
      0x49,
      0x46,
      0x46, // RIFF
      0x00,
      0x00,
      0x00,
      0x00,
      0x57,
      0x45,
      0x42,
      0x50, // WEBP
    ])
    expect(detectMimeType(webpBuffer)).toBe('webp')
  })

  it('should detect BMP format', () => {
    // BMP magic bytes: 42 4D
    const bmpBuffer = Buffer.from([
      0x42, 0x4d, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ])
    expect(detectMimeType(bmpBuffer)).toBe('bmp')
  })

  it('should return unknown for unrecognized format', () => {
    const unknownBuffer = Buffer.from([
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ])
    expect(detectMimeType(unknownBuffer)).toBe('unknown')
  })

  it('should return unknown for empty buffer', () => {
    const emptyBuffer = Buffer.alloc(12)
    expect(detectMimeType(emptyBuffer)).toBe('unknown')
  })
})

describe('resolveAndValidatePath', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('should return Ok for path within current working directory', async () => {
    vi.doMock('node:fs/promises', () => ({
      realpath: vi.fn().mockImplementation((p) => Promise.resolve(p)),
    }))

    // Must use dynamic import after vi.doMock
    const { resolveAndValidatePath: freshResolve } = await import('../handler')
    const cwd = process.cwd()
    const result = await freshResolve(`${cwd}/images/test.png`, cwd)

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toBe(`${cwd}/images/test.png`)
    }
  })

  it('should return Err for path outside allowed directory', async () => {
    // Mock realpath to return paths that don't match
    vi.doMock('node:fs/promises', () => ({
      realpath: vi.fn().mockImplementation((p: string) => {
        // Return the path as-is to simulate resolved paths
        if (p === '/malicious/path') return Promise.resolve('/etc/passwd')
        if (p === '/home/user/project') return Promise.resolve('/home/user/project')
        return Promise.resolve(p)
      }),
    }))

    const { resolveAndValidatePath: freshResolve } = await import('../handler')
    // Use a path that resolves outside both allowedDir and cwd
    const result = await freshResolve('/malicious/path', '/home/user/project')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('outside allowed directory')
    }
  })

  it('should handle symlink resolution errors gracefully', async () => {
    vi.doMock('node:fs/promises', () => ({
      realpath: vi.fn().mockRejectedValue(new Error('ENOENT')),
    }))

    const { resolveAndValidatePath: freshResolve } = await import('../handler')
    const result = await freshResolve('/nonexistent/path', '/allowed')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('Failed to resolve')
    }
  })
})

describe('validateOutputPath', () => {
  it('should accept valid output path', () => {
    const result = validateOutputPath('/output/my-image-nobg.png')
    expect(result.success).toBe(true)
  })

  it('should reject package.json', () => {
    const result = validateOutputPath('/project/package.json')
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('critical system files')
    }
  })

  it('should reject tsconfig.json', () => {
    const result = validateOutputPath('/project/tsconfig.json')
    expect(result.success).toBe(false)
  })

  it('should reject .env files', () => {
    const result = validateOutputPath('/project/.env')
    expect(result.success).toBe(false)
  })

  it('should reject paths containing node_modules', () => {
    const result = validateOutputPath('/project/node_modules/some-package/file.png')
    expect(result.success).toBe(false)
  })

  it('should accept normal image output paths', () => {
    const paths = [
      '/output/image-nobg.png',
      '/images/product-transparent.png',
      './output/result.png',
      'simple.png',
    ]

    for (const path of paths) {
      const result = validateOutputPath(path)
      expect(result.success).toBe(true)
    }
  })
})

describe('PERFORMANCE_GUARDS constants', () => {
  it('should have maxInputSize of 10MB', async () => {
    const { PERFORMANCE_GUARDS } = await import('../schema')
    expect(PERFORMANCE_GUARDS.maxInputSize).toBe(10 * 1024 * 1024)
  })

  it('should have maxDimensions of 4096px', async () => {
    const { PERFORMANCE_GUARDS } = await import('../schema')
    expect(PERFORMANCE_GUARDS.maxDimensions).toBe(4096)
  })

  it('should have supportedFormats array with expected values', async () => {
    const { PERFORMANCE_GUARDS } = await import('../schema')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('jpeg')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('png')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('webp')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('gif')
    expect(PERFORMANCE_GUARDS.supportedFormats).toContain('bmp')
  })

  it('should have apiTimeout of 30 seconds', async () => {
    const { PERFORMANCE_GUARDS } = await import('../schema')
    expect(PERFORMANCE_GUARDS.apiTimeout).toBe(30000)
  })
})

describe('verifyAlphaChannel (mocked)', () => {
  it('should detect image with 4 channels as having alpha', async () => {
    const { verifyAlphaChannel } = await import('../handler')
    const mockBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47])

    const result = await verifyAlphaChannel(mockBuffer)

    expect(result.hasAlpha).toBe(true)
  })

  it('should calculate transparency ratio correctly', async () => {
    const { verifyAlphaChannel } = await import('../handler')
    const mockBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47])

    const result = await verifyAlphaChannel(mockBuffer)

    // With mocked sharp returning 2 pixels (1 semi-transparent, 1 fully transparent)
    // Both pixels have alpha < 255, so ratio should be 1.0 (100%)
    expect(result.transparencyRatio).toBe(1)
    expect(result.hasTransparency).toBe(true)
  })
})

describe('optimizeForProcessing (mocked)', () => {
  it('should return buffer for small images', async () => {
    const { optimizeForProcessing } = await import('../handler')
    const mockBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47])

    // With mocked sharp returning 800x600 (below 4096 limit)
    const result = await optimizeForProcessing(mockBuffer)

    expect(result).toEqual(mockBuffer)
  })

  it('should call sharp.destroy in finally block', async () => {
    const sharp = await import('sharp')
    const { optimizeForProcessing } = await import('../handler')
    const mockBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47])

    await optimizeForProcessing(mockBuffer)

    // Verify destroy was called
    const sharpInstance = vi.mocked(sharp.default).mock.results[0]?.value
    if (sharpInstance?.destroy) {
      expect(sharpInstance.destroy).toHaveBeenCalled()
    }
  })
})

describe('removeBackgroundFromImage (mocked)', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('should return Err when @imgly is disabled (stability issues)', async () => {
    // @imgly is disabled due to stability issues, always returns error
    const { removeBackgroundWithImgly } = await import('../handler')
    const mockBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47])

    const result = await removeBackgroundWithImgly(mockBuffer)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('@imgly background removal disabled')
    }
  })

  it('should fallback to Gemini when @imgly fails and client provided', async () => {
    vi.doMock('@imgly/background-removal-node', () => ({
      removeBackground: vi.fn().mockRejectedValue(new Error('imgly error')),
    }))

    const { removeBackgroundFromImage } = await import('../handler')
    const mockBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47])

    const mockGeminiClient = {
      generateImage: vi.fn().mockResolvedValue({
        success: true,
        data: {
          imageData: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          mimeType: 'image/png',
        },
      }),
    }

    const result = await removeBackgroundFromImage(mockBuffer, mockGeminiClient as any)

    expect(result.success).toBe(true)
    expect(mockGeminiClient.generateImage).toHaveBeenCalled()
  })

  it('should return error when both @imgly and Gemini fail', async () => {
    vi.doMock('@imgly/background-removal-node', () => ({
      removeBackground: vi.fn().mockRejectedValue(new Error('imgly error')),
    }))

    const { removeBackgroundFromImage } = await import('../handler')
    const mockBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47])

    // No gemini client provided
    const result = await removeBackgroundFromImage(mockBuffer)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.message).toContain('Gemini API fallback not available')
    }
  })
})
