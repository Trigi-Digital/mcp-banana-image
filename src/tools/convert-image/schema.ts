/**
 * Zod Schema for Convert Image Tool
 *
 * Provides schema validation for convert_image tool parameters.
 * This tool handles format conversion without AI processing.
 *
 * @module tools/convert-image/schema
 */

import { COMPRESSION_PRESETS, OUTPUT_FORMATS } from 'src/tools/generate-image/schema'
import { z } from 'zod'

/**
 * Convert Image Tool Schema
 *
 * Validates parameters for converting images between formats.
 */
export const convertImageSchema = z
  .object({
    /** Path to input image to convert */
    inputPath: z
      .string({
        error:
          'Input validation failed: inputPath is required. Provide a path to the image to convert.',
      })
      .min(1, 'Input validation failed: inputPath cannot be empty. Provide a valid file path.'),

    /** Target output format */
    outputFormat: z.enum(OUTPUT_FORMATS, {
      error: 'Input validation failed: outputFormat must be one of: png, jpeg, webp, avif.',
    }),

    /** Compression preset */
    compressionPreset: z.enum(COMPRESSION_PRESETS).optional(),

    /** Custom quality value (1-100, overrides compressionPreset) */
    quality: z
      .number()
      .int(
        'Quality validation failed: must be an integer. Provide a whole number between 1 and 100.'
      )
      .min(1, 'Quality validation failed: minimum value is 1. Use a value between 1 and 100.')
      .max(100, 'Quality validation failed: maximum value is 100. Use a value between 1 and 100.')
      .optional(),

    /** Optional file name for output (without extension) */
    fileName: z.string().optional(),

    /** Remove metadata from output image */
    stripMetadata: z.boolean().default(true),
  })
  .refine((data) => !(data.quality !== undefined && data.compressionPreset === 'lossless'), {
    message:
      'Parameter validation failed: cannot specify custom quality with lossless compression. Remove quality parameter or use a different compression preset.',
    path: ['quality'],
  })
  .refine((data) => !(data.outputFormat === 'jpeg' && data.compressionPreset === 'lossless'), {
    message:
      'Parameter validation failed: JPEG format does not support lossless compression. Use PNG or WebP for lossless output, or choose a different preset for JPEG.',
    path: ['compressionPreset'],
  })

/**
 * TypeScript type inferred from schema
 */
export type ConvertImageInput = z.infer<typeof convertImageSchema>

/**
 * Type for raw input before validation
 */
export type ConvertImageRawInput = z.input<typeof convertImageSchema>

// Re-export constants used by this schema
export { COMPRESSION_PRESETS, OUTPUT_FORMATS }
