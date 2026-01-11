/**
 * Zod Schema for Remove Background Tool
 *
 * Provides schema validation for remove_background tool parameters.
 * MVP version: minimal parameters for background removal.
 * Output is always PNG with true alpha transparency.
 *
 * @module tools/remove-background/schema
 */

import { z } from 'zod'

/**
 * Performance guards constants
 */
export const PERFORMANCE_GUARDS = {
  maxInputSize: 10 * 1024 * 1024, // 10MB per FR52
  apiTimeout: 30000, // 30 seconds
  maxDimensions: 4096, // Resize if larger
  supportedFormats: ['jpeg', 'jpg', 'png', 'webp', 'gif', 'bmp'] as const,
} as const

/**
 * Remove Background Tool Schema (MVP)
 *
 * Validates all parameters for the remove_background tool.
 * Required: imagePath
 * Optional: outputFilename
 *
 * Note (MVP Simplification per SCAMPER P0):
 * - outputFormat removed → Always outputs PNG with transparency
 * - newBackground removed → Always outputs transparent background
 */
export const removeBackgroundSchema = z.object({
  /** Path to input image (required) */
  imagePath: z
    .string({
      message:
        'Background removal failed: imagePath is required. ' +
        'Provide the path to an image file (JPEG, PNG, WebP, GIF).',
    })
    .min(
      1,
      'Background removal failed: imagePath cannot be empty. ' +
        'Provide the path to an image file (JPEG, PNG, WebP, GIF).'
    ),

  /** Custom output filename (optional, auto-generated if not provided) */
  outputFilename: z.string().optional(),
})

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type RemoveBackgroundInput = z.infer<typeof removeBackgroundSchema>

/**
 * Type for raw input before validation
 */
export type RemoveBackgroundRawInput = z.input<typeof removeBackgroundSchema>
