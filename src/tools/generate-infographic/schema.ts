/**
 * Zod Schema for Generate Infographic Tool
 *
 * Provides schema validation for generate_infographic tool parameters.
 * Supports styles: minimal, colorful, corporate, playful.
 * Supports layouts: vertical, horizontal, grid, timeline.
 *
 * @module tools/generate-infographic/schema
 */

import { z } from 'zod'
import type { PerformanceGuards } from './types'

/**
 * Performance guards constants
 */
export const PERFORMANCE_GUARDS: PerformanceGuards = {
  minContentLength: 10,
  maxContentLength: 4000,
  maxBrandColors: 5,
  maxIconHints: 10,
  apiTimeout: 120000, // 120 seconds per elicitation consensus
  supportedFormats: ['png', 'webp', 'jpeg'] as const,
  defaultStyle: 'minimal' as const,
  defaultLayout: 'vertical' as const,
  defaultQuality: 85,
  defaultOutputFormat: 'png' as const,
}

/**
 * Strict hex color regex - rejects rgb(), named colors, shorthand #FFF (AC-18)
 */
const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/

/**
 * Style enum
 */
const styleEnum = z.enum(['minimal', 'colorful', 'corporate', 'playful'])

/**
 * Layout enum
 */
const layoutEnum = z.enum(['vertical', 'horizontal', 'grid', 'timeline'])

/**
 * Output format enum
 */
const outputFormatEnum = z.enum(['png', 'jpeg', 'webp'])

/**
 * Aspect ratio enum
 */
const aspectRatioEnum = z.enum(['1:1', '16:9', '9:16', '4:3', '3:4'])

/**
 * Layout-AspectRatio compatibility map (AC-16)
 */
const LAYOUT_ASPECT_COMPAT: Record<string, string[]> = {
  vertical: ['9:16', '3:4', '1:1'],
  horizontal: ['16:9', '4:3', '1:1'],
  grid: ['1:1', '4:3', '16:9'],
  timeline: ['16:9', '4:3'],
}

/**
 * Generate Infographic Tool Schema
 *
 * Validates all parameters for the generate_infographic tool.
 * Required: content
 * Optional: style, layout, brandColors, brandFont, outputFormat, quality,
 *           outputFilename, aspectRatio, iconHints
 */
export const generateInfographicSchema = z
  .object({
    /** Content description for infographic (required, 10-4000 chars) */
    content: z
      .string({
        message:
          'Infographic generation failed: content is required. ' +
          'Provide a description of the infographic content (10-4000 characters).',
      })
      .min(
        PERFORMANCE_GUARDS.minContentLength,
        `Infographic generation failed: content too short. Minimum ${PERFORMANCE_GUARDS.minContentLength} characters required.`
      )
      .max(
        PERFORMANCE_GUARDS.maxContentLength,
        `Infographic generation failed: content exceeds ${PERFORMANCE_GUARDS.maxContentLength} character limit. Shorten your content description.`
      ),

    /** Visual style (optional, default: minimal) */
    style: styleEnum.default('minimal'),

    /** Layout type (optional, default: vertical) */
    layout: layoutEnum.default('vertical'),

    /** Brand colors - strict hex format only (optional, max 5) (AC-18) */
    brandColors: z
      .array(
        z.string().regex(HEX_COLOR_REGEX, {
          message:
            'Infographic generation failed: invalid brand color format. ' +
            'Use strict hex format #RRGGBB (e.g., #FF5733). ' +
            'RGB, named colors, and shorthand (#FFF) are not supported.',
        }),
        {
          message:
            'Infographic generation failed: brandColors must be an array of hex color strings.',
        }
      )
      .max(
        PERFORMANCE_GUARDS.maxBrandColors,
        `Infographic generation failed: maximum ${PERFORMANCE_GUARDS.maxBrandColors} brand colors allowed.`
      )
      .optional(),

    /** Brand font description (optional) */
    brandFont: z.string().optional(),

    /** Output format (optional, default: png) */
    outputFormat: outputFormatEnum.default('png'),

    /** Compression quality for JPEG/WebP (optional, 1-100, default: 85) */
    quality: z.number().min(1).max(100).default(PERFORMANCE_GUARDS.defaultQuality),

    /** Custom output filename (optional) */
    outputFilename: z.string().optional(),

    /** Aspect ratio (optional) */
    aspectRatio: aspectRatioEnum.optional(),

    /** Icon hints - strings only, no file paths (optional, max 10) */
    iconHints: z
      .array(
        z
          .string()
          .min(1, 'Icon hint cannot be empty')
          .refine(
            (hint) =>
              !hint.includes('/') &&
              !hint.includes('\\') &&
              !hint.includes('.png') &&
              !hint.includes('.jpg') &&
              !hint.includes('.svg'),
            {
              message:
                'Infographic generation failed: iconHints must be text descriptions, not file paths. ' +
                'Example: "chart", "lightbulb", "arrow" instead of file paths.',
            }
          ),
        {
          message: 'Infographic generation failed: iconHints must be an array of strings.',
        }
      )
      .max(
        PERFORMANCE_GUARDS.maxIconHints,
        `Infographic generation failed: maximum ${PERFORMANCE_GUARDS.maxIconHints} icon hints allowed.`
      )
      .optional(),
  })
  .refine(
    () => {
      // Layout-AspectRatio compatibility check (AC-16)
      // This is a warning, not a hard failure - so always return true
      // The handler will add a warning if incompatible
      return true
    },
    {
      message: 'Layout and aspect ratio may not be compatible.',
    }
  )

/**
 * Checks layout-aspectRatio compatibility and returns warning if incompatible (AC-16)
 */
export function checkLayoutAspectRatioCompat(
  layout: string,
  aspectRatio: string | undefined
): string | null {
  if (!aspectRatio) return null

  const compatibleRatios = LAYOUT_ASPECT_COMPAT[layout]
  if (!compatibleRatios) return null

  if (!compatibleRatios.includes(aspectRatio)) {
    return (
      `Layout "${layout}" works best with aspect ratios: ${compatibleRatios.join(', ')}. ` +
      `You specified "${aspectRatio}" which may produce suboptimal results.`
    )
  }

  return null
}

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type GenerateInfographicInput = z.infer<typeof generateInfographicSchema>

/**
 * Type for raw input before validation
 */
export type GenerateInfographicRawInput = z.input<typeof generateInfographicSchema>
