/**
 * Prompt Enhancer Tests
 *
 * Unit tests for the prompt enhancement module.
 */

import type { TextProvider } from 'src/core/providers/gemini/gemini-text'
import { GeminiAPIError, Ok } from 'src/shared/result-types'
import { createPromptEnhancer } from '../prompt-enhancer'
import type { PromptEnhancer } from '../types'

describe('PromptEnhancer', () => {
  let mockTextClient: TextProvider
  let enhancer: PromptEnhancer

  beforeEach(() => {
    // Create mock text client
    mockTextClient = {
      generateText: vi
        .fn()
        .mockResolvedValue(
          Ok(
            'A majestic golden retriever with flowing fur catches a bright red frisbee mid-leap in a sun-drenched urban park. Soft morning light filters through ancient oak trees, creating dappled shadows on the emerald grass.'
          )
        ),
      validateConnection: vi.fn().mockResolvedValue(Ok(true)),
    }

    enhancer = createPromptEnhancer(mockTextClient)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('Basic Enhancement', () => {
    it('should enhance a simple prompt successfully', async () => {
      const result = await enhancer.enhance('a cat sitting on a couch')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.originalPrompt).toBe('a cat sitting on a couch')
        expect(result.data.enhancedPrompt).toBeTruthy()
        expect(result.data.enhancedPrompt).not.toBe('a cat sitting on a couch')
        expect(result.data.selectedPractices.length).toBeGreaterThan(0)
      }
    })

    it('should call text client with correct parameters', async () => {
      await enhancer.enhance('a dog in the park')

      expect(mockTextClient.generateText).toHaveBeenCalledTimes(1)
      const call = vi.mocked(mockTextClient.generateText).mock.calls[0]
      expect(call).toBeDefined()
      expect(call![0]).toContain('a dog in the park')
      expect(call![1]).toMatchObject({
        temperature: 0.7,
        maxTokens: 2000,
      })
    })
  })

  describe('Enhancement Opt-Out (AC2)', () => {
    it('should return original prompt when skipPromptEnhancement is true', async () => {
      const result = await enhancer.enhance('a simple prompt', {
        skipPromptEnhancement: true,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.originalPrompt).toBe('a simple prompt')
        expect(result.data.enhancedPrompt).toBe('a simple prompt')
        expect(result.data.selectedPractices).toEqual([])
      }

      // Should NOT call the API
      expect(mockTextClient.generateText).not.toHaveBeenCalled()
    })

    it('should not call API when skipping enhancement', async () => {
      await enhancer.enhance('any prompt', { skipPromptEnhancement: true })

      expect(mockTextClient.generateText).not.toHaveBeenCalled()
    })
  })

  describe('Platform Auto-Detection (AC4)', () => {
    it('should detect Instagram post and return aspect ratio', async () => {
      const result = await enhancer.enhance('Create an Instagram post about coffee')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('instagram-post')
        expect(result.data.suggestedAspectRatio).toBe('1:1')
      }
    })

    it('should detect Instagram story and return 9:16 aspect ratio', async () => {
      const result = await enhancer.enhance('Make an Instagram story for my brand')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('instagram-story')
        expect(result.data.suggestedAspectRatio).toBe('9:16')
      }
    })

    it('should detect LinkedIn and return professional aspect ratio', async () => {
      const result = await enhancer.enhance('A LinkedIn banner for my profile')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('linkedin')
        expect(result.data.suggestedAspectRatio).toBe('1.91:1')
      }
    })

    it('should detect Twitter/X platform', async () => {
      const result = await enhancer.enhance('A Twitter header image')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('twitter')
        expect(result.data.suggestedAspectRatio).toBe('16:9')
      }
    })

    it('should detect Pinterest and return vertical aspect ratio', async () => {
      const result = await enhancer.enhance('A Pinterest pin for recipes')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('pinterest')
        expect(result.data.suggestedAspectRatio).toBe('2:3')
      }
    })

    it('should detect TikTok and return mobile aspect ratio', async () => {
      const result = await enhancer.enhance('A TikTok thumbnail')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('tiktok')
        expect(result.data.suggestedAspectRatio).toBe('9:16')
      }
    })

    it('should detect YouTube thumbnail', async () => {
      const result = await enhancer.enhance('A YouTube thumbnail for my video')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('youtube-thumbnail')
        expect(result.data.suggestedAspectRatio).toBe('16:9')
      }
    })

    it('should not detect platform for generic prompts', async () => {
      const result = await enhancer.enhance('A beautiful sunset over mountains')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBeUndefined()
        expect(result.data.suggestedAspectRatio).toBeUndefined()
      }
    })
  })

  describe('Show Enhanced Prompt (AC3)', () => {
    it('should include both original and enhanced prompts in result', async () => {
      const result = await enhancer.enhance('a cat on a couch', {
        showEnhancedPrompt: true,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.originalPrompt).toBe('a cat on a couch')
        expect(result.data.enhancedPrompt).toBeTruthy()
        expect(result.data.selectedPractices).toBeInstanceOf(Array)
      }
    })
  })

  describe('Graceful Fallback (AC5)', () => {
    it('should return original prompt when API call fails', async () => {
      const failingClient: TextProvider = {
        generateText: vi.fn().mockResolvedValue({
          success: false,
          error: new GeminiAPIError('API quota exceeded'),
        }),
        validateConnection: vi.fn().mockResolvedValue(Ok(true)),
      }

      const fallbackEnhancer = createPromptEnhancer(failingClient)
      const result = await fallbackEnhancer.enhance('my simple prompt')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.originalPrompt).toBe('my simple prompt')
        expect(result.data.enhancedPrompt).toBe('my simple prompt')
        expect(result.data.selectedPractices).toContain('Fallback - Original prompt used')
      }
    })

    it('should return original prompt when API throws exception', async () => {
      const throwingClient: TextProvider = {
        generateText: vi.fn().mockRejectedValue(new Error('Network timeout')),
        validateConnection: vi.fn().mockResolvedValue(Ok(true)),
      }

      const fallbackEnhancer = createPromptEnhancer(throwingClient)
      const result = await fallbackEnhancer.enhance('another prompt')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.enhancedPrompt).toBe('another prompt')
        expect(result.data.selectedPractices).toContain('Fallback - Original prompt used')
      }
    })

    it('should still detect platform when falling back', async () => {
      const failingClient: TextProvider = {
        generateText: vi.fn().mockResolvedValue({
          success: false,
          error: new GeminiAPIError('Service unavailable'),
        }),
        validateConnection: vi.fn().mockResolvedValue(Ok(true)),
      }

      const fallbackEnhancer = createPromptEnhancer(failingClient)
      const result = await fallbackEnhancer.enhance('An Instagram post of a sunset')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.detectedPlatform).toBe('instagram-post')
        expect(result.data.suggestedAspectRatio).toBe('1:1')
      }
    })
  })

  describe('Input Validation', () => {
    it('should return error for empty prompt', async () => {
      const result = await enhancer.enhance('')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('empty prompt')
      }
    })

    it('should return error for whitespace-only prompt', async () => {
      const result = await enhancer.enhance('   ')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('empty prompt')
      }
    })
  })

  describe('Feature Flags', () => {
    it('should include character consistency requirements when flag is set', async () => {
      await enhancer.enhance('a superhero', {
        features: { maintainCharacterConsistency: true },
      })

      expect(mockTextClient.generateText).toHaveBeenCalled()
      const prompt = vi.mocked(mockTextClient.generateText).mock.calls[0]![0]
      expect(prompt).toContain('Character consistency is CRITICAL')
    })

    it('should include blend requirements when flag is set', async () => {
      await enhancer.enhance('combine two images', {
        features: { blendImages: true },
      })

      expect(mockTextClient.generateText).toHaveBeenCalled()
      const prompt = vi.mocked(mockTextClient.generateText).mock.calls[0]![0]
      expect(prompt).toContain('seamless integration')
    })

    it('should include world knowledge requirements when flag is set', async () => {
      await enhancer.enhance('traditional japanese temple', {
        features: { useWorldKnowledge: true },
      })

      expect(mockTextClient.generateText).toHaveBeenCalled()
      const prompt = vi.mocked(mockTextClient.generateText).mock.calls[0]![0]
      expect(prompt).toContain('accurate real-world knowledge')
    })
  })

  describe('Image Editing Context', () => {
    it('should include image editing context when inputImageData is provided', async () => {
      await enhancer.enhance('make it brighter', {
        inputImageData:
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      })

      expect(mockTextClient.generateText).toHaveBeenCalled()
      const config = vi.mocked(mockTextClient.generateText).mock.calls[0]![1]
      expect(config?.systemInstruction).toContain('input image has been provided')
      expect(config?.inputImage).toBeTruthy()
    })
  })

  describe('Purpose Context', () => {
    it('should include purpose in prompt when provided', async () => {
      await enhancer.enhance('a product photo', {
        purpose: 'e-commerce website banner',
      })

      expect(mockTextClient.generateText).toHaveBeenCalled()
      const prompt = vi.mocked(mockTextClient.generateText).mock.calls[0]![0]
      expect(prompt).toContain('e-commerce website banner')
    })
  })

  describe('Selected Practices Inference', () => {
    it('should detect hyper-specific details in response', async () => {
      vi.mocked(mockTextClient.generateText).mockResolvedValueOnce(
        Ok('Dramatic side lighting creates deep shadows across the textured surface')
      )

      const result = await enhancer.enhance('a rock')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.selectedPractices).toContain('Hyper-Specific Details')
      }
    })

    it('should detect camera terminology in response', async () => {
      vi.mocked(mockTextClient.generateText).mockResolvedValueOnce(
        Ok('Shot with 85mm lens at f/1.4 creating shallow depth of field')
      )

      const result = await enhancer.enhance('portrait')

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.selectedPractices).toContain('Camera Control Terminology')
      }
    })
  })
})
