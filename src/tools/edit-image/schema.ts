/**
 * Zod Schema for Edit Image Tool
 *
 * Provides schema validation for edit_image tool parameters.
 *
 * @module tools/edit-image/schema
 */

import { ASPECT_RATIOS, INPUT_IMAGE_MIME_TYPES } from 'src/tools/generate-image/schema'
import { z } from 'zod'

/**
 * Base Edit Image Tool Schema
 *
 * Validates parameters for editing existing images with natural language.
 */
const editImageBaseSchema = z.object({
  /** Path to input image to edit */
  inputImagePath: z.string().min(1).optional(),

  /** Base64-encoded input image data (alternative to inputImagePath) */
  inputImage: z.string().optional(),

  /** MIME type of input image */
  inputImageMimeType: z.enum(INPUT_IMAGE_MIME_TYPES).optional(),

  /** Natural language edit instruction */
  editPrompt: z
    .string({
      error:
        'Edit image failed: editPrompt is required. Describe what changes to make to the image.',
    })
    .min(1, 'Edit image failed: editPrompt cannot be empty. Describe the desired edits.')
    .max(4000, 'Edit image failed: editPrompt exceeds 4000 character limit. Shorten your prompt.'),

  /** Target aspect ratio for edited image */
  aspectRatio: z.enum(ASPECT_RATIOS).optional(),

  /** Whether to preserve the original image style */
  preserveStyle: z.boolean().default(true),

  /** Optional file name for output (without extension) */
  fileName: z.string().optional(),
})

/**
 * Edit Image Tool Schema with refinement
 *
 * Ensures either inputImagePath or inputImage is provided (mutual exclusivity validation).
 */
export const editImageSchema = editImageBaseSchema.refine(
  (data) => data.inputImagePath !== undefined || data.inputImage !== undefined,
  {
    message:
      'Edit image failed: no image provided. Provide either inputImagePath or inputImage parameter.',
    path: ['inputImagePath'],
  }
)

/**
 * TypeScript type inferred from schema
 */
export type EditImageInput = z.infer<typeof editImageSchema>

/**
 * Type for raw input before validation
 */
export type EditImageRawInput = z.input<typeof editImageSchema>

// Re-export constants used by this schema
export { ASPECT_RATIOS, INPUT_IMAGE_MIME_TYPES }
