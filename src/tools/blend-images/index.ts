/**
 * Blend Images Tool
 *
 * This module contains the tool definition exports for blend_images.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/blend-images
 */

// Export schema and types for use by other modules
export {
  blendImagesSchema,
  PERFORMANCE_GUARDS,
  type BlendImagesInput,
  type BlendImagesRawInput,
} from './schema'

// Export handler and dependencies for external use
export {
  handleBlendImages,
  createDefaultDeps,
  clearBlendCache,
  type BlendImagesDeps,
} from './handler'

// Export tool-specific types
export type {
  PerformanceGuards,
  BlendMode,
  ResizeBehavior,
  OutputFormat,
  ValidatedImageInput,
  DimensionAnalysis,
  BlendMetadata,
  BlendResponse,
  BlendErrorCode,
} from './types'
