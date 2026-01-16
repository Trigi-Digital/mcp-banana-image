/**
 * Generate UGC Tool Types
 *
 * Type definitions specific to the generate_ugc tool for user-generated content style images.
 *
 * @module tools/generate-ugc/types
 */

import type { UGC_MOODS, UGC_SCENARIOS, UGC_SETTINGS } from './schema'

/**
 * UGC scenario type (7 scenarios)
 */
export type UgcScenario = (typeof UGC_SCENARIOS)[number]

/**
 * UGC setting/location type (10 settings)
 */
export type UgcSetting = (typeof UGC_SETTINGS)[number]

/**
 * UGC mood type (7 moods)
 */
export type UgcMood = (typeof UGC_MOODS)[number]

/**
 * Platform settings for aspect ratio (reused from social-media when platform is specified)
 */
export interface PlatformAspectRatio {
  /** Aspect ratio for the platform */
  aspectRatio: string
}

/**
 * UGC style configuration for prompt building
 */
export interface UgcStyleConfig {
  /** Scenario-specific prompt enhancements */
  scenarioPrompts: string[]
  /** Setting-specific prompt enhancements */
  settingPrompts: string[]
  /** Mood-specific prompt enhancements */
  moodPrompts: string[]
  /** Base UGC authenticity prompts */
  authenticityPrompts: string[]
}
