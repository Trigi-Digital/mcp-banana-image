/**
 * Generate Product Tool
 *
 * This module contains the tool definition exports for generate_product.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/generate-product
 */

// Export schema and types for use by other modules
export {
  generateProductSchema,
  type GenerateProductInput,
  type GenerateProductRawInput,
} from './schema'
export {
  PRODUCT_BACKGROUNDS,
  PRODUCT_LIGHTING,
  PRODUCT_ASPECT_RATIOS,
  PRODUCT_STYLES,
  MARKETPLACE_PLATFORMS,
  PRODUCT_CATEGORIES,
  OUTPUT_FORMATS,
} from './schema'

// Export handler and dependencies
export {
  handleGenerateProduct,
  createDefaultDeps,
  resolveStylePreset,
  resolvePlatformRequirements,
  getCategoryPromptEnhancements,
  type GenerateProductDeps,
} from './handler'

// Export tool-specific types
export type {
  ProductBackground,
  ProductLighting,
  ProductAspectRatio,
  ProductStyle,
  MarketplacePlatform,
  ProductCategory,
  PlatformRequirements,
  ResolvedStyleSettings,
} from './types'
