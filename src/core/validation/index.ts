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
export type { ImageMetadata, ValidatedImageData } from './image-validator'
export {
  validateBase64Image as validateBase64ImageAdvanced,
  validateImageBuffer,
  validateImagePath as validateImagePathAdvanced,
} from './image-validator'
