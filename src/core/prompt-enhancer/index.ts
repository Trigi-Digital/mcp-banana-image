/**
 * Prompt Enhancer Module
 *
 * Provides intelligent prompt enhancement for image generation using AI.
 * Transforms simple user prompts into detailed, professional-quality prompts.
 *
 * Public exports only - NO implementation logic in this file.
 */

export type {
  FeatureFlags,
  PlatformDetectionResult,
  PromptEnhancer,
  PromptEnhancerResult,
} from './types'

export { createPromptEnhancer } from './prompt-enhancer'
export { detectPlatform } from './platform-detector'
