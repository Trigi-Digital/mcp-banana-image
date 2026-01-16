/**
 * Zod Schema for Generate UGC Tool
 *
 * Provides schema validation for generate_ugc tool parameters.
 * Supports user-generated content style images with authentic, non-polished aesthetic
 * including scenarios, settings, moods, and product integration.
 *
 * @module tools/generate-ugc/schema
 */

import { SOCIAL_MEDIA_PLATFORMS } from 'src/tools/generate-social-media/schema'
import { z } from 'zod'

/**
 * UGC scenario types (7 scenarios)
 * Different types of user-generated content scenarios
 */
export const UGC_SCENARIOS = [
  'unboxing',
  'lifestyle',
  'review',
  'testimonial',
  'haul',
  'tutorial',
  'first-impression',
] as const

/**
 * UGC settings/locations (10 settings)
 * Real-world environments where UGC typically occurs
 */
export const UGC_SETTINGS = [
  'home',
  'outdoor',
  'cafe',
  'gym',
  'office',
  'kitchen',
  'bedroom',
  'street',
  'park',
  'restaurant',
] as const

/**
 * UGC mood types (7 moods)
 * Emotional tones for authentic content
 */
export const UGC_MOODS = [
  'casual',
  'excited',
  'satisfied',
  'candid',
  'authentic',
  'genuine',
  'relaxed',
] as const

/**
 * Supported output formats
 */
export const OUTPUT_FORMATS = ['png', 'jpeg', 'webp'] as const

/**
 * UGC authenticity base prompts - applied to ALL generations
 */
export const UGC_AUTHENTICITY_PROMPTS = [
  'Authentic user-generated content style',
  'Smartphone camera quality and angle',
  'Natural, imperfect lighting',
  'Casual, unpolished composition',
  'Real person in real setting',
  'Not professionally staged',
  'Genuine, relatable aesthetic',
  'Social media selfie or candid style',
  'Non-studio, real-world environment',
  'Organic, spontaneous feeling',
]

/**
 * Generate UGC Tool Schema
 *
 * Validates all parameters for the generate_ugc tool.
 * Required: description
 * Optional: scenario, productInScene, setting, mood, demographicHints, platform, outputFormat, outputFilename
 */
export const generateUgcSchema = z.object({
  /** Description of UGC content to generate (1-2000 characters) */
  description: z
    .string({
      message:
        'UGC generation failed: description is required. Provide a description of the user-generated content you want to create.',
    })
    .min(
      1,
      'UGC generation failed: description cannot be empty. Provide a description of the user-generated content you want to create.'
    )
    .max(
      2000,
      'UGC generation failed: description exceeds 2000 character limit. Shorten the description to 2000 characters or less.'
    ),

  /** UGC scenario type (optional, defaults to lifestyle) */
  scenario: z.enum(UGC_SCENARIOS).optional(),

  /** Product to feature naturally in the scene (optional) */
  productInScene: z
    .string()
    .max(
      500,
      'UGC generation failed: productInScene exceeds 500 character limit. Shorten the product description.'
    )
    .optional(),

  /** Setting/location for the scene (optional) */
  setting: z.enum(UGC_SETTINGS).optional(),

  /** Emotional tone of the content (optional, defaults to authentic) */
  mood: z.enum(UGC_MOODS).optional(),

  /** Diversity/representation guidance (optional) */
  demographicHints: z
    .string()
    .max(
      300,
      'UGC generation failed: demographicHints exceeds 300 character limit. Shorten the demographic hints.'
    )
    .optional(),

  /** Social platform for aspect ratio optimization (optional) */
  platform: z.enum(SOCIAL_MEDIA_PLATFORMS).optional(),

  /** Output format (default: 'png') */
  outputFormat: z.enum(OUTPUT_FORMATS).default('png'),

  /** Custom output filename (without extension) */
  outputFilename: z.string().optional(),
})

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type GenerateUgcInput = z.infer<typeof generateUgcSchema>

/**
 * Type for raw input before validation (all optional except description)
 */
export type GenerateUgcRawInput = z.input<typeof generateUgcSchema>
