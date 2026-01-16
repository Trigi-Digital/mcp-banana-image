/**
 * Image Validator Module
 *
 * Provides comprehensive validation for image inputs including:
 * - Base64 encoded images
 * - File path validation
 * - Image buffer validation with Sharp metadata
 * - File loading with base64 encoding
 */

import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname } from 'node:path'
import type { Result } from 'src/shared/result-types'
import { Err, InputValidationError, Ok } from 'src/shared/result-types'
import {
  DEFAULT_VALIDATION_LIMITS,
  SUPPORTED_IMAGE_EXTENSIONS,
  SUPPORTED_MIME_TYPES,
  type SupportedImageExtension,
  type SupportedMimeType,
} from './types'

/**
 * Validated image data result
 */
export interface ValidatedImageData {
  /** Decoded image buffer */
  buffer: Buffer
  /** Original base64 string (cleaned) */
  base64: string
  /** Detected or provided MIME type (optional) */
  mimeType?: SupportedMimeType | undefined
}

/**
 * Image metadata from Sharp
 */
export interface ImageMetadata {
  /** Image width in pixels */
  width: number
  /** Image height in pixels */
  height: number
  /** Image format (e.g., 'jpeg', 'png') */
  format: string
  /** Image size in bytes */
  size: number
}

/**
 * Converts bytes to MB with proper formatting
 */
function formatFileSize(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1)
}

/**
 * Validates base64 encoded image data
 *
 * @param imageData - Base64 encoded image string
 * @param mimeType - Optional MIME type of the image
 * @returns Result with validated image data or error
 *
 * Validation includes:
 * - MIME type verification against supported types
 * - Base64 format validation
 * - Size limit check (10MB max)
 */
export function validateBase64Image(
  imageData: string,
  mimeType?: string
): Result<ValidatedImageData, InputValidationError> {
  // Validate MIME type if provided
  if (mimeType && !SUPPORTED_MIME_TYPES.includes(mimeType as SupportedMimeType)) {
    return Err(
      new InputValidationError(
        `Image validation failed: unsupported MIME type '${mimeType}'. Supported types: ${SUPPORTED_MIME_TYPES.join(', ')}.`,
        `Use one of the supported image formats: ${SUPPORTED_MIME_TYPES.join(', ')}`
      )
    )
  }

  // Remove data URI prefix if present
  const dataUriMatch = imageData.match(/^data:image\/([a-z]+);base64,/)
  let cleanedData = imageData
  let detectedMimeType = mimeType as SupportedMimeType | undefined

  if (dataUriMatch) {
    cleanedData = imageData.replace(/^data:image\/[a-z]+;base64,/, '')
    const formatFromUri = dataUriMatch[1]
    if (formatFromUri && !detectedMimeType) {
      const mimeFromUri = `image/${formatFromUri}` as SupportedMimeType
      if (SUPPORTED_MIME_TYPES.includes(mimeFromUri)) {
        detectedMimeType = mimeFromUri
      }
    }
  }

  // Validate base64 format
  const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/
  if (!base64Regex.test(cleanedData)) {
    return Err(
      new InputValidationError(
        'Image validation failed: invalid base64 encoding. The image data is not properly base64 encoded.',
        'Ensure the image is properly base64 encoded without invalid characters'
      )
    )
  }

  // Decode and check size
  let buffer: Buffer
  try {
    buffer = Buffer.from(cleanedData, 'base64')
  } catch {
    return Err(
      new InputValidationError(
        'Image validation failed: unable to decode base64 data. The encoding may be corrupted.',
        'Re-encode the image using a proper base64 encoder'
      )
    )
  }

  // Check size limit
  if (buffer.length > DEFAULT_VALIDATION_LIMITS.maxImageSize) {
    const sizeInMB = formatFileSize(buffer.length)
    const limitInMB = formatFileSize(DEFAULT_VALIDATION_LIMITS.maxImageSize)
    return Err(
      new InputValidationError(
        `Image validation failed: size ${sizeInMB}MB exceeds ${limitInMB}MB limit.`,
        `Compress the image or reduce resolution to stay below ${limitInMB}MB`
      )
    )
  }

  return Ok({
    buffer,
    base64: cleanedData,
    mimeType: detectedMimeType,
  })
}

/**
 * Validates an image file path
 *
 * @param imagePath - Path to the image file
 * @returns Result with validated path or error
 *
 * Validation includes:
 * - File existence check
 * - File extension verification
 */
export function validateImagePath(imagePath: string): Result<string, InputValidationError> {
  // Check if file exists
  if (!existsSync(imagePath)) {
    return Err(
      new InputValidationError(
        `Image validation failed: file not found at '${imagePath}'.`,
        'Provide a valid absolute path to an existing image file'
      )
    )
  }

  // Check file extension
  const ext = extname(imagePath).toLowerCase() as SupportedImageExtension
  if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext)) {
    return Err(
      new InputValidationError(
        `Image validation failed: unsupported extension '${ext}'. Supported: ${SUPPORTED_IMAGE_EXTENSIONS.join(', ')}.`,
        `Use an image with one of these extensions: ${SUPPORTED_IMAGE_EXTENSIONS.join(', ')}`
      )
    )
  }

  return Ok(imagePath)
}

/**
 * Validates an image buffer using Sharp metadata
 *
 * This function requires Sharp to be available and performs
 * comprehensive validation of image data including format detection.
 *
 * @param buffer - Image buffer to validate
 * @returns Result with image metadata or error
 */
export async function validateImageBuffer(
  buffer: Buffer
): Promise<Result<ImageMetadata, InputValidationError>> {
  // Check buffer size
  if (buffer.length === 0) {
    return Err(
      new InputValidationError(
        'Image validation failed: empty buffer. No image data provided.',
        'Provide a valid image buffer with actual image data'
      )
    )
  }

  if (buffer.length > DEFAULT_VALIDATION_LIMITS.maxImageSize) {
    const sizeInMB = formatFileSize(buffer.length)
    const limitInMB = formatFileSize(DEFAULT_VALIDATION_LIMITS.maxImageSize)
    return Err(
      new InputValidationError(
        `Image validation failed: buffer size ${sizeInMB}MB exceeds ${limitInMB}MB limit.`,
        `Compress the image or reduce resolution to stay below ${limitInMB}MB`
      )
    )
  }

  try {
    // Dynamically import sharp to avoid issues if not installed
    const sharp = await import('sharp')
    const image = sharp.default(buffer)

    try {
      const metadata = await image.metadata()

      if (!metadata.width || !metadata.height) {
        return Err(
          new InputValidationError(
            'Image validation failed: unable to determine image dimensions.',
            'Ensure the image file is not corrupted and is a valid image format'
          )
        )
      }

      if (!metadata.format) {
        return Err(
          new InputValidationError(
            'Image validation failed: unknown image format.',
            'Use a supported image format: JPEG, PNG, WebP, GIF, or BMP'
          )
        )
      }

      return Ok({
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        size: buffer.length,
      })
    } finally {
      // Always destroy Sharp instance to prevent memory leaks
      image.destroy()
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new InputValidationError(
        `Image validation failed: unable to process image. ${message}`,
        'Ensure the image is a valid, uncorrupted file in a supported format'
      )
    )
  }
}

/**
 * Loaded image data with base64 encoding and metadata
 */
export interface LoadedImageData {
  /** Base64 encoded image data (without data URI prefix) */
  base64: string
  /** Detected MIME type from file signature */
  mimeType: SupportedMimeType
  /** Image metadata (dimensions, format, size) */
  metadata: ImageMetadata
}

/**
 * Maps Sharp format string to supported MIME type
 *
 * @param format - Image format string from Sharp metadata (e.g., 'jpeg', 'png')
 * @returns Corresponding MIME type, or undefined if format is not supported
 */
function formatToMimeType(format: string): SupportedMimeType | undefined {
  const mimeMap: Record<string, SupportedMimeType> = {
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    bmp: 'image/bmp',
  }
  return mimeMap[format.toLowerCase()]
}

/**
 * Loads an image file from disk and returns base64 encoded data with metadata
 *
 * This function performs comprehensive validation:
 * 1. Validates file extension against supported types
 * 2. Checks file size BEFORE reading (10MB limit)
 * 3. Reads file and validates image format using Sharp
 * 4. Detects MIME type from file signature (magic bytes)
 *
 * @param imagePath - Path to the image file to load
 * @returns Result with base64 data, MIME type, and metadata or error
 */
export async function loadImageAsBase64(
  imagePath: string
): Promise<Result<LoadedImageData, InputValidationError>> {
  // Step 1: Validate file extension first (fast check)
  const ext = extname(imagePath).toLowerCase() as SupportedImageExtension
  if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext)) {
    return Err(
      new InputValidationError(
        `Image loading failed: unsupported extension '${ext}'. Supported: ${SUPPORTED_IMAGE_EXTENSIONS.join(', ')}.`,
        `Use an image with one of these extensions: ${SUPPORTED_IMAGE_EXTENSIONS.join(', ')}`
      )
    )
  }

  // Step 2: Check if file exists
  if (!existsSync(imagePath)) {
    return Err(
      new InputValidationError(
        `Image loading failed: file not found at '${imagePath}'.`,
        'Provide a valid absolute path to an existing image file'
      )
    )
  }

  // Step 3: Check file size BEFORE reading (prevent memory issues)
  let fileSize: number
  try {
    const fileStat = await stat(imagePath)
    fileSize = fileStat.size
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new InputValidationError(
        `Image loading failed: unable to read file stats. ${message}`,
        'Ensure the file exists and is accessible'
      )
    )
  }

  if (fileSize === 0) {
    return Err(
      new InputValidationError(
        'Image loading failed: file is empty.',
        'Provide a valid image file with actual content'
      )
    )
  }

  if (fileSize > DEFAULT_VALIDATION_LIMITS.maxImageSize) {
    const sizeInMB = formatFileSize(fileSize)
    const limitInMB = formatFileSize(DEFAULT_VALIDATION_LIMITS.maxImageSize)
    return Err(
      new InputValidationError(
        `Image loading failed: file size ${sizeInMB}MB exceeds ${limitInMB}MB limit.`,
        `Use an image smaller than ${limitInMB}MB or compress the image first`
      )
    )
  }

  // Step 4: Read file content
  let buffer: Buffer
  try {
    buffer = await readFile(imagePath)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new InputValidationError(
        `Image loading failed: unable to read file. ${message}`,
        'Ensure the file is readable and not locked by another process'
      )
    )
  }

  // Step 5: Validate image with Sharp and get metadata (includes format detection from magic bytes)
  const metadataResult = await validateImageBuffer(buffer)
  if (!metadataResult.success) {
    return Err(metadataResult.error)
  }

  // Step 6: Convert to base64 and determine MIME type from detected format
  const base64 = buffer.toString('base64')
  const mimeType = formatToMimeType(metadataResult.data.format)

  if (!mimeType) {
    return Err(
      new InputValidationError(
        `Image loading failed: unsupported image format '${metadataResult.data.format}'.`,
        'Use a supported image format: JPEG, PNG, WebP, GIF, or BMP'
      )
    )
  }

  return Ok({
    base64,
    mimeType,
    metadata: metadataResult.data,
  })
}
