/**
 * Prompt Enhancer Implementation
 *
 * Uses Gemini 2.0 Flash to generate optimized prompts for image generation.
 * Applies best practices and feature perspectives through intelligent selection.
 *
 * Migrated from src/business/structuredPromptGenerator.ts
 */

import * as crypto from 'node:crypto'
import type { TextProvider } from 'src/core/providers/gemini/gemini-text'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import { Err, GeminiAPIError, Ok } from 'src/shared/result-types'
import { sanitizePrompt } from 'src/shared/security'
import { detectPlatform } from './platform-detector'
import { IMAGE_EDITING_CONTEXT, SYSTEM_PROMPT } from './templates'
import type { PromptEnhancer, PromptEnhancerOptions, PromptEnhancerResult } from './types'

/**
 * Implementation of PromptEnhancer using Gemini 2.0 Flash
 */
class PromptEnhancerImpl implements PromptEnhancer {
  private readonly logger: Logger

  constructor(
    private readonly textClient: TextProvider,
    logger?: Logger
  ) {
    this.logger = logger ?? createLogger()
  }

  async enhance(
    userPrompt: string,
    options: PromptEnhancerOptions = {}
  ): Promise<Result<PromptEnhancerResult, Error>> {
    const correlationId = crypto.randomUUID()

    // AC2: Skip enhancement if skipPromptEnhancement is true
    if (options.skipPromptEnhancement) {
      return Ok({
        originalPrompt: userPrompt,
        enhancedPrompt: userPrompt,
        selectedPractices: [],
      })
    }

    // Validate input
    if (!userPrompt || userPrompt.trim().length === 0) {
      return Err(
        new GeminiAPIError(
          'Prompt enhancement failed: empty prompt provided. Provide a non-empty prompt.'
        )
      )
    }

    // H3 Fix: Sanitize prompt before sending to AI (defense-in-depth)
    const sanitizedUserPrompt = sanitizePrompt(userPrompt)

    // AC4: Detect platform for auto-optimization
    const platformResult = detectPlatform(sanitizedUserPrompt)

    try {
      // Build complete prompt with system instruction and meta-prompt
      const completePrompt = this.buildCompletePrompt(
        sanitizedUserPrompt,
        options.features ?? {},
        !!options.inputImageData,
        options.purpose,
        platformResult?.styleSuggestion
      )

      // Combine system prompts for image editing mode
      const systemInstruction = options.inputImageData
        ? SYSTEM_PROMPT + IMAGE_EDITING_CONTEXT
        : SYSTEM_PROMPT

      // Generate enhanced prompt using Gemini 2.0 Flash
      const config = {
        temperature: 0.7,
        maxTokens: 2000,
        systemInstruction,
        ...(options.inputImageData && { inputImage: options.inputImageData }),
      }

      const result = await this.textClient.generateText(completePrompt, config)

      if (!result.success) {
        // AC5: Graceful fallback - return original prompt on API error
        // H2 Fix: Log with correlationId using structured logger
        this.logger.warn(
          'PromptEnhancer',
          `[${correlationId}] Enhancement failed, using fallback`,
          {
            error: result.error.message,
            correlationId,
          }
        )

        return Ok({
          originalPrompt: userPrompt,
          enhancedPrompt: userPrompt,
          selectedPractices: ['Fallback - Original prompt used'],
          ...(platformResult && {
            detectedPlatform: platformResult.platform,
            suggestedAspectRatio: platformResult.aspectRatio,
          }),
        })
      }

      // Extract selected practices from the response
      const selectedPractices = this.inferSelectedPractices(result.data, options.features ?? {})

      return Ok({
        originalPrompt: userPrompt,
        enhancedPrompt: result.data,
        selectedPractices,
        ...(platformResult && {
          detectedPlatform: platformResult.platform,
          suggestedAspectRatio: platformResult.aspectRatio,
        }),
      })
    } catch (error) {
      // AC5: Graceful fallback - return original prompt on any error
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'

      // H2 Fix: Log warning with correlationId using structured logger
      this.logger.warn('PromptEnhancer', `[${correlationId}] Enhancement failed, using fallback`, {
        error: errorMessage,
        correlationId,
      })

      return Ok({
        originalPrompt: userPrompt,
        enhancedPrompt: userPrompt,
        selectedPractices: ['Fallback - Original prompt used'],
        ...(platformResult && {
          detectedPlatform: platformResult.platform,
          suggestedAspectRatio: platformResult.aspectRatio,
        }),
      })
    }
  }

  /**
   * Build complete prompt with all optimization context
   */
  private buildCompletePrompt(
    userPrompt: string,
    features: NonNullable<PromptEnhancerOptions['features']>,
    hasInputImage: boolean,
    purpose?: string,
    platformStyle?: string
  ): string {
    const featureContext = this.buildEnhancedFeatureContext(features)

    // Add image editing context if an input image is provided
    const imageEditingInstruction = hasInputImage
      ? `\nNOTE: An input image has been provided. Focus on preserving its original characteristics while applying the requested modifications. Maintain consistency with the source image's style, colors, and atmosphere.\n`
      : ''

    // Add purpose context if provided
    const purposeContext = purpose
      ? `\nINTENDED USE: ${purpose}\nTailor the visual style, quality level, and details to match this purpose.\n`
      : ''

    // Add platform style context if detected
    const platformContext = platformStyle
      ? `\nPLATFORM STYLE: ${platformStyle}\nOptimize the visual approach for this platform's best practices.\n`
      : ''

    return `Transform this image generation request into a detailed, vivid prompt that will produce high-quality results:

"${userPrompt}"
${imageEditingInstruction}
${purposeContext}
${platformContext}
${featureContext}

Consider these aspects as you enhance the prompt:
- Visual details: textures, lighting, colors, materials, composition
- Spatial relationships and scale between elements
- Artistic or photographic style that fits the subject
- Emotional tone and atmosphere
- Technical specifications if relevant (lens type, camera angle, etc.)

Create a natural, flowing description that brings the scene to life. Focus on what should be present rather than what should be absent.

Example of a well-enhanced prompt:
Input: "A happy dog in a park"
Enhanced: "Golden retriever mid-leap catching a red frisbee, ears flying, tongue out in joy, in a sunlit urban park. Soft morning light filtering through oak trees creates dappled shadows on emerald grass. Background shows families on picnic blankets, slightly out of focus. Shot from low angle emphasizing the dog's athletic movement, with motion blur on the paws suggesting speed."

Now transform the user's request with similar attention to detail and creative enhancement.`
  }

  /**
   * Build enhanced feature context based on flags with explicit requirements
   */
  private buildEnhancedFeatureContext(
    features: NonNullable<PromptEnhancerOptions['features']>
  ): string {
    const requirements: string[] = []

    if (features.maintainCharacterConsistency) {
      requirements.push(
        'Character consistency is CRITICAL - MUST include distinctive character features: This character needs at least 3 recognizable visual markers that would identify them across different scenes. Include specific details like "distinctive scar", "signature clothing item", "unique hairstyle", or "characteristic accessory". Use words like "signature", "distinctive", "always wears/has" to emphasize these consistent features.'
      )
    }

    if (features.blendImages) {
      requirements.push(
        'MUST describe seamless integration: Multiple visual elements need to blend naturally. Use spatial relationship terms like "seamlessly blending", "harmoniously composed", "naturally integrated". Clearly describe foreground (X% of frame), midground, and background elements with their relative scales and how they interact within the composition.'
      )
    }

    if (features.useWorldKnowledge) {
      requirements.push(
        'Apply accurate real-world knowledge - MUST incorporate authentic details: Apply accurate real-world knowledge about cultures, locations, or historical elements. Use specific terminology like "traditional [culture] style", "authentic [location] architecture", "typical of [region]", "historically accurate [period]". Be precise about cultural elements, geographical features, and factual details.'
      )
    }

    if (requirements.length > 0) {
      return `\nMANDATORY REQUIREMENTS - These MUST be clearly reflected in your enhanced prompt:\n\n${requirements.join('\n\n')}\n`
    }

    return ''
  }

  /**
   * Infer which best practices were selected based on the generated prompt
   */
  private inferSelectedPractices(
    enhancedPrompt: string,
    features: NonNullable<PromptEnhancerOptions['features']>
  ): string[] {
    const selected: string[] = []
    const promptLower = enhancedPrompt.toLowerCase()

    // Check for detailed visual descriptions
    if (
      promptLower.includes('lighting') ||
      promptLower.includes('texture') ||
      promptLower.includes('atmosphere') ||
      promptLower.includes('shadow') ||
      promptLower.includes('material')
    ) {
      selected.push('Hyper-Specific Details')
    }

    // Check for character consistency markers
    if (
      features.maintainCharacterConsistency ||
      promptLower.includes('distinctive') ||
      promptLower.includes('signature') ||
      promptLower.includes('characteristic') ||
      promptLower.includes('always wears') ||
      promptLower.includes('always has')
    ) {
      selected.push('Character Consistency')
    }

    // Check for multi-element blending
    if (
      features.blendImages ||
      promptLower.includes('seamlessly') ||
      promptLower.includes('harmoniously') ||
      promptLower.includes('naturally integrated') ||
      promptLower.includes('foreground') ||
      promptLower.includes('midground') ||
      promptLower.includes('background')
    ) {
      selected.push('Compositional Integration')
    }

    // Check for world knowledge application
    if (
      features.useWorldKnowledge ||
      promptLower.includes('authentic') ||
      promptLower.includes('traditional') ||
      promptLower.includes('typical of') ||
      promptLower.includes('historically accurate') ||
      promptLower.includes('culturally')
    ) {
      selected.push('Real-World Accuracy')
    }

    // Check for photographic/artistic terminology
    if (
      promptLower.includes('lens') ||
      promptLower.includes('aperture') ||
      promptLower.includes('f/') ||
      promptLower.includes('mm ') ||
      promptLower.includes('angle') ||
      promptLower.includes('shot') ||
      promptLower.includes('depth of field')
    ) {
      selected.push('Camera Control Terminology')
    }

    // Check for atmospheric and mood enhancement
    if (
      promptLower.includes('mood') ||
      promptLower.includes('emotion') ||
      promptLower.includes('feeling') ||
      promptLower.includes('ambiance')
    ) {
      selected.push('Atmospheric Enhancement')
    }

    // Ensure we have at least some practices selected
    if (selected.length === 0) {
      selected.push('General Enhancement')
    }

    return selected
  }
}

/**
 * Factory function to create PromptEnhancer
 *
 * @param textClient - Gemini text client for prompt enhancement
 * @param logger - Optional logger instance for structured logging
 * @returns PromptEnhancer instance
 */
export function createPromptEnhancer(textClient: TextProvider, logger?: Logger): PromptEnhancer {
  return new PromptEnhancerImpl(textClient, logger)
}
