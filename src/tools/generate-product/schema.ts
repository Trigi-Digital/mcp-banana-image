/**
 * Zod Schema for Generate Product Tool
 *
 * Provides schema validation for generate_product tool parameters.
 * Supports product photography with various backgrounds, lighting,
 * style presets, marketplace compliance, and category optimization.
 *
 * @module tools/generate-product/schema
 */

import { z } from 'zod'

/**
 * Supported product backgrounds
 */
export const PRODUCT_BACKGROUNDS = ['white', 'gradient', 'lifestyle', 'contextual'] as const

/**
 * Supported product lighting options
 */
export const PRODUCT_LIGHTING = ['soft', 'dramatic', 'natural', 'studio'] as const

/**
 * E-commerce standard aspect ratios
 */
export const PRODUCT_ASPECT_RATIOS = ['1:1', '4:3', '3:4', '16:9'] as const

/**
 * User-friendly style presets that map to background + lighting combinations
 * - clean: white + studio (default e-commerce)
 * - warm: gradient + soft (food, lifestyle products)
 * - premium: gradient + dramatic (luxury items)
 * - rustic: contextual + natural (handmade, organic)
 * - minimal: white + soft (tech products)
 */
export const PRODUCT_STYLES = ['clean', 'warm', 'premium', 'rustic', 'minimal'] as const

/**
 * Marketplace platforms with specific requirements
 */
export const MARKETPLACE_PLATFORMS = ['amazon', 'shopee', 'tokopedia', 'general'] as const

/**
 * Product categories for optimized photography
 */
export const PRODUCT_CATEGORIES = [
  'general',
  'food',
  'fashion',
  'electronics',
  'jewelry',
  'furniture',
] as const

/**
 * Supported output formats
 */
export const OUTPUT_FORMATS = ['png', 'jpeg', 'webp'] as const

/**
 * Generate Product Tool Schema
 *
 * Validates all parameters for the generate_product tool.
 * Required: productDescription
 * Optional: style, background, lighting, context, platform, productCategory, aspectRatio, outputFormat, outputFilename
 *
 * Note: When 'style' preset is provided, it overrides individual background/lighting settings.
 */
export const generateProductSchema = z.object({
  /** Description of the product to photograph (1-2000 characters) */
  productDescription: z
    .string({
      message:
        'Product generation failed: productDescription is required. Provide a description of the product you want to photograph.',
    })
    .min(
      1,
      'Product generation failed: productDescription cannot be empty. Provide a description of the product you want to photograph.'
    )
    .max(
      2000,
      'Product generation failed: productDescription exceeds 2000 character limit. Shorten the description to 2000 characters or less.'
    ),

  /** User-friendly style preset (overrides background/lighting when provided) */
  style: z.enum(PRODUCT_STYLES).optional(),

  /** Background style (advanced control, default: 'white') */
  background: z.enum(PRODUCT_BACKGROUNDS).default('white'),

  /** Lighting style (advanced control, default: 'studio') */
  lighting: z.enum(PRODUCT_LIGHTING).default('studio'),

  /** Context description for lifestyle background (1-500 characters, sanitized) */
  context: z
    .string()
    .min(1, 'Product generation failed: context cannot be empty when provided.')
    .max(
      500,
      'Product generation failed: context exceeds 500 character limit. Shorten the context to 500 characters or less.'
    )
    .optional(),

  /** Marketplace platform for compliance (default: 'general') */
  platform: z.enum(MARKETPLACE_PLATFORMS).default('general'),

  /** Product category for optimized photography (default: 'general') */
  productCategory: z.enum(PRODUCT_CATEGORIES).default('general'),

  /** Output aspect ratio (default: '1:1') */
  aspectRatio: z.enum(PRODUCT_ASPECT_RATIOS).default('1:1'),

  /** Output format (default: 'png') */
  outputFormat: z.enum(OUTPUT_FORMATS).default('png'),

  /** Custom output filename (without extension) */
  outputFilename: z.string().optional(),
})

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type GenerateProductInput = z.infer<typeof generateProductSchema>

/**
 * Type for raw input before validation (all optional except productDescription)
 */
export type GenerateProductRawInput = z.input<typeof generateProductSchema>
