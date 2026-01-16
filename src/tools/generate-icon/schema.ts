/**
 * Zod Schema for Generate Icon Tool
 *
 * Provides schema validation for generate_icon tool parameters.
 * Supports icons, avatars, and stickers with various styles.
 *
 * @module tools/generate-icon/schema
 */

import { z } from 'zod'

/**
 * Supported icon purposes
 */
export const ICON_PURPOSES = ['icon', 'avatar', 'sticker'] as const

/**
 * Supported icon styles
 */
export const ICON_STYLES = ['flat', 'outlined', 'filled', 'gradient', '3d', 'hand-drawn'] as const

/**
 * Standard icon sizes (as strings for schema compatibility)
 * Note: Each call generates one size. Call multiple times for multiple sizes.
 */
export const ICON_SIZES = ['16', '32', '64', '128', '256', '512'] as const

/**
 * Generate Icon Tool Schema
 *
 * Validates all parameters for the generate_icon tool.
 * Required: description
 * Optional: purpose, style, size, backgroundColor, transparentBackground
 */
export const generateIconSchema = z.object({
  /** Description of the icon to generate (1-1000 characters) */
  description: z
    .string({
      message:
        'Icon generation failed: description is required. Provide a description of the icon you want to create.',
    })
    .min(
      1,
      'Icon generation failed: description cannot be empty. Provide a description of the icon you want to create.'
    )
    .max(
      1000,
      'Icon generation failed: description exceeds 1000 character limit. Shorten the description to 1000 characters or less.'
    ),

  /** Purpose of the icon (default: 'icon') */
  purpose: z.enum(ICON_PURPOSES).default('icon'),

  /** Icon style preset (default: 'flat') */
  style: z.enum(ICON_STYLES).default('flat'),

  /** Target output size (valid values: '16', '32', '64', '128', '256', '512', default: '256') */
  size: z.enum(ICON_SIZES).default('256'),

  /** Background color (hex code or named color) - only used when transparentBackground is false */
  backgroundColor: z.string().optional(),

  /** Use transparent background (default: true) */
  transparentBackground: z.boolean().default(true),

  /** Optional file name for output (without extension) */
  fileName: z.string().optional(),
})

/**
 * TypeScript type inferred from schema
 */
export type GenerateIconInput = z.infer<typeof generateIconSchema>

/**
 * Type for raw input before validation (all optional except description)
 */
export type GenerateIconRawInput = z.input<typeof generateIconSchema>
