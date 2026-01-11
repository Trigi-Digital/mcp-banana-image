/**
 * Generate UGC Tool
 *
 * This module contains the tool definition exports for generate_ugc.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/generate-ugc
 */

// Export schema and types for use by other modules
export {
  generateUgcSchema,
  type GenerateUgcInput,
  type GenerateUgcRawInput,
} from './schema'
export {
  UGC_SCENARIOS,
  UGC_SETTINGS,
  UGC_MOODS,
  UGC_AUTHENTICITY_PROMPTS,
  OUTPUT_FORMATS,
} from './schema'

// Export handler and dependencies
export {
  handleGenerateUgc,
  createDefaultDeps,
  type GenerateUgcDeps,
} from './handler'

// Export helper functions (from helpers.ts)
export {
  getScenarioPromptEnhancements,
  getSettingPromptEnhancements,
  getMoodPromptEnhancements,
  buildProductPrompt,
} from './helpers'

// Export tool-specific types
export type { UgcScenario, UgcSetting, UgcMood, UgcStyleConfig, PlatformAspectRatio } from './types'
