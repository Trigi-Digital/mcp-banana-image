/**
 * Prompt Enhancer Types
 *
 * Type definitions for the prompt enhancement module.
 */

import type { Result } from 'src/shared/result-types'

/**
 * Feature flags for image generation that influence prompt enhancement
 */
export interface FeatureFlags {
  /** Maintain character consistency across multiple generations */
  maintainCharacterConsistency?: boolean
  /** Enable multi-image blending composition */
  blendImages?: boolean
  /** Apply real-world knowledge for accuracy */
  useWorldKnowledge?: boolean
  /** Enable Google Search for current information */
  useGoogleSearch?: boolean
}

/**
 * Result of prompt enhancement operation
 */
export interface PromptEnhancerResult {
  /** Original user prompt before enhancement */
  originalPrompt: string
  /** Enhanced prompt with professional terminology */
  enhancedPrompt: string
  /** List of practices/techniques applied during enhancement */
  selectedPractices: string[]
  /** Detected platform if any (e.g., "instagram", "linkedin") */
  detectedPlatform?: string
  /** Suggested aspect ratio based on platform detection */
  suggestedAspectRatio?: string
}

/**
 * Platform detection result from analyzing prompt content
 */
export interface PlatformDetectionResult {
  /** Detected platform name (lowercase) */
  platform: string
  /** Optimal aspect ratio for the platform */
  aspectRatio: string
  /** Style suggestion for the platform */
  styleSuggestion: string
}

/**
 * Configuration options for prompt enhancement
 */
export interface PromptEnhancerOptions {
  /** Skip prompt enhancement and return original */
  skipPromptEnhancement?: boolean
  /** Include enhanced prompt in response for transparency */
  showEnhancedPrompt?: boolean
  /** Feature flags for specialized enhancement */
  features?: FeatureFlags
  /** Base64-encoded input image for editing context */
  inputImageData?: string
  /** Intended purpose/use for the image */
  purpose?: string
}

/**
 * Interface for prompt enhancement operations
 */
export interface PromptEnhancer {
  /**
   * Enhance a user prompt with professional terminology and best practices
   *
   * @param userPrompt - Original user prompt to enhance
   * @param options - Enhancement configuration options
   * @returns Result containing enhanced prompt or original on error/skip
   */
  enhance(
    userPrompt: string,
    options?: PromptEnhancerOptions
  ): Promise<Result<PromptEnhancerResult, Error>>
}
