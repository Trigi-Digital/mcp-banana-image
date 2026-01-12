/**
 * Style Transfer Tool
 *
 * This module contains the tool definition exports for style_transfer.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/style-transfer
 */

// Export schema and types for use by other modules
export {
  styleTransferSchema,
  PERFORMANCE_GUARDS,
  type StyleTransferInput,
  type StyleTransferRawInput,
} from './schema'

// Export handler and dependencies for external use
export {
  handleStyleTransfer,
  createDefaultDeps,
  type StyleTransferDeps,
} from './handler'

// Export tool-specific types
export type {
  PerformanceGuards,
  StyleAspect,
  PreserveElement,
  OutputFormat,
  AspectRatio,
  OutputSize,
  StyleComplexity,
  StyleStrengthRange,
  StyleAnalysisResponse,
  StyleTransferMetadata,
  StyleTransferResponse,
  StyleTransferErrorCode,
} from './types'

// Export constants for external use
export {
  STYLE_ASPECTS,
  PRESERVE_ELEMENTS,
  STYLE_ASPECT_PROMPTS,
  PRESERVE_ELEMENT_PROMPTS,
  STYLE_STRENGTH_PROMPTS,
  STYLE_STRENGTH_RANGES,
  PARAMETER_ALIASES,
  STYLE_TRANSFER_PROMPT_TEMPLATE,
  STYLE_ANALYSIS_PROMPT,
} from './constants'

// Export helpers for testing
export {
  normalizeParams,
  sanitizeFilename,
  formatBytes,
  getStrengthRange,
  getStrengthPrompt,
  buildStyleAspectsClause,
  buildPreserveElementsClause,
  buildTextToImagePrompt,
  buildImageToImagePrompt,
  buildMultiStylePrompt,
  validateStyleImage,
  validateContentImage,
  loadStyleImages,
  withSharp,
  delay,
  withRetry,
  analyzeTextOnlyResponse,
  parseStyleAnalysisResponse,
  getStyleAnalysisPrompt,
  calculateTimeout,
  generateOutputFilename,
} from './helpers'
