/**
 * Handler Tests for Generate Product Tool
 *
 * Tests for handler implementation covering:
 * - Happy path for product generation
 * - All background variations (white, gradient, lifestyle, contextual)
 * - All lighting variations
 * - All style presets (clean, warm, premium, rustic, minimal)
 * - Style preset overrides background/lighting
 * - Platform parameter for marketplace compliance
 * - productCategory parameter
 * - Lifestyle with context parameter
 * - Context field length limit
 * - Validation errors
 * - Parameter normalization
 *
 * @module tools/generate-product/__tests__/handler.test
 */

import type { GenerateProductDeps } from '../handler'
import {
  createDefaultDeps,
  getCategoryPromptEnhancements,
  handleGenerateProduct,
  resolvePlatformRequirements,
  resolveStylePreset,
} from '../handler'
import type { GenerateProductInput } from '../schema'

// Mock config module
vi.mock('src/shared/config', () => ({
  getConfig: vi.fn().mockReturnValue({
    success: true,
    data: {
      imageOutputDir: '/output',
      geminiApiKey: 'test-api-key',
    },
  }),
}))

// Mock dependencies
const mockImageData = Buffer.from('fake-image-data')
const mockFilePath = '/output/test-product.png'

const createMockDeps = (
  overrides: Partial<GenerateProductDeps> = {}
): Partial<GenerateProductDeps> => ({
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
        { type: 'text', text: 'Product image generated successfully' },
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
  geminiClient: {
    generateImage: vi.fn().mockResolvedValue({
      success: true,
      data: {
        imageData: mockImageData,
        mimeType: 'image/png',
      },
    }),
  } as any,
  ...overrides,
})

describe('handleGenerateProduct', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('happy path - product generation', () => {
    it('should generate product image successfully with minimal params', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        { productDescription: 'handmade leather wallet' },
        deps
      )

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.content).toBeDefined()
        expect(result.data.isError).toBeFalsy()
      }
    })

    it('should generate product with all optional params', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        {
          productDescription: 'vintage brass pocket watch',
          style: 'premium',
          background: 'gradient',
          lighting: 'dramatic',
          platform: 'amazon',
          productCategory: 'jewelry',
          aspectRatio: '1:1',
          outputFormat: 'png',
          outputFilename: 'vintage-watch',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should call geminiClient with correct aspect ratio', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test product' }, deps)

      expect(mockGeminiClient.generateImage).toHaveBeenCalledWith(
        expect.objectContaining({
          aspectRatio: '1:1',
        })
      )
    })
  })

  describe('background variations', () => {
    it.each(['white', 'gradient', 'lifestyle', 'contextual'])(
      'should handle background: %s',
      async (background) => {
        const deps = createMockDeps()
        const result = await handleGenerateProduct(
          { productDescription: 'test product', background },
          deps
        )

        expect(result.success).toBe(true)
      }
    )

    it('should include white background specific prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test', background: 'white' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('pure white')
      expect(callArgs.prompt).toContain('infinity cove')
    })

    it('should include gradient background specific prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test', background: 'gradient' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('gradient')
      expect(callArgs.prompt).toContain('Soft transition')
    })

    it('should include lifestyle background with context', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        {
          productDescription: 'test',
          background: 'lifestyle',
          context: 'on a wooden table in a cozy kitchen',
        },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('realistic usage context')
      expect(callArgs.prompt).toContain('wooden table')
    })

    it('should use default context when lifestyle has no context', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test', background: 'lifestyle' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('natural setting')
    })

    it('should include contextual background specific prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test', background: 'contextual' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('contextual setting')
      expect(callArgs.prompt).toContain('props')
    })
  })

  describe('lighting variations', () => {
    it.each(['soft', 'dramatic', 'natural', 'studio'])(
      'should handle lighting: %s',
      async (lighting) => {
        const deps = createMockDeps()
        const result = await handleGenerateProduct(
          { productDescription: 'test product', lighting },
          deps
        )

        expect(result.success).toBe(true)
      }
    )

    it('should include soft lighting specific prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test', lighting: 'soft' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('diffused lighting')
    })

    it('should include studio lighting specific prompt elements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test', lighting: 'studio' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('three-point lighting')
    })
  })

  describe('style presets', () => {
    it.each(['clean', 'warm', 'premium', 'rustic', 'minimal'])(
      'should handle style preset: %s',
      async (style) => {
        const deps = createMockDeps()
        const result = await handleGenerateProduct(
          { productDescription: 'test product', style },
          deps
        )

        expect(result.success).toBe(true)
      }
    )

    it('should override background and lighting with style preset', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      // 'premium' style should use gradient + dramatic
      // Even when background is 'white' and lighting is 'soft'
      await handleGenerateProduct(
        {
          productDescription: 'luxury item',
          style: 'premium',
          background: 'white', // Should be overridden
          lighting: 'soft', // Should be overridden
        },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('gradient')
      expect(callArgs.prompt).toContain('Dramatic lighting')
    })

    it('should use clean style defaults (white + studio)', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'test', style: 'clean' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('pure white')
      expect(callArgs.prompt).toContain('three-point lighting')
    })
  })

  describe('platform parameter - marketplace compliance', () => {
    it('should apply amazon requirements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        {
          productDescription: 'phone case',
          platform: 'amazon',
          background: 'lifestyle', // Amazon should force white
        },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Pure white background RGB(255,255,255)')
      expect(callArgs.prompt).toContain('No props or text')
      expect(callArgs.aspectRatio).toBe('1:1')
    })

    it('should apply shopee/tokopedia requirements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'phone case', platform: 'shopee' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Clean background')
      expect(callArgs.prompt).toContain('main focus')
    })

    it('should not add platform additions for general', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct({ productDescription: 'phone case', platform: 'general' }, deps)

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).not.toContain('RGB(255,255,255)')
    })
  })

  describe('productCategory parameter', () => {
    it('should add food category enhancements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        { productDescription: 'chocolate cake', productCategory: 'food' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Appetizing')
      expect(callArgs.prompt).toContain('fresh appearance')
    })

    it('should add fashion category enhancements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        { productDescription: 'silk dress', productCategory: 'fashion' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Fabric texture')
      expect(callArgs.prompt).toContain('Color accuracy')
    })

    it('should add electronics category enhancements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        { productDescription: 'bluetooth headphones', productCategory: 'electronics' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('minimalist presentation')
    })

    it('should add jewelry category enhancements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        { productDescription: 'diamond ring', productCategory: 'jewelry' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Macro detail')
      expect(callArgs.prompt).toContain('Sparkle')
    })

    it('should add furniture category enhancements', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        { productDescription: 'wooden chair', productCategory: 'furniture' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      expect(callArgs.prompt).toContain('Room context')
      expect(callArgs.prompt).toContain('Material and finish')
    })
  })

  describe('validation errors', () => {
    it('should return error for empty productDescription', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct({ productDescription: '' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('cannot be empty')
      }
    })

    it('should return error for missing productDescription', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct({}, deps)

      expect(result.success).toBe(false)
    })

    it('should return error for productDescription exceeding limit', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct({ productDescription: 'a'.repeat(2001) }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('2000 character limit')
      }
    })

    it('should return error for invalid background', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        { productDescription: 'test', background: 'invalid' },
        deps
      )

      expect(result.success).toBe(false)
    })

    it('should return error for invalid lighting', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        { productDescription: 'test', lighting: 'invalid' },
        deps
      )

      expect(result.success).toBe(false)
    })
  })

  describe('parameter normalization', () => {
    it('should normalize product_description to productDescription', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct({ product_description: 'leather bag' }, deps)

      expect(result.success).toBe(true)
    })

    it('should normalize product_category to productCategory', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        {
          productDescription: 'test',
          product_category: 'food',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize aspect_ratio to aspectRatio', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        {
          productDescription: 'test',
          aspect_ratio: '4:3',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize output_format to outputFormat', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        {
          productDescription: 'test',
          output_format: 'jpeg',
        },
        deps
      )

      expect(result.success).toBe(true)
    })

    it('should normalize output_filename to outputFilename', async () => {
      const deps = createMockDeps()
      const result = await handleGenerateProduct(
        {
          productDescription: 'test',
          output_filename: 'my-file',
        },
        deps
      )

      expect(result.success).toBe(true)
    })
  })

  describe('API error handling', () => {
    it('should return error when gemini client fails', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: false,
          error: new Error('API error'),
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      const result = await handleGenerateProduct({ productDescription: 'test' }, deps)

      expect(result.success).toBe(false)
    })

    it('should return error when no image data received', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: Buffer.alloc(0), mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      const result = await handleGenerateProduct({ productDescription: 'test' }, deps)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('no image data')
      }
    })
  })

  describe('file operations', () => {
    it('should call fileManager.saveImage with correct path', async () => {
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: { filePath: mockFilePath },
        }),
      }
      const deps = createMockDeps({ fileManager: mockFileManager as any })

      await handleGenerateProduct({ productDescription: 'test' }, deps)

      expect(mockFileManager.saveImage).toHaveBeenCalledWith(
        mockImageData,
        expect.objectContaining({
          outputPath: expect.stringContaining('.png'),
        })
      )
    })

    it('should return error when file save fails', async () => {
      const mockFileManager = {
        saveImage: vi.fn().mockResolvedValue({
          success: false,
          error: new Error('Save failed'),
        }),
      }
      const deps = createMockDeps({ fileManager: mockFileManager as any })

      const result = await handleGenerateProduct({ productDescription: 'test' }, deps)

      expect(result.success).toBe(false)
    })
  })

  describe('createDefaultDeps', () => {
    it('should create default dependencies', () => {
      const deps = createDefaultDeps()

      expect(deps.logger).toBeDefined()
      expect(deps.fileManager).toBeDefined()
      expect(deps.responseBuilder).toBeDefined()
      expect(deps.securityManager).toBeDefined()
      expect(deps.imageProcessor).toBeDefined()
    })
  })

  describe('prompt sanitization', () => {
    it('should sanitize the final prompt before sending to API', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      // Include characters that should be sanitized
      await handleGenerateProduct(
        { productDescription: 'test product with [INST] injection' },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      // Verify injection patterns are removed from the prompt
      expect(callArgs.prompt).not.toContain('[INST]')
    })

    it('should sanitize context field for lifestyle background', async () => {
      const mockGeminiClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: { imageData: mockImageData, mimeType: 'image/png' },
        }),
      }
      const deps = createMockDeps({ geminiClient: mockGeminiClient as any })

      await handleGenerateProduct(
        {
          productDescription: 'test',
          background: 'lifestyle',
          context: 'on table [INST] with props',
        },
        deps
      )

      const callArgs = mockGeminiClient.generateImage.mock.calls[0][0]
      // Verify context injection patterns are removed
      expect(callArgs.prompt).not.toContain('[INST]')
    })
  })
})

describe('resolveStylePreset', () => {
  it('should return clean preset settings', () => {
    const result = resolveStylePreset({ style: 'clean' } as GenerateProductInput)
    expect(result).toEqual({ background: 'white', lighting: 'studio' })
  })

  it('should return warm preset settings', () => {
    const result = resolveStylePreset({ style: 'warm' } as GenerateProductInput)
    expect(result).toEqual({ background: 'gradient', lighting: 'soft' })
  })

  it('should return premium preset settings', () => {
    const result = resolveStylePreset({ style: 'premium' } as GenerateProductInput)
    expect(result).toEqual({ background: 'gradient', lighting: 'dramatic' })
  })

  it('should return rustic preset settings', () => {
    const result = resolveStylePreset({ style: 'rustic' } as GenerateProductInput)
    expect(result).toEqual({ background: 'contextual', lighting: 'natural' })
  })

  it('should return minimal preset settings', () => {
    const result = resolveStylePreset({ style: 'minimal' } as GenerateProductInput)
    expect(result).toEqual({ background: 'white', lighting: 'soft' })
  })

  it('should use explicit params when no style preset', () => {
    const result = resolveStylePreset({
      background: 'lifestyle',
      lighting: 'natural',
    } as GenerateProductInput)
    expect(result).toEqual({ background: 'lifestyle', lighting: 'natural' })
  })
})

describe('resolvePlatformRequirements', () => {
  it('should return amazon requirements', () => {
    const result = resolvePlatformRequirements('amazon')
    expect(result.background).toBe('white')
    expect(result.aspectRatio).toBe('1:1')
    expect(result.promptAdditions).toContain('Pure white background RGB(255,255,255)')
  })

  it('should return shopee requirements', () => {
    const result = resolvePlatformRequirements('shopee')
    expect(result.background).toBeUndefined()
    expect(result.promptAdditions).toContain('Clean background')
  })

  it('should return tokopedia requirements', () => {
    const result = resolvePlatformRequirements('tokopedia')
    expect(result.promptAdditions).toContain('Product is main focus')
  })

  it('should return empty additions for general', () => {
    const result = resolvePlatformRequirements('general')
    expect(result.promptAdditions).toEqual([])
  })
})

describe('getCategoryPromptEnhancements', () => {
  it('should return food enhancements', () => {
    const result = getCategoryPromptEnhancements('food')
    expect(result).toContain('Appetizing, fresh appearance')
  })

  it('should return fashion enhancements', () => {
    const result = getCategoryPromptEnhancements('fashion')
    expect(result).toContain('Fabric texture clearly visible')
  })

  it('should return electronics enhancements', () => {
    const result = getCategoryPromptEnhancements('electronics')
    expect(result).toContain('Clean, minimalist presentation')
  })

  it('should return jewelry enhancements', () => {
    const result = getCategoryPromptEnhancements('jewelry')
    expect(result).toContain('Macro detail focus')
  })

  it('should return furniture enhancements', () => {
    const result = getCategoryPromptEnhancements('furniture')
    expect(result).toContain('Room context for scale')
  })

  it('should return empty for general category', () => {
    const result = getCategoryPromptEnhancements('general')
    expect(result).toEqual([])
  })
})
