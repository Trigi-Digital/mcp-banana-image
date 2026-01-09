/**
 * Zod Schema for Generate Image Pro Tool
 *
 * Full-featured schema with all parameters for power users.
 * Re-exports the complete schema from generate-image.
 *
 * @module tools/generate-image-pro/schema
 */

import {
  ASPECT_RATIOS,
  COMPRESSION_PRESETS,
  type GenerateImageInput,
  type GenerateImageRawInput,
  IMAGE_SIZES,
  INPUT_IMAGE_MIME_TYPES,
  OUTPUT_FORMATS,
  generateImageSchema,
} from 'src/tools/generate-image/schema'
import { z } from 'zod'

/**
 * Generate Image Pro Tool Schema
 *
 * Provides full control over all image generation parameters.
 * This is the complete schema with all 14+ parameters.
 */
export const generateImageProSchema = generateImageSchema

/**
 * TypeScript type inferred from schema
 */
export type GenerateImageProInput = GenerateImageInput

/**
 * Type for raw input before validation
 */
export type GenerateImageProRawInput = GenerateImageRawInput

// Re-export constants for convenience
export { ASPECT_RATIOS, COMPRESSION_PRESETS, IMAGE_SIZES, INPUT_IMAGE_MIME_TYPES, OUTPUT_FORMATS }
