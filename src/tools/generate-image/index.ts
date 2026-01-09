/**
 * Generate Image Tool
 *
 * This module will contain the tool definition and handler for generate_image.
 * Currently, the handler logic is in mcpServer.ts and will be migrated here
 * in a future story (Phase 2: Tool Migration).
 *
 * @module tools/generate-image
 */

// Export schema and types for use by other modules
export { generateImageSchema, type GenerateImageInput, type GenerateImageRawInput } from './schema'
export {
  ASPECT_RATIOS,
  OUTPUT_FORMATS,
  INPUT_IMAGE_MIME_TYPES,
  COMPRESSION_PRESETS,
  IMAGE_SIZES,
} from './schema'

// TODO: Migrate handler from mcpServer.ts in Phase 2
// export { handleGenerateImage } from './handler'
