/**
 * Generate Character Set Tool
 *
 * This module contains the tool definition exports for generate_character_set.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/generate-character-set
 */

// Export schema and types for use by other modules
export {
  generateCharacterSetSchema,
  PERFORMANCE_GUARDS,
  type GenerateCharacterSetInput,
  type GenerateCharacterSetRawInput,
} from './schema'

// Export handler and dependencies for external use
export {
  handleGenerateCharacterSet,
  createDefaultDeps,
  type GenerateCharacterSetDeps,
} from './handler'

// Export tool-specific types
export type {
  PerformanceGuards,
  CharacterStyle,
  CharacterPose,
  CharacterExpression,
  OutputFormat,
  AspectRatio,
  OutputSize,
  OutputMode,
  GeneratedImage,
  CharacterSetMetadata,
  CharacterSetResponse,
  PreviewResponse,
  CharacterSetErrorCode,
} from './types'

// Export constants for external use
export {
  SUPPORTED_POSES,
  SUPPORTED_EXPRESSIONS,
  STYLE_PROMPTS,
  POSE_PROMPTS,
  EXPRESSION_PROMPTS,
} from './constants'

// Export helpers for testing
export {
  normalizeParams,
  sanitizeFilename,
  validateReferenceImage,
  formatBytes,
  buildCharacterPrompt,
  buildPosePrompt,
  buildExpressionPrompt,
  detectCharacterArchetype,
  inferStyle,
  allocateTimeoutBudget,
  generateFilenames,
  combineResults,
  detectInconsistency,
  withSharp,
  createSpriteSheet,
  analyzeTextOnlyResponse,
  PARAMETER_ALIASES,
} from './helpers'
