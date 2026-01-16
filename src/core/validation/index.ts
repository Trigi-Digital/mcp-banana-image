/**
 * Validation Module - Public Exports
 *
 * Provides input validation functions for MCP server.
 * All validation functions return Result<T, InputValidationError>.
 */

// Types
export type {
  SupportedImageExtension,
  SupportedMimeType,
  ValidationLimits,
} from './types'
export {
  DEFAULT_VALIDATION_LIMITS,
  SUPPORTED_IMAGE_EXTENSIONS,
  SUPPORTED_MIME_TYPES,
} from './types'

// Input Validator Functions
export {
  validateBase64Image,
  validateCompressionPreset,
  validateGenerateImageParams,
  validateImagePath,
  validateOutputFormat,
  validatePrompt,
  validateQuality,
} from './input-validator'

// Image Validator Functions (advanced validation with metadata)
export type { ImageMetadata, LoadedImageData, ValidatedImageData } from './image-validator'
export {
  loadImageAsBase64,
  validateBase64Image as validateBase64ImageAdvanced,
  validateImageBuffer,
  validateImagePath as validateImagePathAdvanced,
} from './image-validator'

// Edit Image Loader Functions (orchestrates SecurityManager + validation)
export type {
  EditImageLoaderConfig,
  EditImageLoadError,
  PreparedEditInput,
} from './edit-image-loader'
export {
  createEditImageLoader,
  loadEditImage,
  loadEditImageFromBase64,
  loadEditImageFromPath,
} from './edit-image-loader'
