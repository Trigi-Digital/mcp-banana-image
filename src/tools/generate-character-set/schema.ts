/**
 * Zod Schema for Generate Character Set Tool
 *
 * Provides schema validation for generate_character_set tool parameters.
 * Supports poses, expressions, art styles, and character consistency.
 *
 * @module tools/generate-character-set/schema
 */

import { z } from 'zod'
import { SUPPORTED_EXPRESSIONS, SUPPORTED_POSES } from './constants'
import type { PerformanceGuards } from './types'

/**
 * Performance guards constants
 */
export const PERFORMANCE_GUARDS: PerformanceGuards = {
  minDescriptionLength: 10,
  maxDescriptionLength: 2000,
  maxTotalItems: 8, // poses × expressions combined (multiplication for matrix)
  totalTimeout: 300000, // 300 seconds (5 minutes) - increased from 180s per elicitation
  firstImageBudgetRatio: 0.25, // First image gets 25% of budget
  apiCallDelay: 750, // 750ms delay between API calls
  supportedFormats: ['png', 'webp', 'jpeg'] as const,
  defaultStyle: 'cartoon' as const,
  defaultAspectRatio: '1:1' as const,
  defaultSize: '2k' as const,
  defaultQuality: 85,
  defaultOutputFormat: 'png' as const,
  previewSize: 256, // Low-res preview
  maxImageDimensions: 4096, // Security limit
  maxReferenceFileSize: 10 * 1024 * 1024, // 10MB limit
}

/**
 * Style enum
 */
const styleEnum = z.enum(['cartoon', 'realistic', 'anime', 'chibi', 'pixel-art'])

/**
 * Output format enum
 */
const outputFormatEnum = z.enum(['png', 'jpeg', 'webp'])

/**
 * Aspect ratio enum
 */
const aspectRatioEnum = z.enum(['1:1', '16:9', '9:16', '4:3', '3:4'])

/**
 * Size enum
 */
const sizeEnum = z.enum(['2k', '4k'])

/**
 * Output mode enum
 */
const outputModeEnum = z.enum(['individual', 'sprite-sheet'])

/**
 * Pose enum (validated against SUPPORTED_POSES)
 */
const poseEnum = z.enum(SUPPORTED_POSES as unknown as [string, ...string[]])

/**
 * Expression enum (validated against SUPPORTED_EXPRESSIONS)
 */
const expressionEnum = z.enum(SUPPORTED_EXPRESSIONS as unknown as [string, ...string[]])

/**
 * Generate Character Set Tool Schema
 *
 * Validates all parameters for the generate_character_set tool.
 * Required: characterDescription
 * Optional: referenceImage, poses, expressions, style, outputFormat, quality, etc.
 */
export const generateCharacterSetSchema = z
  .object({
    /** Character description (required, 10-2000 chars) */
    characterDescription: z
      .string({
        message:
          'Character set generation failed: characterDescription is required. ' +
          'Provide a description of the character (10-2000 characters).',
      })
      .min(
        PERFORMANCE_GUARDS.minDescriptionLength,
        `Character set generation failed: characterDescription must be at least ${PERFORMANCE_GUARDS.minDescriptionLength} characters. Provide a more detailed character description.`
      )
      .max(
        PERFORMANCE_GUARDS.maxDescriptionLength,
        `Character set generation failed: characterDescription exceeds ${PERFORMANCE_GUARDS.maxDescriptionLength} character limit. Shorten your character description.`
      ),

    /** Path to reference image for consistency (optional) */
    referenceImage: z
      .string()
      .optional()
      .refine((path) => !path || !path.includes('..'), {
        message:
          'Character set generation failed: path traversal sequences not allowed. ' +
          'Use absolute paths or paths without ".." sequences.',
      })
      .refine(
        (path) =>
          !path ||
          (!path.toLowerCase().startsWith('http://') &&
            !path.toLowerCase().startsWith('https://') &&
            !path.toLowerCase().startsWith('file://') &&
            !path.toLowerCase().startsWith('data:')),
        {
          message:
            'Character set generation failed: URL schemes not allowed for referenceImage. ' +
            'Provide a local file path only. URLs (http, https, file, data) are blocked for security.',
        }
      ),

    /** Array of poses to generate (optional, max 8 total with expressions) */
    poses: z
      .array(poseEnum, {
        message: `Character set generation failed: invalid pose value. Supported poses: ${SUPPORTED_POSES.join(', ')}.`,
      })
      .max(
        PERFORMANCE_GUARDS.maxTotalItems,
        `Character set generation failed: maximum ${PERFORMANCE_GUARDS.maxTotalItems} poses allowed.`
      )
      .optional(),

    /** Array of expressions to generate (optional) */
    expressions: z
      .array(expressionEnum, {
        message: `Character set generation failed: invalid expression value. Supported expressions: ${SUPPORTED_EXPRESSIONS.join(', ')}.`,
      })
      .max(
        PERFORMANCE_GUARDS.maxTotalItems,
        `Character set generation failed: maximum ${PERFORMANCE_GUARDS.maxTotalItems} expressions allowed.`
      )
      .optional(),

    /** Art style (optional, default: cartoon) */
    style: styleEnum.default('cartoon'),

    /** Output format (optional, default: png) */
    outputFormat: outputFormatEnum.default('png'),

    /** Compression quality for JPEG/WebP (optional, 1-100, default: 85) */
    quality: z.number().min(1).max(100).default(85),

    /** Output aspect ratio (optional, default: 1:1) */
    aspectRatio: aspectRatioEnum.default('1:1'),

    /** Output resolution (optional, default: 2k) */
    size: sizeEnum.default('2k'),

    /** Custom output filename prefix (optional) */
    outputFilenamePrefix: z.string().optional(),

    /** Preview mode - generate low-res preview first (optional, default: false) */
    previewMode: z.boolean().default(false),

    /** Output mode (optional, default: individual) */
    outputMode: outputModeEnum.default('individual'),
  })
  .superRefine((data, ctx) => {
    // Calculate total items (poses × expressions for matrix)
    const posesCount = data.poses?.length ?? 0
    const expressionsCount = data.expressions?.length ?? 0

    // If both poses and expressions provided, it's a matrix multiplication
    if (posesCount > 0 && expressionsCount > 0) {
      const totalCombinations = posesCount * expressionsCount
      if (totalCombinations > PERFORMANCE_GUARDS.maxTotalItems) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Character set generation failed: total combinations (${posesCount} poses × ${expressionsCount} expressions = ${totalCombinations}) exceeds maximum ${PERFORMANCE_GUARDS.maxTotalItems}. Reduce poses or expressions. Example: 2 poses × 4 expressions = 8 is the maximum.`,
        })
      }
    } else {
      // If only poses or only expressions, check simple sum
      const totalItems = posesCount + expressionsCount
      if (totalItems > PERFORMANCE_GUARDS.maxTotalItems) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Character set generation failed: total items (${totalItems}) exceeds maximum ${PERFORMANCE_GUARDS.maxTotalItems}. Reduce the number of poses or expressions.`,
        })
      }
    }

    // Default poses to ['front'] when expressions provided but poses empty
    if (expressionsCount > 0 && posesCount === 0) {
      // This will be handled in the handler by setting default
    }
  })

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type GenerateCharacterSetInput = z.infer<typeof generateCharacterSetSchema>

/**
 * Type for raw input before validation
 */
export type GenerateCharacterSetRawInput = z.input<typeof generateCharacterSetSchema>
