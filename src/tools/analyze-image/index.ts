/**
 * Analyze Image Tool
 *
 * This module contains the tool definition exports for analyze_image.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/analyze-image
 */

// Export schema and types for use by other modules
export {
  analyzeImageSchema,
  PERFORMANCE_GUARDS,
  type AnalyzeImageInput,
  type AnalyzeImageRawInput,
} from './schema'

// Export handler and dependencies for external use
export {
  handleAnalyzeImage,
  createDefaultDeps,
  clearAnalysisCache,
  type AnalyzeImageDeps,
} from './handler'

// Export tool-specific types
export type {
  PerformanceGuards,
  AnalysisType,
  ValidatedInput,
  DetailedAnalysisResult,
  AnalysisMetadata,
  AnalysisResponse,
  CacheEntry,
  AnalysisErrorCode,
} from './types'
