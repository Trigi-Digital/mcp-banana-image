/**
 * Generate Product Tool Types
 *
 * Type definitions specific to the generate_product tool.
 *
 * @module tools/generate-product/types
 */

import type {
  MARKETPLACE_PLATFORMS,
  PRODUCT_ASPECT_RATIOS,
  PRODUCT_BACKGROUNDS,
  PRODUCT_CATEGORIES,
  PRODUCT_LIGHTING,
  PRODUCT_STYLES,
} from './schema'

/**
 * Product background type
 */
export type ProductBackground = (typeof PRODUCT_BACKGROUNDS)[number]

/**
 * Product lighting type
 */
export type ProductLighting = (typeof PRODUCT_LIGHTING)[number]

/**
 * Product aspect ratio type
 */
export type ProductAspectRatio = (typeof PRODUCT_ASPECT_RATIOS)[number]

/**
 * Product style preset type
 */
export type ProductStyle = (typeof PRODUCT_STYLES)[number]

/**
 * Marketplace platform type
 */
export type MarketplacePlatform = (typeof MARKETPLACE_PLATFORMS)[number]

/**
 * Product category type
 */
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]

/**
 * Platform requirements configuration
 */
export interface PlatformRequirements {
  /** Override background (e.g., Amazon requires pure white) */
  background?: ProductBackground
  /** Fill percentage in frame */
  fillPercentage?: number
  /** Override aspect ratio */
  aspectRatio?: ProductAspectRatio
  /** Additional prompt additions for platform compliance */
  promptAdditions: string[]
}

/**
 * Resolved style settings from preset or explicit params
 */
export interface ResolvedStyleSettings {
  background: ProductBackground
  lighting: ProductLighting
}
