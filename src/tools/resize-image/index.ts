/**
 * Resize Image Tool
 *
 * This module contains the tool definition exports for resize_image.
 * Implements image resizing without AI processing using Sharp-based ImageProcessor.
 *
 * @module tools/resize-image
 */

export { handleResizeImage, createDefaultDeps, type ResizeImageDeps } from './handler'

export { resizeImageSchema, type ResizeImageInput, type ResizeImageRawInput } from './schema'
