/**
 * Edit Image Tool
 *
 * This module contains the tool definition exports for edit_image.
 * Provides natural language image editing capabilities.
 *
 * @module tools/edit-image
 */

// Export handler
export { handleEditImage, createDefaultDeps, type EditImageDeps } from './handler'

// Export schema and types for use by other modules
export { editImageSchema, type EditImageInput, type EditImageRawInput } from './schema'
export { ASPECT_RATIOS, INPUT_IMAGE_MIME_TYPES } from './schema'
