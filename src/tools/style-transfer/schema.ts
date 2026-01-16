/**
 * Zod Schema for Style Transfer Tool
 *
 * Provides schema validation for style_transfer tool parameters.
 * Supports single/multiple style references, content description/image,
 * style strength control, element preservation, and style aspects.
 *
 * @module tools/style-transfer/schema
 */

import { z } from 'zod'
import { PRESERVE_ELEMENTS, STYLE_ASPECTS } from './constants'
import type { PerformanceGuards } from './types'

/**
 * Performance guards constants
 */
export const PERFORMANCE_GUARDS: PerformanceGuards = {
  maxStyleImageSize: 10 * 1024 * 1024, // 10MB
  maxContentImageSize: 10 * 1024 * 1024, // 10MB
  maxImageDimensions: 4096,
  maxStyleReferences: 3,
  standardTimeout: 90000, // 90 seconds
  highResTimeout: 120000, // 120 seconds for 4K
  maxContentDescriptionLength: 2000,
  minStyleStrength: 0.1,
  maxStyleStrength: 1.0,
  defaultStyleStrength: 0.8,
  defaultOutputFormat: 'png' as const,
  defaultQuality: 85,
  defaultAspectRatio: '1:1' as const,
  defaultSize: '2k' as const,
  maxCumulativeMemory: 20 * 1024 * 1024, // 20MB total for multiple images
  maxRetryAttempts: 3,
}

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
 * Style aspect enum
 */
const styleAspectEnum = z.enum(STYLE_ASPECTS as unknown as [string, ...string[]])

/**
 * Preserve element enum
 */
const preserveElementEnum = z.enum(PRESERVE_ELEMENTS as unknown as [string, ...string[]])

/**
 * File path validation helpers
 */
const isNotPathTraversal = (path: string): boolean => !path.includes('..')

const isNotUrlScheme = (path: string): boolean => {
  const lower = path.toLowerCase()
  return (
    !lower.startsWith('http://') &&
    !lower.startsWith('https://') &&
    !lower.startsWith('file://') &&
    !lower.startsWith('data:')
  )
}

/**
 * Style Transfer Tool Schema
 *
 * Validates all parameters for the style_transfer tool.
 * Enforces mutual exclusion rules and security constraints.
 */
export const styleTransferSchema = z
  .object({
    /** Single style reference image (mutually exclusive with referenceStyleImages) */
    referenceStyleImage: z
      .string()
      .optional()
      .refine((path) => !path || isNotPathTraversal(path), {
        message:
          'Style transfer failed: path traversal sequences not allowed. ' +
          'Use absolute paths or paths without ".." sequences.',
      })
      .refine((path) => !path || isNotUrlScheme(path), {
        message:
          'Style transfer failed: URL schemes not allowed for referenceStyleImage. ' +
          'Provide a local file path only. URLs (http, https, file, data) are blocked for security.',
      }),

    /** Multiple style reference images (max 3, mutually exclusive with referenceStyleImage) */
    referenceStyleImages: z
      .array(
        z
          .string()
          .refine(isNotPathTraversal, {
            message: 'Style transfer failed: path traversal sequences not allowed.',
          })
          .refine(isNotUrlScheme, {
            message: 'Style transfer failed: URL schemes not allowed.',
          })
      )
      .max(
        PERFORMANCE_GUARDS.maxStyleReferences,
        `Style transfer failed: maximum ${PERFORMANCE_GUARDS.maxStyleReferences} style reference images allowed.`
      )
      .optional(),

    /** Content description for text-to-styled-image (mutually exclusive with contentImage) */
    contentDescription: z
      .string()
      .max(
        PERFORMANCE_GUARDS.maxContentDescriptionLength,
        `Style transfer failed: contentDescription exceeds ${PERFORMANCE_GUARDS.maxContentDescriptionLength} character limit.`
      )
      .optional(),

    /** Content image path for image-to-styled-image (mutually exclusive with contentDescription) */
    contentImage: z
      .string()
      .optional()
      .refine((path) => !path || isNotPathTraversal(path), {
        message:
          'Style transfer failed: path traversal sequences not allowed. ' +
          'Use absolute paths or paths without ".." sequences.',
      })
      .refine((path) => !path || isNotUrlScheme(path), {
        message:
          'Style transfer failed: URL schemes not allowed for contentImage. ' +
          'Provide a local file path only. URLs (http, https, file, data) are blocked for security.',
      }),

    /** Style strength (0.1-1.0, default: 0.8) */
    styleStrength: z
      .number()
      .min(
        PERFORMANCE_GUARDS.minStyleStrength,
        `Style transfer failed: styleStrength must be at least ${PERFORMANCE_GUARDS.minStyleStrength}.`
      )
      .max(
        PERFORMANCE_GUARDS.maxStyleStrength,
        `Style transfer failed: styleStrength must be at most ${PERFORMANCE_GUARDS.maxStyleStrength}.`
      )
      .default(PERFORMANCE_GUARDS.defaultStyleStrength),

    /** Elements to preserve from original (optional) */
    preserveElements: z.array(preserveElementEnum).optional(),

    /** Style aspects to focus on (optional) */
    styleAspects: z.array(styleAspectEnum).optional(),

    /** Output format (default: png) */
    outputFormat: outputFormatEnum.default('png'),

    /** Compression quality for JPEG/WebP (1-100, default: 85) */
    quality: z.number().min(1).max(100).default(PERFORMANCE_GUARDS.defaultQuality),

    /** Output aspect ratio (default: 1:1) */
    aspectRatio: aspectRatioEnum.default('1:1'),

    /** Output resolution (default: 2k) */
    size: sizeEnum.default('2k'),

    /** Custom output filename (optional) */
    outputFilename: z.string().optional(),

    /** Analyze style only without generating image (default: false) */
    analyzeStyleOnly: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    // Check mutual exclusion: referenceStyleImage XOR referenceStyleImages
    const hasSingle = !!data.referenceStyleImage
    const hasMultiple = !!data.referenceStyleImages && data.referenceStyleImages.length > 0

    if (hasSingle && hasMultiple) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Style transfer failed: both referenceStyleImage and referenceStyleImages provided. ' +
          'Provide only one: either a single referenceStyleImage OR an array of referenceStyleImages.',
      })
    }

    if (!hasSingle && !hasMultiple) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Style transfer failed: no style reference provided. ' +
          'Provide either referenceStyleImage (single) or referenceStyleImages (array of up to 3).',
      })
    }

    // Check mutual exclusion: contentDescription XOR contentImage
    const hasDescription = !!data.contentDescription
    const hasContentImage = !!data.contentImage

    if (hasDescription && hasContentImage) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Style transfer failed: both contentDescription and contentImage provided. ' +
          'Provide only one content source: either contentDescription OR contentImage.',
      })
    }

    // analyzeStyleOnly mode doesn't require content
    if (!hasDescription && !hasContentImage && !data.analyzeStyleOnly) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Style transfer failed: no content source provided. ' +
          'Provide either contentDescription (text) or contentImage (file path), ' +
          'or set analyzeStyleOnly: true for style analysis without generation.',
      })
    }
  })

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type StyleTransferInput = z.infer<typeof styleTransferSchema>

/**
 * Type for raw input before validation
 */
export type StyleTransferRawInput = z.input<typeof styleTransferSchema>
