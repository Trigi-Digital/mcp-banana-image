/**
 * Zod Schema for Resize Image Tool
 *
 * Provides schema validation for resize_image tool parameters.
 * This tool handles image resizing without AI processing.
 *
 * @module tools/resize-image/schema
 */

import { COMPRESSION_PRESETS, OUTPUT_FORMATS, RESIZE_FIT_MODES } from 'src/core/image-processor'
import { z } from 'zod'

/**
 * Resize Image Tool Schema
 *
 * Validates parameters for resizing images.
 */
export const resizeImageSchema = z
  .object({
    inputPath: z
      .string({
        error:
          'Input validation failed: inputPath is required. Provide a path to the image to resize.',
      })
      .min(1, 'Input validation failed: inputPath cannot be empty. Provide a valid file path.'),

    width: z
      .number()
      .int('Width validation failed: must be an integer.')
      .min(1, 'Width validation failed: minimum value is 1.')
      .max(16384, 'Width validation failed: maximum value is 16384.')
      .optional(),

    height: z
      .number()
      .int('Height validation failed: must be an integer.')
      .min(1, 'Height validation failed: minimum value is 1.')
      .max(16384, 'Height validation failed: maximum value is 16384.')
      .optional(),

    fit: z
      .enum(RESIZE_FIT_MODES, {
        error:
          'Input validation failed: fit must be one of: cover, contain, fill, inside, outside.',
      })
      .optional(),

    withoutEnlargement: z.boolean().default(false),

    withoutReduction: z.boolean().default(false),

    background: z
      .string()
      .regex(
        /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/,
        'Background validation failed: must be a hex color (e.g., #FFFFFF or #FFFFFFFF).'
      )
      .optional(),

    outputFormat: z.enum(OUTPUT_FORMATS).optional(),

    compressionPreset: z.enum(COMPRESSION_PRESETS).optional(),

    quality: z
      .number()
      .int('Quality validation failed: must be an integer.')
      .min(1, 'Quality validation failed: minimum value is 1.')
      .max(100, 'Quality validation failed: maximum value is 100.')
      .optional(),

    fileName: z.string().optional(),

    stripMetadata: z.boolean().default(true),
  })
  .refine((data) => data.width !== undefined || data.height !== undefined, {
    message: 'Parameter validation failed: at least one of width or height must be specified.',
    path: ['width'],
  })
  .refine((data) => !(data.quality !== undefined && data.compressionPreset === 'lossless'), {
    message:
      'Parameter validation failed: cannot specify custom quality with lossless compression.',
    path: ['quality'],
  })
  .refine((data) => !(data.outputFormat === 'jpeg' && data.compressionPreset === 'lossless'), {
    message: 'Parameter validation failed: JPEG format does not support lossless compression.',
    path: ['compressionPreset'],
  })

export type ResizeImageInput = z.infer<typeof resizeImageSchema>

export type ResizeImageRawInput = z.input<typeof resizeImageSchema>
