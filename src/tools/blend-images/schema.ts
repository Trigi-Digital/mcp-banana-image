/**
 * Zod Schema for Blend Images Tool
 *
 * Provides schema validation for blend_images tool parameters.
 * Supports multiple blend modes: seamless, collage, double-exposure, overlay.
 *
 * @module tools/blend-images/schema
 */

import { z } from 'zod'
import type { PerformanceGuards } from './types'

/**
 * Performance guards constants
 */
export const PERFORMANCE_GUARDS: PerformanceGuards = {
  maxImagesCount: 4,
  maxInputSizePerImage: 10 * 1024 * 1024, // 10MB per image per FR52
  maxTotalInputSize: 20 * 1024 * 1024, // 20MB total (NEW from elicitation)
  apiTimeout: 120000, // 120 seconds (INCREASED from 60)
  maxRetryAttempts: 2, // Reduced for blend operations
  supportedFormats: ['jpeg', 'jpg', 'png', 'webp', 'gif'] as const,
  defaultBlendMode: 'seamless' as const,
  defaultOpacity: 0.7,
  defaultQuality: 85,
  defaultOutputFormat: 'png' as const,
  defaultResizeBehavior: 'contain' as const,
  maxInstructionLength: 2000,
}

/**
 * Blend mode enum
 */
const blendModeEnum = z.enum(['seamless', 'collage', 'double-exposure', 'overlay'])

/**
 * Output format enum
 */
const outputFormatEnum = z.enum(['png', 'jpeg', 'webp'])

/**
 * Resize behavior enum
 */
const resizeBehaviorEnum = z.enum(['stretch', 'contain', 'cover', 'none'])

/**
 * Blend Images Tool Schema
 *
 * Validates all parameters for the blend_images tool.
 * Required: imagePaths, instruction
 * Optional: blendMode, outputFormat, quality, outputFilename, opacity, aspectRatio, resizeBehavior
 */
export const blendImagesSchema = z.object({
  /** Array of paths to input images (required, 2-4 images) */
  imagePaths: z
    .array(z.string().min(1, 'Image path cannot be empty'), {
      message:
        'Image blending failed: imagePaths is required. ' +
        'Provide an array of 2-4 image file paths.',
    })
    .min(2, 'Image blending failed: minimum 2 images required. Provide at least 2 image paths.')
    .max(
      4,
      'Image blending failed: maximum 4 images allowed. ' +
        'Consider using multiple blend operations for more images.'
    )
    .refine(
      (paths) => paths.every((p) => !p.includes('..')),
      'Image blending failed: path traversal sequences not allowed. ' +
        'Use absolute paths or paths without ".." sequences.'
    )
    .refine(
      (paths) =>
        paths.every(
          (p) => !p.toLowerCase().startsWith('http://') && !p.toLowerCase().startsWith('https://')
        ),
      'Image blending failed: URLs not allowed for image paths. ' + 'Provide local file paths only.'
    ),

  /** Natural language instruction for how to blend (required, max 2000 chars) */
  instruction: z
    .string({
      message:
        'Image blending failed: instruction is required. ' +
        'Describe how you want the images to be blended.',
    })
    .min(
      1,
      'Image blending failed: instruction cannot be empty. ' +
        'Describe how you want the images to be blended.'
    )
    .max(
      PERFORMANCE_GUARDS.maxInstructionLength,
      `Image blending failed: instruction exceeds ${PERFORMANCE_GUARDS.maxInstructionLength} character limit. Shorten your instruction.`
    ),

  /** Blend style (optional, default: seamless) */
  blendMode: blendModeEnum.default('seamless'),

  /** Output format (optional, default: png) */
  outputFormat: outputFormatEnum.default('png'),

  /** Compression quality for JPEG/WebP (optional, 1-100, default: 85) */
  quality: z.number().min(1).max(100).default(85),

  /** Custom output filename (optional) */
  outputFilename: z.string().optional(),

  /** Blend opacity for overlay/double-exposure modes (optional, 0.0-1.0, default: 0.7) */
  opacity: z.number().min(0).max(1).default(0.7),

  /** Output aspect ratio (optional) */
  aspectRatio: z
    .string()
    .regex(
      /^\d+:\d+$/,
      'Image blending failed: invalid aspect ratio format. Use "width:height" format like "16:9" or "1:1".'
    )
    .optional(),

  /** Resize behavior for handling different dimensions (optional, default: contain) */
  resizeBehavior: resizeBehaviorEnum.default('contain'),
})

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type BlendImagesInput = z.infer<typeof blendImagesSchema>

/**
 * Type for raw input before validation
 */
export type BlendImagesRawInput = z.input<typeof blendImagesSchema>
