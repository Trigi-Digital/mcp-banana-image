/**
 * Generate Image Pro Tool
 *
 * Full-featured image generation with complete control over all parameters.
 * The handler is registered at runtime via mcpServer.initialize().
 *
 * @module tools/generate-image-pro
 */

// Export handler for use by server and tests
export { handleGenerateImagePro, type GenerateImageDeps } from './handler'

// Export schema and types for use by other modules
export {
  generateImageProSchema,
  type GenerateImageProInput,
  type GenerateImageProRawInput,
} from './schema'
export {
  ASPECT_RATIOS,
  OUTPUT_FORMATS,
  INPUT_IMAGE_MIME_TYPES,
  COMPRESSION_PRESETS,
  IMAGE_SIZES,
} from './schema'
