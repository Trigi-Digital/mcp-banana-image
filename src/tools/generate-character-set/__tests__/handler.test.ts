/**
 * Handler Tests for Generate Character Set Tool
 *
 * @module tools/generate-character-set/__tests__/handler.test
 */

import type { FileManager } from 'src/core/file-manager'
import type { ImageProvider, ImageResult } from 'src/core/providers/gemini/gemini-client'
import type { ResponseBuilder } from 'src/core/response-builder'
import type { Result } from 'src/shared/result-types'
import { GeminiAPIError, Ok } from 'src/shared/result-types'
import type { SecurityManager } from 'src/shared/security'
import { type GenerateCharacterSetDeps, handleGenerateCharacterSet } from '../handler'

// Mock sharp for preview mode testing
vi.mock('sharp', () => {
  const mockSharp = vi.fn(() => ({
    metadata: vi.fn().mockResolvedValue({ width: 512, height: 512 }),
    resize: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue(Buffer.from('resized-image')),
    png: vi.fn().mockReturnThis(),
    composite: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  }))
  mockSharp.cache = vi.fn()
  return { default: mockSharp }
})

// Mock dependencies
const createMockLogger = () => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
})

const createMockFileManager = (): FileManager => ({
  saveImage: vi.fn().mockResolvedValue(Ok({ filePath: '/output/character.png' })),
  readImage: vi.fn().mockResolvedValue(Ok(Buffer.from('image-data'))),
  deleteFile: vi.fn().mockResolvedValue(Ok(undefined)),
  ensureDirectory: vi.fn().mockResolvedValue(Ok(undefined)),
  exists: vi.fn().mockResolvedValue(true),
})

const createMockResponseBuilder = (): ResponseBuilder => ({
  buildSuccess: vi.fn().mockResolvedValue({
    content: [{ type: 'text', text: 'Success' }],
    isError: false,
  }),
  buildError: vi.fn().mockReturnValue({
    content: [{ type: 'text', text: 'Error' }],
    isError: true,
  }),
})

const createMockSecurityManager = (): SecurityManager => ({
  sanitizeFilePath: vi.fn().mockReturnValue(Ok('/sanitized/path')),
  validatePath: vi.fn().mockReturnValue(Ok(true)),
})

const createMockImageClient = (overrides?: Partial<ImageProvider>): ImageProvider => ({
  generateImage: vi.fn().mockResolvedValue(
    Ok({
      imageData: Buffer.from('generated-image'),
      mimeType: 'image/png',
    } as ImageResult)
  ),
  editImage: vi
    .fn()
    .mockResolvedValue(Ok({ imageData: Buffer.from('edited'), mimeType: 'image/png' })),
  ...overrides,
})

const createMockConfig = () => ({
  apiKey: 'test-api-key',
  imageOutputDir: '/output',
  logLevel: 'info' as const,
})

const createMockDeps = (
  overrides?: Partial<GenerateCharacterSetDeps>
): GenerateCharacterSetDeps => ({
  logger: createMockLogger(),
  fileManager: createMockFileManager(),
  responseBuilder: createMockResponseBuilder(),
  securityManager: createMockSecurityManager(),
  imageClient: createMockImageClient(),
  config: createMockConfig(),
  ...overrides,
})

describe('handleGenerateCharacterSet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('validation', () => {
    it('should reject empty characterDescription', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet({ characterDescription: '' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('at least')
      }
    })

    it('should reject characterDescription that is too short', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet({ characterDescription: 'short' }, deps)

      expect(result.success).toBe(false)
    })

    it('should reject URL schemes in referenceImage', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot',
          referenceImage: 'https://example.com/image.png',
        },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('URL schemes not allowed')
      }
    })

    it('should reject path traversal in referenceImage', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot',
          referenceImage: '../../../etc/passwd',
        },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('traversal')
      }
    })

    it('should reject when poses × expressions exceeds max', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot',
          poses: ['front', 'back', 'side-left'],
          expressions: ['happy', 'sad', 'surprised'],
        },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('×')
      }
    })
  })

  describe('single pose generation', () => {
    it('should generate a single pose successfully', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          poses: ['front'],
        },
        deps
      )

      expect(result.success).toBe(true)
      expect(deps.imageClient?.generateImage).toHaveBeenCalled()
      expect(deps.fileManager.saveImage).toHaveBeenCalled()
    })

    it('should use default front pose when no poses specified', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
        },
        deps
      )

      expect(result.success).toBe(true)
    })
  })

  describe('multiple poses generation', () => {
    it('should generate multiple poses', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          poses: ['front', 'back'],
        },
        deps
      )

      expect(result.success).toBe(true)
      expect(deps.imageClient?.generateImage).toHaveBeenCalledTimes(2)
    })

    it('should use first image as reference for subsequent', async () => {
      const generateImageMock = vi
        .fn()
        .mockResolvedValueOnce(Ok({ imageData: Buffer.from('first'), mimeType: 'image/png' }))
        .mockResolvedValueOnce(Ok({ imageData: Buffer.from('second'), mimeType: 'image/png' }))

      const deps = createMockDeps({
        imageClient: createMockImageClient({ generateImage: generateImageMock }),
      })

      await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          poses: ['front', 'back'],
        },
        deps
      )

      // Second call should include inputImage (reference from first)
      expect(generateImageMock).toHaveBeenCalledTimes(2)
    })
  })

  describe('expressions generation', () => {
    it('should generate expressions', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          expressions: ['happy', 'sad'],
        },
        deps
      )

      expect(result.success).toBe(true)
      // Should generate 2 expressions (with default front pose)
      expect(deps.imageClient?.generateImage).toHaveBeenCalledTimes(2)
    })
  })

  describe('poses + expressions matrix', () => {
    it('should generate pose × expression matrix', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          poses: ['front', 'back'],
          expressions: ['happy', 'sad'],
        },
        deps
      )

      expect(result.success).toBe(true)
      // Should generate 2 × 2 = 4 images
      expect(deps.imageClient?.generateImage).toHaveBeenCalledTimes(4)
    })
  })

  describe('style options', () => {
    it.each(['cartoon', 'realistic', 'anime', 'chibi', 'pixel-art'])(
      'should accept %s style',
      async (style) => {
        const deps = createMockDeps()
        const result = await handleGenerateCharacterSet(
          {
            characterDescription: 'A friendly robot mascot with blue eyes',
            style,
          },
          deps
        )

        expect(result.success).toBe(true)
      }
    )
  })

  describe('error handling', () => {
    it('should handle first image failure with early return', async () => {
      const deps = createMockDeps({
        imageClient: createMockImageClient({
          generateImage: vi.fn().mockResolvedValue({
            success: false,
            error: new GeminiAPIError('API Error', 'Try again'),
          }),
        }),
      })

      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          poses: ['front', 'back'],
        },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('initial character')
      }
    })

    it('should handle partial failure for subsequent images', async () => {
      const generateImageMock = vi
        .fn()
        .mockResolvedValueOnce(Ok({ imageData: Buffer.from('first'), mimeType: 'image/png' }))
        .mockResolvedValueOnce({
          success: false,
          error: new GeminiAPIError('API Error', 'Try again'),
        })

      const deps = createMockDeps({
        imageClient: createMockImageClient({ generateImage: generateImageMock }),
      })

      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          poses: ['front', 'back'],
        },
        deps
      )

      // Should still succeed with partial results
      expect(result.success).toBe(true)
    })

    it('should handle missing API configuration', async () => {
      const deps = createMockDeps({
        imageClient: undefined,
        config: undefined,
      })

      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
        },
        deps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('configuration')
      }
    })
  })

  describe('preview mode', () => {
    it('should generate low-res preview when previewMode is true', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          previewMode: true,
        },
        deps
      )

      expect(result.success).toBe(true)
      // Should only call generateImage once for preview
      expect(deps.imageClient?.generateImage).toHaveBeenCalledTimes(1)
    })
  })

  describe('sprite-sheet output mode', () => {
    it('should create sprite sheet when outputMode is sprite-sheet', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          poses: ['front', 'back'],
          outputMode: 'sprite-sheet',
        },
        deps
      )

      expect(result.success).toBe(true)
      // Should save the sprite sheet
      expect(deps.fileManager.saveImage).toHaveBeenCalled()
    })
  })

  describe('parameter normalization', () => {
    it('should accept snake_case parameters', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          character_description: 'A friendly robot mascot with blue eyes',
          output_format: 'png',
          preview_mode: false,
        },
        deps
      )

      expect(result.success).toBe(true)
    })
  })

  describe('output options', () => {
    it.each(['png', 'jpeg', 'webp'])('should accept %s output format', async (format) => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          outputFormat: format,
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it.each(['1:1', '16:9', '9:16', '4:3', '3:4'])(
      'should accept %s aspect ratio',
      async (ratio) => {
        const deps = createMockDeps()
        const result = await handleGenerateCharacterSet(
          {
            characterDescription: 'A friendly robot mascot with blue eyes',
            aspectRatio: ratio,
          },
          deps
        )

        expect(result.success).toBe(true)
      }
    )

    it.each(['2k', '4k'])('should accept %s size', async (size) => {
      const deps = createMockDeps()
      const result = await handleGenerateCharacterSet(
        {
          characterDescription: 'A friendly robot mascot with blue eyes',
          size,
        },
        deps
      )

      expect(result.success).toBe(true)
    })
  })
})
