/**
 * Handler Tests for Generate UGC Tool
 *
 * Tests the handleGenerateUgc function with mocked dependencies.
 *
 * @module tools/generate-ugc/__tests__/handler.test
 */

import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { Result } from 'src/shared/result-types'
import type { BaseError } from 'src/shared/result-types'
import { type GenerateUgcDeps, handleGenerateUgc } from '../handler'

// Mock dependencies
const createMockDeps = (overrides: Partial<GenerateUgcDeps> = {}): GenerateUgcDeps => {
  const mockImageData = Buffer.from('mock-image-data')

  return {
    logger: {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    } as any,
    fileManager: {
      saveImage: vi.fn().mockResolvedValue({
        success: true,
        data: { filePath: '/output/ugc-test-lifestyle-1234567890.png' },
      }),
    } as any,
    responseBuilder: {
      buildSuccess: vi.fn().mockResolvedValue({
        content: [
          { type: 'text', text: 'UGC image generated successfully' },
          { type: 'image', data: 'base64data', mimeType: 'image/png' },
        ],
        isError: false,
      }),
      buildError: vi.fn(),
    } as any,
    securityManager: {
      sanitizeFilePath: vi.fn().mockReturnValue({
        success: true,
        data: '/output/ugc-test-lifestyle-1234567890.png',
      }),
    } as any,
    imageProcessor: {
      process: vi.fn(),
    } as any,
    geminiClient: {
      generateImage: vi.fn().mockResolvedValue({
        success: true,
        data: { imageData: mockImageData },
      }),
    } as any,
    ...overrides,
  }
}

// Mock getConfig
vi.mock('src/shared/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    success: true,
    data: {
      imageOutputDir: '/output',
      geminiApiKey: 'test-key',
    },
  }),
}))

// Mock deprecation handler
vi.mock('src/tools/shared/deprecation-handler', () => ({
  checkDeprecations: vi.fn(),
  mapDeprecatedParams: vi.fn((_, params) => params),
}))

describe('handleGenerateUgc', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('successful generation', () => {
    it('should generate UGC image with minimal input', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc(
        { description: 'Person enjoying morning coffee' },
        deps
      )

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBeDefined()
        expect((result.data as any).isError).toBe(false)
      }
      expect(deps.geminiClient?.generateImage).toHaveBeenCalled()
      expect(deps.fileManager.saveImage).toHaveBeenCalled()
      expect(deps.responseBuilder.buildSuccess).toHaveBeenCalled()
    })

    it('should generate UGC image with all parameters', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc(
        {
          description: 'Person unboxing new gadget',
          scenario: 'unboxing',
          productInScene: 'Wireless earbuds',
          setting: 'home',
          mood: 'excited',
          demographicHints: 'Young adult, tech enthusiast',
          platform: 'instagram-post',
          outputFormat: 'jpeg',
          outputFilename: 'unboxing-ugc',
        },
        deps
      )

      expect(result.success).toBe(true)
      expect(deps.geminiClient?.generateImage).toHaveBeenCalled()

      // Verify the prompt contains expected elements
      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.prompt).toContain('unboxing')
      expect(generateCall.prompt).toContain('Wireless earbuds')
      expect(generateCall.aspectRatio).toBe('1:1') // instagram-post aspect ratio
    })

    it('should apply default aspect ratio when no platform specified', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Test content' }, deps)

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.aspectRatio).toBe('1:1')
    })

    it('should apply platform-specific aspect ratio', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Test content', platform: 'tiktok' }, deps)

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.aspectRatio).toBe('9:16')
    })

    it('should apply youtube thumbnail aspect ratio', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Test content', platform: 'youtube-thumbnail' }, deps)

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.aspectRatio).toBe('16:9')
    })
  })

  describe('scenario handling', () => {
    it.each([
      'unboxing',
      'lifestyle',
      'review',
      'testimonial',
      'haul',
      'tutorial',
      'first-impression',
    ] as const)('should handle %s scenario', async (scenario) => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: 'Test content', scenario }, deps)

      expect(result.success).toBe(true)
      // Verify that gemini was called (scenario-specific prompts are applied)
      expect(deps.geminiClient?.generateImage).toHaveBeenCalled()
    })

    it('should default to lifestyle scenario when not specified', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Test content' }, deps)

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      // Lifestyle scenario includes "everyday moment" prompt
      expect(generateCall.prompt.toLowerCase()).toContain('everyday moment')
    })
  })

  describe('setting handling', () => {
    it.each([
      'home',
      'outdoor',
      'cafe',
      'gym',
      'office',
      'kitchen',
      'bedroom',
      'street',
      'park',
      'restaurant',
    ] as const)('should handle %s setting', async (setting) => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: 'Test content', setting }, deps)

      expect(result.success).toBe(true)
    })
  })

  describe('mood handling', () => {
    it.each([
      'casual',
      'excited',
      'satisfied',
      'candid',
      'authentic',
      'genuine',
      'relaxed',
    ] as const)('should handle %s mood', async (mood) => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: 'Test content', mood }, deps)

      expect(result.success).toBe(true)
    })

    it('should default to authentic mood when not specified', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Test content' }, deps)

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.prompt.toLowerCase()).toContain('authentic')
    })
  })

  describe('product integration', () => {
    it('should include product in prompt when productInScene is provided', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc(
        {
          description: 'Person using headphones',
          productInScene: 'Sony WH-1000XM5 headphones',
        },
        deps
      )

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.prompt).toContain('Sony WH-1000XM5 headphones')
      expect(generateCall.prompt).toContain('Product naturally integrated')
    })

    it('should not include product prompts when productInScene is not provided', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Person relaxing' }, deps)

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.prompt).not.toContain('Product featured:')
    })
  })

  describe('demographic hints', () => {
    it('should include demographic hints in prompt', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc(
        {
          description: 'Person working from home',
          demographicHints: 'Diverse, professional woman',
        },
        deps
      )

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.prompt).toContain('Diverse, professional woman')
      expect(generateCall.prompt).toContain('Diverse and inclusive')
    })
  })

  describe('parameter normalization', () => {
    it('should normalize snake_case to camelCase', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc(
        {
          description: 'Test content',
          product_in_scene: 'Test product',
          demographic_hints: 'Test hints',
          output_format: 'jpeg',
          output_filename: 'test-file',
        } as any,
        deps
      )

      expect(result.success).toBe(true)
      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.prompt).toContain('Test product')
    })
  })

  describe('validation errors', () => {
    it('should return error for empty description', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: '' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('cannot be empty')
      }
    })

    it('should return error for missing description', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({}, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('description is required')
      }
    })

    it('should return error for description exceeding limit', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: 'a'.repeat(2001) }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('2000 character limit')
      }
    })

    it('should return error for invalid scenario', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: 'Test', scenario: 'invalid' }, deps)

      expect(result.success).toBe(false)
    })

    it('should return error for invalid setting', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: 'Test', setting: 'invalid' }, deps)

      expect(result.success).toBe(false)
    })

    it('should return error for invalid mood', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc({ description: 'Test', mood: 'invalid' }, deps)

      expect(result.success).toBe(false)
    })
  })

  describe('API error handling', () => {
    it('should handle API generation failure', async () => {
      const deps = createMockDeps({
        geminiClient: {
          generateImage: vi.fn().mockResolvedValue({
            success: false,
            error: { message: 'API error', code: 'API_ERROR' },
          }),
        } as any,
      })

      const result = await handleGenerateUgc({ description: 'Test content' }, deps)

      expect(result.success).toBe(false)
    })

    it('should handle empty image data from API', async () => {
      const deps = createMockDeps({
        geminiClient: {
          generateImage: vi.fn().mockResolvedValue({
            success: true,
            data: { imageData: Buffer.from('') },
          }),
        } as any,
      })

      const result = await handleGenerateUgc({ description: 'Test content' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image data received')
      }
    })

    it('should handle null image data from API', async () => {
      const deps = createMockDeps({
        geminiClient: {
          generateImage: vi.fn().mockResolvedValue({
            success: true,
            data: { imageData: null },
          }),
        } as any,
      })

      const result = await handleGenerateUgc({ description: 'Test content' }, deps)

      expect(result.success).toBe(false)
    })
  })

  describe('file save handling', () => {
    it('should handle file save failure', async () => {
      const deps = createMockDeps({
        fileManager: {
          saveImage: vi.fn().mockResolvedValue({
            success: false,
            error: { message: 'Save failed', code: 'SAVE_ERROR' },
          }),
        } as any,
      })

      const result = await handleGenerateUgc({ description: 'Test content' }, deps)

      expect(result.success).toBe(false)
    })

    it('should handle path sanitization failure', async () => {
      const deps = createMockDeps({
        securityManager: {
          sanitizeFilePath: vi.fn().mockReturnValue({
            success: false,
            error: { message: 'Invalid path', code: 'PATH_ERROR' },
          }),
        } as any,
      })

      const result = await handleGenerateUgc({ description: 'Test content' }, deps)

      expect(result.success).toBe(false)
    })
  })

  describe('logging', () => {
    it('should log prompt building info', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc(
        {
          description: 'Test content',
          scenario: 'lifestyle',
          setting: 'home',
          mood: 'relaxed',
        },
        deps
      )

      expect(deps.logger.info).toHaveBeenCalledWith(
        'generate-ugc-handler',
        'Building UGC prompt',
        expect.objectContaining({
          description: 'Test content',
          scenario: 'lifestyle',
          setting: 'home',
          mood: 'relaxed',
        })
      )
    })

    it('should log successful generation', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Test content' }, deps)

      expect(deps.logger.info).toHaveBeenCalledWith(
        'generate-ugc-handler',
        'UGC image generated successfully',
        expect.any(Object)
      )
    })
  })

  describe('output format handling', () => {
    it.each(['png', 'jpeg', 'webp'] as const)('should handle %s output format', async (format) => {
      const deps = createMockDeps()
      const result = await handleGenerateUgc(
        { description: 'Test content', outputFormat: format },
        deps
      )

      expect(result.success).toBe(true)
    })
  })

  describe('UGC authenticity prompts', () => {
    it('should include UGC authenticity prompts in generated prompt', async () => {
      const deps = createMockDeps()
      await handleGenerateUgc({ description: 'Test content' }, deps)

      const generateCall = (deps.geminiClient?.generateImage as any).mock.calls[0][0]
      expect(generateCall.prompt).toContain('user-generated content')
      expect(generateCall.prompt).toContain('Smartphone camera')
      expect(generateCall.prompt).toContain('NOT professionally shot')
    })
  })
})
