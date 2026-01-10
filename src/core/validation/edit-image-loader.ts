/**
 * Edit Image Loader Module
 *
 * Orchestrates loading and validation of input images for edit operations.
 * Integrates SecurityManager for path validation and image-validator for content validation.
 *
 * Security features:
 * - Path traversal prevention
 * - SSRF prevention (URL blocking)
 * - File size validation before reading
 * - MIME type verification from file signature
 */

import type { Result } from 'src/shared/result-types'
import { Err, InputValidationError, Ok, SecurityError } from 'src/shared/result-types'
import { createSecurityManager } from 'src/shared/security/security-manager'
import { loadImageAsBase64, validateBase64Image } from './image-validator'
import type { SupportedMimeType } from './types'

/**
 * Prepared edit input ready for API call
 */
export interface PreparedEditInput {
  /** Base64 encoded image data (without data URI prefix) */
  base64: string
  /** Detected MIME type from file signature */
  mimeType: SupportedMimeType
  /** Image dimensions and format info */
  width: number
  height: number
  /** Image size in bytes */
  size: number
}

/**
 * Edit image loader configuration
 */
export interface EditImageLoaderConfig {
  /** Allowed base paths for file access */
  allowedBasePaths?: string[]
}

/**
 * Error type union for edit image loading
 */
export type EditImageLoadError = InputValidationError | SecurityError

/**
 * Load and validate an image for editing from a file path
 *
 * Performs comprehensive validation:
 * 1. Security validation (path traversal, SSRF)
 * 2. File existence and extension check
 * 3. File size check before reading
 * 4. Image format validation with Sharp
 * 5. MIME type detection from magic bytes
 *
 * @param imagePath - Path to the image file to load
 * @param config - Optional loader configuration
 * @returns Result with prepared edit input or error
 */
export async function loadEditImageFromPath(
  imagePath: string,
  config?: EditImageLoaderConfig
): Promise<Result<PreparedEditInput, EditImageLoadError>> {
  const securityManager = config?.allowedBasePaths
    ? createSecurityManager({ allowedBasePaths: config.allowedBasePaths })
    : createSecurityManager()

  // Step 1: Security validation - path traversal and SSRF prevention
  const pathResult = securityManager.validatePath(imagePath)
  if (!pathResult.success) {
    // Wrap with edit-specific context
    return Err(
      new SecurityError(
        `Edit image loading failed: ${pathResult.error.message.replace('Path validation failed: ', '')}`
      )
    )
  }

  // Step 2: Load and validate image
  const loadResult = await loadImageAsBase64(pathResult.data)
  if (!loadResult.success) {
    // Wrap with edit-specific context
    return Err(
      new InputValidationError(
        loadResult.error.message.replace('Image loading failed:', 'Edit image loading failed:'),
        loadResult.error.suggestion
      )
    )
  }

  return Ok({
    base64: loadResult.data.base64,
    mimeType: loadResult.data.mimeType,
    width: loadResult.data.metadata.width,
    height: loadResult.data.metadata.height,
    size: loadResult.data.metadata.size,
  })
}

/**
 * Validate and prepare base64 image data for editing
 *
 * @param base64Data - Base64 encoded image data (may include data URI prefix)
 * @param mimeType - Optional MIME type override
 * @returns Result with prepared edit input or error
 */
export async function loadEditImageFromBase64(
  base64Data: string,
  mimeType?: SupportedMimeType
): Promise<Result<PreparedEditInput, EditImageLoadError>> {
  // Step 1: Validate base64 format and decode
  const validateResult = validateBase64Image(base64Data, mimeType)
  if (!validateResult.success) {
    return Err(
      new InputValidationError(
        validateResult.error.message.replace(
          'Image validation failed:',
          'Edit image validation failed:'
        ),
        validateResult.error.suggestion
      )
    )
  }

  // Step 2: Validate image content with Sharp
  const sharp = await import('sharp')
  const image = sharp.default(validateResult.data.buffer)

  try {
    const metadata = await image.metadata()

    if (!metadata.width || !metadata.height) {
      return Err(
        new InputValidationError(
          'Edit image validation failed: unable to determine image dimensions.',
          'Ensure the image is not corrupted and is a valid image format'
        )
      )
    }

    if (!metadata.format) {
      return Err(
        new InputValidationError(
          'Edit image validation failed: unknown image format.',
          'Use a supported image format: JPEG, PNG, WebP, GIF, or BMP'
        )
      )
    }

    // Determine MIME type from validated data or metadata
    const format = metadata.format
    const formatMimeMap: Record<string, SupportedMimeType> = {
      jpeg: 'image/jpeg',
      jpg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
      bmp: 'image/bmp',
    }

    const detectedMimeType: SupportedMimeType =
      validateResult.data.mimeType ?? formatMimeMap[format] ?? 'image/png'

    return Ok({
      base64: validateResult.data.base64,
      mimeType: detectedMimeType,
      width: metadata.width,
      height: metadata.height,
      size: validateResult.data.buffer.length,
    })
  } finally {
    image.destroy()
  }
}

/**
 * Load and prepare an edit image from either file path or base64 data
 *
 * This is the main entry point for loading edit images.
 * It handles both input methods and returns a unified PreparedEditInput.
 *
 * @param inputImagePath - Path to image file (optional if inputImage provided)
 * @param inputImage - Base64 encoded image data (optional if inputImagePath provided)
 * @param inputImageMimeType - MIME type hint for base64 data
 * @param config - Optional loader configuration
 * @returns Result with prepared edit input or error
 */
export async function loadEditImage(
  inputImagePath?: string,
  inputImage?: string,
  inputImageMimeType?: SupportedMimeType,
  config?: EditImageLoaderConfig
): Promise<Result<PreparedEditInput, EditImageLoadError>> {
  // Validate that at least one input is provided
  if (!inputImagePath && !inputImage) {
    return Err(
      new InputValidationError(
        'Edit image loading failed: no image provided. ' +
          'Provide either inputImagePath or inputImage parameter.',
        'Supply either a file path (inputImagePath) or base64 data (inputImage)'
      )
    )
  }

  // Prefer file path if both are provided (file path is more reliable)
  if (inputImagePath) {
    return loadEditImageFromPath(inputImagePath, config)
  }

  // Load from base64
  return loadEditImageFromBase64(inputImage!, inputImageMimeType)
}

/**
 * Factory function to create an edit image loader with configuration
 */
export function createEditImageLoader(config?: EditImageLoaderConfig) {
  return {
    loadFromPath: (imagePath: string) => loadEditImageFromPath(imagePath, config),
    loadFromBase64: (base64Data: string, mimeType?: SupportedMimeType) =>
      loadEditImageFromBase64(base64Data, mimeType),
    load: (inputImagePath?: string, inputImage?: string, inputImageMimeType?: SupportedMimeType) =>
      loadEditImage(inputImagePath, inputImage, inputImageMimeType, config),
  }
}
