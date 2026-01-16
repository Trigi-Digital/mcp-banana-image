/**
 * Generate Image Tool
 *
 * This module contains the tool definition exports for generate_image.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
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
  STYLE_PRESETS,
} from './schema'

// Export handler and dependencies
export {
  handleGenerateImage,
  createDefaultDeps,
  type GenerateImageDeps,
} from './handler'
