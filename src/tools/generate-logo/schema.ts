/**
 * Zod Schema for Generate Logo Tool
 *
 * Provides schema validation for generate_logo tool parameters.
 * Supports business names, taglines, styles, and brand colors.
 *
 * @module tools/generate-logo/schema
 */

import { z } from 'zod'

/**
 * Supported logo styles
 */
export const LOGO_STYLES = [
  'minimalist',
  'vintage',
  'modern',
  'playful',
  'corporate',
  'elegant',
  'bold',
  'handwritten',
] as const

/**
 * Supported logo aspect ratios
 */
export const LOGO_ASPECT_RATIOS = [
  '1:1', // Square - social media, favicons
  '16:9', // Horizontal - headers, banners
  '2:1', // Wide horizontal - email signatures
  '3:4', // Vertical - portrait layout
] as const

/**
 * Regex for hex color validation (supports 3 and 6 digit formats)
 */
const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/

/**
 * Named colors that are also accepted
 */
export const NAMED_COLORS = [
  'black',
  'white',
  'red',
  'blue',
  'green',
  'yellow',
  'orange',
  'purple',
  'pink',
  'gray',
  'brown',
  'navy',
  'teal',
  'gold',
  'silver',
] as const

/**
 * Validates a color value (hex code or named color)
 */
function isValidColor(value: string): boolean {
  const lowerValue = value.toLowerCase()
  return HEX_COLOR_REGEX.test(value) || (NAMED_COLORS as readonly string[]).includes(lowerValue)
}

/**
 * Color validation schema
 */
const colorSchema = z.string().refine(isValidColor, {
  message:
    'Color validation failed: invalid color format. Use a hex code (#RRGGBB or #RGB) or a named color (black, white, red, blue, green, etc.).',
})

/**
 * Generate Logo Tool Schema
 *
 * Validates all parameters for the generate_logo tool.
 * Required: businessName
 * Optional: tagline, style, primaryColor, secondaryColor, iconOnly, aspectRatio, transparentBackground
 */
export const generateLogoSchema = z.object({
  /** Business name for the logo (1-100 characters) */
  businessName: z
    .string({
      error:
        'Logo generation failed: businessName is required. Provide a business name for the logo.',
    })
    .min(
      1,
      'Logo generation failed: businessName cannot be empty. Provide a business name for the logo.'
    )
    .max(
      100,
      'Logo generation failed: businessName exceeds 100 character limit. Shorten the business name to 100 characters or less.'
    ),

  /** Optional tagline to include in the logo */
  tagline: z
    .string()
    .max(
      150,
      'Logo generation failed: tagline exceeds 150 character limit. Shorten the tagline to 150 characters or less.'
    )
    .optional(),

  /** Logo style preset (default: 'modern') */
  style: z.enum(LOGO_STYLES).default('modern'),

  /** Primary brand color (hex code or named color) */
  primaryColor: colorSchema.optional(),

  /** Secondary brand color (hex code or named color) */
  secondaryColor: colorSchema.optional(),

  /** Generate icon/symbol only without text (default: false) */
  iconOnly: z.boolean().default(false),

  /** Aspect ratio for the logo (default: '1:1') */
  aspectRatio: z.enum(LOGO_ASPECT_RATIOS).default('1:1'),

  /** Use transparent background (default: true) */
  transparentBackground: z.boolean().default(true),

  /** Optional file name for output (without extension) */
  fileName: z.string().optional(),

  /** Generate all aspect ratio variants (square, horizontal, vertical) */
  outputVariants: z.boolean().default(false),

  /** Optional description of the business for better logo generation */
  businessDescription: z
    .string()
    .max(
      500,
      'Logo generation failed: businessDescription exceeds 500 character limit. Shorten the description to 500 characters or less.'
    )
    .optional(),
})

/**
 * TypeScript type inferred from schema
 */
export type GenerateLogoInput = z.infer<typeof generateLogoSchema>

/**
 * Type for raw input before validation (all optional except businessName)
 */
export type GenerateLogoRawInput = z.input<typeof generateLogoSchema>
