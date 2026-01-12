/**
 * Generate Infographic Tool
 *
 * This module contains the tool definition exports for generate_infographic.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/generate-infographic
 */

// Export schema and types for use by other modules
export {
  generateInfographicSchema,
  checkLayoutAspectRatioCompat,
  PERFORMANCE_GUARDS,
  type GenerateInfographicInput,
  type GenerateInfographicRawInput,
} from './schema'

// Export handler and dependencies for external use
export {
  handleGenerateInfographic,
  createDefaultDeps,
  type GenerateInfographicDeps,
} from './handler'

// Export tool-specific types
export type {
  PerformanceGuards,
  InfographicStyle,
  InfographicLayout,
  OutputFormat,
  AspectRatio,
  InfographicMetadata,
  InfographicResponse,
  InfographicErrorCode,
} from './types'

// Export helpers for testing
export {
  normalizeParams,
  buildInfographicPrompt,
  detectContentType,
  isTextHeavyContent,
  analyzeTextOnlyResponse,
  generateOutputFilename,
  PARAMETER_ALIASES,
  STYLE_PROMPTS,
  LAYOUT_PROMPTS,
} from './helpers'
