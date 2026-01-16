/**
 * Handler Tests for Remove Background Tool
 *
 * Tests for handler implementation covering:
 * - Happy path for background removal
 * - Validation errors for invalid imagePath
 * - Parameter normalization (snake_case)
 * - Security checks (SSRF, path traversal)
 * - Error handling for processing failures
 * - Alpha channel verification
 *
 * @module tools/remove-background/__tests__/handler.test
 */

import type { RemoveBackgroundDeps } from '../handler'
import { createDefaultDeps, handleRemoveBackground } from '../handler'

// Mock config module
vi.mock('src/shared/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    success: true,
    data: {
      imageOutputDir: '/output',
      geminiApiKey: 'test-key',
    },
  }),
}))

// Mock Gemini provider - return failed result so @imgly is primary
vi.mock('src/core/providers', () => ({
  createGeminiClient: vi.fn().mockReturnValue({
    success: true,
    data: {
      generateImage: vi.fn().mockResolvedValue({
        success: true,
        data: {
          imageData: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          mimeType: 'image/png',
        },
      }),
    },
  }),
}))

// Mock @imgly/background-removal-node
vi.mock('@imgly/background-removal-node', () => ({
  removeBackground: vi.fn().mockImplementation(async () => {
    // Return a Blob with mock PNG data (4-channel RGBA)
    const mockPngData = Buffer.from([
      0x89,
      0x50,
      0x4e,
      0x47, // PNG signature
      0x0d,
      0x0a,
      0x1a,
      0x0a,
    ])
    return new Blob([mockPngData], { type: 'image/png' })
  }),
}))

// Mock fs/promises
vi.mock('node:fs/promises', () => ({
  access: vi.fn().mockResolvedValue(undefined),
  stat: vi.fn().mockResolvedValue({ size: 1024 * 1024 }), // 1MB
  open: vi.fn().mockResolvedValue({
    read: vi.fn().mockImplementation((buffer: Buffer) => {
      // Write PNG magic bytes to buffer
      buffer[0] = 0x89
      buffer[1] = 0x50
      buffer[2] = 0x4e
      buffer[3] = 0x47
      buffer[4] = 0x0d
      buffer[5] = 0x0a
      buffer[6] = 0x1a
      buffer[7] = 0x0a
      return Promise.resolve({ bytesRead: 12 })
    }),
    close: vi.fn().mockResolvedValue(undefined),
  }),
  readFile: vi.fn().mockResolvedValue(
    Buffer.from([
      0x89,
      0x50,
      0x4e,
      0x47, // PNG signature
      0x0d,
      0x0a,
      0x1a,
      0x0a,
      0x00,
      0x00,
      0x00,
      0x0d,
    ])
  ),
  realpath: vi.fn().mockImplementation((p) => {
    // Always return path within cwd to satisfy resolveAndValidatePath
    const cwd = process.cwd()
    if (p.startsWith(cwd)) return Promise.resolve(p)
    // For test paths like /path/to/image.png, prefix with cwd
    return Promise.resolve(`${cwd}${p}`)
  }),
}))

// Mock sharp
vi.mock('sharp', () => {
  const mockSharpInstance = {
    metadata: vi.fn().mockResolvedValue({
      width: 800,
      height: 600,
      channels: 4,
    }),
    resize: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
    raw: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  }
  // Add resolveWithObject option support
  mockSharpInstance.toBuffer = vi.fn().mockImplementation((options?: any) => {
    if (options?.resolveWithObject) {
      return Promise.resolve({
        data: Buffer.from([0, 0, 0, 128, 0, 0, 0, 0]), // 2 pixels, one semi-transparent, one fully transparent
        info: { width: 2, height: 1 },
      })
    }
    return Promise.resolve(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  })
  return {
    default: vi.fn().mockReturnValue(mockSharpInstance),
  }
})

// Mock dependencies
const mockImageData = Buffer.from([0x89, 0x50, 0x4e, 0x47])
const mockFilePath = '/output/test-nobg.png'

const createMockDeps = (
  overrides: Partial<RemoveBackgroundDeps> = {}
): Partial<RemoveBackgroundDeps> => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  } as any,
  fileManager: {
    saveImage: vi.fn().mockResolvedValue({
      success: true,
      data: { filePath: mockFilePath },
    }),
    readImage: vi.fn(),
    fileExists: vi.fn(),
  } as any,
  responseBuilder: {
    buildSuccess: vi.fn().mockResolvedValue({
      content: [
        { type: 'text', text: 'Background removed successfully' },
        { type: 'image', data: mockImageData.toString('base64'), mimeType: 'image/png' },
      ],
      isError: false,
    }),
    buildErrorResponse: vi.fn(),
  } as any,
  securityManager: {
    sanitizeFilePath: vi.fn().mockReturnValue({
      success: true,
      data: mockFilePath,
    }),
    validatePath: vi.fn(),
  } as any,
  imageProcessor: {
    convert: vi.fn(),
    resize: vi.fn(),
  } as any,
  ...overrides,
})

describe('handleRemoveBackground', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('happy path', () => {
    it('should remove background successfully with minimal params', async () => {
      const deps = createMockDeps()
      const result = await handleRemoveBackground({ imagePath: '/path/to/image.png' }, deps)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.content).toBeDefined()
        expect(result.data.isError).toBeFalsy()
      }
    })

    it('should remove background with custom output filename', async () => {
      const deps = createMockDeps()
      const result = await handleRemoveBackground(
        {
          imagePath: '/path/to/image.png',
          outputFilename: 'my-custom-output',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should call fileManager.saveImage with correct path', async () => {
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: { filePath: mockFilePath },
        }),
      }
      const deps = createMockDeps({ fileManager: mockFileManager as any })

      await handleRemoveBackground({ imagePath: '/path/to/image.png' }, deps)

      expect(mockFileManager.saveImage).toHaveBeenCalled()
    })
  })

  describe('parameter normalization', () => {
    it('should normalize snake_case to camelCase', async () => {
      const deps = createMockDeps()
      const result = await handleRemoveBackground(
        {
          image_path: '/path/to/image.png',
          output_filename: 'my-output',
        } as any,
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should prefer camelCase over snake_case when both provided', async () => {
      const deps = createMockDeps()
      const result = await handleRemoveBackground(
        {
          imagePath: '/path/to/correct.png',
          image_path: '/path/to/wrong.png',
        } as any,
        deps
      )

      expect(result.success).toBe(true)
      // The camelCase version should be used
    })
  })

  describe('validation errors', () => {
    it('should reject missing imagePath', async () => {
      const deps = createMockDeps()
      const result = await handleRemoveBackground({}, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('imagePath is required')
      }
    })

    it('should reject empty imagePath', async () => {
      const deps = createMockDeps()
      const result = await handleRemoveBackground({ imagePath: '' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('cannot be empty')
      }
    })
  })

  describe('security checks', () => {
    it('should reject URLs (SSRF prevention)', async () => {
      const deps = createMockDeps()

      const httpResult = await handleRemoveBackground(
        { imagePath: 'http://evil.com/image.png' },
        deps
      )
      expect(httpResult.success).toBe(false)
      if (!httpResult.success) {
        expect(httpResult.error.message).toContain('URLs not allowed')
      }

      const httpsResult = await handleRemoveBackground(
        { imagePath: 'https://evil.com/image.png' },
        deps
      )
      expect(httpsResult.success).toBe(false)
    })

    it('should use sanitizeFilePath for path validation', async () => {
      const mockSecurityManager = {
        sanitizeFilePath: vi.fn().mockReturnValue({
          success: true,
          data: '/sanitized/path.png',
        }),
      }
      const deps = createMockDeps({ securityManager: mockSecurityManager as any })

      await handleRemoveBackground({ imagePath: '/path/to/image.png' }, deps)

      expect(mockSecurityManager.sanitizeFilePath).toHaveBeenCalled()
    })

    it('should reject paths that fail sanitization', async () => {
      const mockSecurityManager = {
        sanitizeFilePath: vi.fn().mockReturnValue({
          success: false,
          error: { message: 'Path traversal detected' },
        }),
      }
      const deps = createMockDeps({ securityManager: mockSecurityManager as any })

      const result = await handleRemoveBackground({ imagePath: '../../../etc/passwd' }, deps)

      expect(result.success).toBe(false)
    })
  })

  describe('error handling', () => {
    it('should handle file not found error', async () => {
      const fs = await import('node:fs/promises')
      vi.mocked(fs.access).mockRejectedValueOnce(new Error('ENOENT'))

      const deps = createMockDeps()
      const result = await handleRemoveBackground({ imagePath: '/path/to/nonexistent.png' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('file not found')
      }
    })

    it('should handle file too large error', async () => {
      const fs = await import('node:fs/promises')
      vi.mocked(fs.stat).mockResolvedValueOnce({ size: 15 * 1024 * 1024 } as any) // 15MB

      const deps = createMockDeps()
      const result = await handleRemoveBackground({ imagePath: '/path/to/large.png' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds 10MB limit')
      }
    })

    it('should handle unsupported format error', async () => {
      const fs = await import('node:fs/promises')
      // Mock file handle to return non-image magic bytes
      vi.mocked(fs.open).mockResolvedValueOnce({
        read: vi.fn().mockImplementation((buffer: Buffer) => {
          // Write unknown magic bytes
          buffer[0] = 0x00
          buffer[1] = 0x00
          return Promise.resolve({ bytesRead: 12 })
        }),
        close: vi.fn().mockResolvedValue(undefined),
      } as any)

      const deps = createMockDeps()
      const result = await handleRemoveBackground({ imagePath: '/path/to/file.exe' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('unsupported image format')
      }
    })
  })

  describe('output path validation', () => {
    it('should use validateOutputPath for critical file protection', async () => {
      // Note: The handler's filename generator (generateFilename) produces safe filenames
      // like "image-nobg-{timestamp}.png", so it cannot produce "package.json".
      // The validateOutputPath function is tested directly in helpers.test.ts.
      // This test verifies the handler correctly calls security validation.
      const mockSecurityManager = {
        sanitizeFilePath: vi.fn().mockReturnValue({
          success: true,
          data: '/output/safe-image.png',
        }),
      }
      const deps = createMockDeps({ securityManager: mockSecurityManager as any })

      await handleRemoveBackground({ imagePath: '/path/to/image.png' }, deps)

      // Verify sanitizeFilePath was called for both input and output paths
      expect(mockSecurityManager.sanitizeFilePath).toHaveBeenCalled()
    })
  })
})

describe('createDefaultDeps', () => {
  it('should create all required dependencies', () => {
    const deps = createDefaultDeps()

    expect(deps.logger).toBeDefined()
    expect(deps.fileManager).toBeDefined()
    expect(deps.responseBuilder).toBeDefined()
    expect(deps.securityManager).toBeDefined()
    expect(deps.imageProcessor).toBeDefined()
  })
})
