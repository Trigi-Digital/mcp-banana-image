/**
 * Tests for Generate Logo Handler
 *
 * @module tools/generate-logo/__tests__/handler.test
 */

import { Err, GeminiAPIError, InputValidationError, Ok } from 'src/shared/result-types'
import type { GenerateLogoDeps } from '../handler'
import { createDefaultDeps, handleGenerateLogo } from '../handler'

// Mock dependencies
const mockLogger = {
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}

const mockFileManager = {
  saveImage: vi.fn(),
  readImage: vi.fn(),
  deleteImage: vi.fn(),
  ensureDirectory: vi.fn(),
}

const mockResponseBuilder = {
  buildSuccess: vi.fn(),
  buildSuccessResponse: vi.fn(),
  buildErrorResponse: vi.fn(),
  buildError: vi.fn(),
  buildTextOnly: vi.fn(),
}

const mockSecurityManager = {
  sanitizeFilePath: vi.fn(),
  validatePath: vi.fn(),
}

const mockImageProcessor = {
  convert: vi.fn(),
  processImage: vi.fn(),
}

const mockGeminiClient = {
  generateImage: vi.fn(),
}

// Mock getConfig
vi.mock('src/shared/config', () => ({
  getConfig: vi.fn(() => ({
    success: true,
    data: {
      imageOutputDir: '/tmp/images',
      geminiApiKey: 'test-key',
    },
  })),
}))

// Mock security module
vi.mock('src/shared/security', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...(actual as object),
    sanitizePrompt: (prompt: string) => prompt,
    createSecurityManager: () => mockSecurityManager,
  }
})

describe('handleGenerateLogo', () => {
  let mockDeps: GenerateLogoDeps

  beforeEach(() => {
    vi.clearAllMocks()

    mockDeps = {
      logger: mockLogger as any,
      fileManager: mockFileManager as any,
      responseBuilder: mockResponseBuilder as any,
      securityManager: mockSecurityManager as any,
      imageProcessor: mockImageProcessor as any,
      geminiClient: mockGeminiClient as any,
    }

    // Default successful mocks
    mockSecurityManager.sanitizeFilePath.mockReturnValue(Ok('/tmp/images/test-logo.png'))

    mockGeminiClient.generateImage.mockResolvedValue(
      Ok({
        imageData: Buffer.from('test-image-data'),
        mimeType: 'image/png',
      })
    )

    mockFileManager.saveImage.mockResolvedValue(
      Ok({
        filePath: '/tmp/images/test-logo.png',
        size: 1024,
      })
    )

    mockResponseBuilder.buildSuccess.mockResolvedValue({
      content: [
        { type: 'text', text: 'Image saved successfully: test-logo.png' },
        { type: 'image', data: 'dGVzdC1pbWFnZS1kYXRh', mimeType: 'image/png' },
      ],
      isError: false,
    })
  })

  describe('successful logo generation', () => {
    it('should generate logo with minimal parameters', async () => {
      const result = await handleGenerateLogo({ businessName: 'TechStart' }, mockDeps)

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }

      expect(mockGeminiClient.generateImage).toHaveBeenCalledTimes(1)
      expect(mockFileManager.saveImage).toHaveBeenCalledTimes(1)
      expect(mockResponseBuilder.buildSuccess).toHaveBeenCalledTimes(1)
    })

    it('should generate logo with all parameters', async () => {
      const result = await handleGenerateLogo(
        {
          businessName: 'TechStart',
          tagline: 'Innovation Made Simple',
          style: 'modern',
          primaryColor: '#3B82F6',
          secondaryColor: '#1E40AF',
          iconOnly: false,
          aspectRatio: '1:1',
          transparentBackground: true,
          businessDescription: 'A technology startup',
        },
        mockDeps
      )

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.isError).toBe(false)
      }

      expect(mockGeminiClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          aspectRatio: '1:1',
        })
      )
    })

    it('should include tagline in prompt when provided', async () => {
      await handleGenerateLogo(
        {
          businessName: 'TechStart',
          tagline: 'Innovation Made Simple',
        },
        mockDeps
      )

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).toContain('Innovation Made Simple')
    })

    it('should use iconOnly mode correctly', async () => {
      await handleGenerateLogo(
        {
          businessName: 'TechStart',
          iconOnly: true,
        },
        mockDeps
      )

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).toContain('WITHOUT any text')
      expect(generateCall[0].prompt).toContain('icon or symbol only')
    })

    it('should use different styles correctly', async () => {
      const styles = [
        'minimalist',
        'vintage',
        'modern',
        'playful',
        'corporate',
        'elegant',
        'bold',
        'handwritten',
      ]

      for (const style of styles) {
        vi.clearAllMocks()
        mockSecurityManager.sanitizeFilePath.mockReturnValue(Ok('/tmp/images/test-logo.png'))
        mockGeminiClient.generateImage.mockResolvedValue(
          Ok({
            imageData: Buffer.from('test-image-data'),
            mimeType: 'image/png',
          })
        )
        mockFileManager.saveImage.mockResolvedValue(
          Ok({
            filePath: '/tmp/images/test-logo.png',
            size: 1024,
          })
        )
        mockResponseBuilder.buildSuccess.mockResolvedValue({
          content: [{ type: 'text', text: 'Image saved successfully' }],
          isError: false,
        })

        await handleGenerateLogo(
          {
            businessName: 'TechStart',
            style,
          },
          mockDeps
        )

        const generateCall = mockGeminiClient.generateImage.mock.calls[0]
        expect(generateCall[0].prompt).toContain(`Style: ${style}`)
      }
    })

    it('should include colors in prompt when provided', async () => {
      await handleGenerateLogo(
        {
          businessName: 'TechStart',
          primaryColor: '#3B82F6',
          secondaryColor: 'navy',
        },
        mockDeps
      )

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).toContain('Primary color: #3B82F6')
      expect(generateCall[0].prompt).toContain('Secondary color: navy')
    })

    it('should use custom fileName when provided', async () => {
      await handleGenerateLogo(
        {
          businessName: 'TechStart',
          fileName: 'my-custom-logo',
        },
        mockDeps
      )

      expect(mockSecurityManager.sanitizeFilePath).toHaveBeenCalledWith(
        expect.stringContaining('my-custom-logo')
      )
    })
  })

  describe('multiple aspect ratio outputs', () => {
    it('should generate all three variants when outputVariants is true', async () => {
      // Reset mocks for dynamic filenames
      let callCount = 0
      mockSecurityManager.sanitizeFilePath.mockImplementation((path: string) => {
        return Ok(path)
      })
      mockFileManager.saveImage.mockImplementation(() => {
        callCount++
        return Promise.resolve(
          Ok({
            filePath: `/tmp/images/test-logo-${callCount}.png`,
            size: 1024,
          })
        )
      })

      const result = await handleGenerateLogo(
        {
          businessName: 'TechStart',
          outputVariants: true,
        },
        mockDeps
      )

      expect(result.success).toBe(true)
      expect(mockGeminiClient.generateImage).toHaveBeenCalledTimes(3)
      expect(mockFileManager.saveImage).toHaveBeenCalledTimes(3)

      // Verify aspect ratios
      const calls = mockGeminiClient.generateImage.mock.calls
      expect(calls[0][0].aspectRatio).toBe('1:1') // square
      expect(calls[1][0].aspectRatio).toBe('16:9') // horizontal
      expect(calls[2][0].aspectRatio).toBe('3:4') // vertical
    })

    it('should generate single variant when outputVariants is false', async () => {
      const result = await handleGenerateLogo(
        {
          businessName: 'TechStart',
          outputVariants: false,
        },
        mockDeps
      )

      expect(result.success).toBe(true)
      expect(mockGeminiClient.generateImage).toHaveBeenCalledTimes(1)
      expect(mockFileManager.saveImage).toHaveBeenCalledTimes(1)
    })
  })

  describe('validation errors', () => {
    it('should return error for empty business name', async () => {
      const result = await handleGenerateLogo({ businessName: '' }, mockDeps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('cannot be empty')
      }
    })

    it('should return error for missing business name', async () => {
      const result = await handleGenerateLogo({}, mockDeps)

      expect(result.success).toBe(false)
      // Zod returns generic type error for missing required fields
    })

    it('should return error for business name too long', async () => {
      const result = await handleGenerateLogo({ businessName: 'A'.repeat(101) }, mockDeps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('exceeds 100 character limit')
      }
    })

    it('should return error for invalid color format', async () => {
      const result = await handleGenerateLogo(
        {
          businessName: 'TechStart',
          primaryColor: 'not-a-color',
        },
        mockDeps
      )

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('invalid color format')
      }
    })

    it('should return error for invalid aspect ratio', async () => {
      const result = await handleGenerateLogo(
        {
          businessName: 'TechStart',
          aspectRatio: '4:3', // not a valid logo aspect ratio
        },
        mockDeps
      )

      expect(result.success).toBe(false)
    })
  })

  describe('API error handling', () => {
    it('should handle Gemini API errors', async () => {
      mockGeminiClient.generateImage.mockResolvedValue(
        Err(new GeminiAPIError('API rate limit exceeded', 'Wait and try again'))
      )

      const result = await handleGenerateLogo({ businessName: 'TechStart' }, mockDeps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('API rate limit exceeded')
      }
    })

    it('should handle file save errors', async () => {
      mockFileManager.saveImage.mockResolvedValue(Err(new Error('Failed to save file')))

      const result = await handleGenerateLogo({ businessName: 'TechStart' }, mockDeps)

      expect(result.success).toBe(false)
    })

    it('should handle security validation errors', async () => {
      mockSecurityManager.sanitizeFilePath.mockReturnValue(
        Err(new Error('Path traversal detected'))
      )

      const result = await handleGenerateLogo({ businessName: 'TechStart' }, mockDeps)

      expect(result.success).toBe(false)
    })
  })

  describe('prompt building', () => {
    it('should include transparent background in prompt when enabled', async () => {
      await handleGenerateLogo(
        {
          businessName: 'TechStart',
          transparentBackground: true,
        },
        mockDeps
      )

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).toContain('transparent background')
    })

    it('should NOT include transparent background in prompt when disabled', async () => {
      await handleGenerateLogo(
        {
          businessName: 'TechStart',
          transparentBackground: false,
        },
        mockDeps
      )

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).not.toContain('transparent background')
    })

    it('should include business description in prompt when provided', async () => {
      await handleGenerateLogo(
        {
          businessName: 'TechStart',
          businessDescription: 'A technology startup focused on AI',
        },
        mockDeps
      )

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).toContain('A technology startup focused on AI')
    })
  })

  describe('parameter normalization', () => {
    it('should accept snake_case parameters and normalize to camelCase', async () => {
      const result = await handleGenerateLogo(
        {
          business_name: 'TechStart',
          primary_color: '#3B82F6',
          icon_only: true,
        },
        mockDeps
      )

      expect(result.success).toBe(true)
      expect(mockGeminiClient.generateImage).toHaveBeenCalledTimes(1)

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).toContain('TechStart')
      expect(generateCall[0].prompt).toContain('#3B82F6')
      expect(generateCall[0].prompt).toContain('WITHOUT any text')
    })

    it('should prefer camelCase over snake_case when both provided', async () => {
      const result = await handleGenerateLogo(
        {
          businessName: 'CorrectName',
          business_name: 'WrongName',
        },
        mockDeps
      )

      expect(result.success).toBe(true)

      const generateCall = mockGeminiClient.generateImage.mock.calls[0]
      expect(generateCall[0].prompt).toContain('CorrectName')
      expect(generateCall[0].prompt).not.toContain('WrongName')
    })
  })
})

describe('createDefaultDeps', () => {
  it('should create default dependencies with imageProcessor', () => {
    const deps = createDefaultDeps()

    expect(deps.logger).toBeDefined()
    expect(deps.fileManager).toBeDefined()
    expect(deps.responseBuilder).toBeDefined()
    expect(deps.securityManager).toBeDefined()
    expect(deps.imageProcessor).toBeDefined()
    expect(deps.geminiClient).toBeUndefined() // Lazy-loaded
  })
})
