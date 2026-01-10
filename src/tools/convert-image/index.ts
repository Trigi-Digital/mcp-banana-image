/**
 * Convert Image Tool
 *
 * This module contains the tool definition exports for convert_image.
 * Implements format conversion without AI processing using Sharp-based ImageProcessor.
 *
 * @module tools/convert-image
 */

// Export handler and dependencies
export { handleConvertImage, createDefaultDeps, type ConvertImageDeps } from './handler'

// Export schema and types for use by other modules
export { convertImageSchema, type ConvertImageInput, type ConvertImageRawInput } from './schema'
export { COMPRESSION_PRESETS, OUTPUT_FORMATS } from './schema'
