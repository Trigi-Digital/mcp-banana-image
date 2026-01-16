/**
 * Input validation module for MCP server
 * Validates user inputs according to Gemini API and business requirements
 */

import { existsSync } from 'node:fs'
import { extname } from 'node:path'
import type { Result } from 'src/shared/result-types'
import { Err, InputValidationError, Ok } from 'src/shared/result-types'
import type {
  AspectRatio,
  CompressionPreset,
  GenerateImageParams,
  OutputFormat,
} from 'src/shared/types/mcp'
import {
  DEFAULT_VALIDATION_LIMITS,
  SUPPORTED_IMAGE_EXTENSIONS,
  SUPPORTED_MIME_TYPES,
} from './types'

// Constants for validation
const SUPPORTED_ASPECT_RATIOS: readonly AspectRatio[] = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
] as const

const SUPPORTED_OUTPUT_FORMATS: readonly OutputFormat[] = ['png', 'jpeg', 'webp', 'avif'] as const

const SUPPORTED_COMPRESSION_PRESETS: readonly CompressionPreset[] = [
  'lossless',
  'high',
  'balanced',
  'maximum',
] as const

/**
 * Converts bytes to MB with proper formatting
 */
function formatFileSize(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1)
}

/**
 * Validates prompt text for length constraints
 */
export function validatePrompt(prompt: string): Result<string, InputValidationError> {
  const { promptMinLength, promptMaxLength } = DEFAULT_VALIDATION_LIMITS

  if (prompt.length < promptMinLength || prompt.length > promptMaxLength) {
    return Err(
      new InputValidationError(
        `Prompt validation failed: must be between ${promptMinLength} and ${promptMaxLength} characters. Current length: ${prompt.length}.`,
        prompt.length === 0
          ? 'Provide a descriptive prompt for image generation.'
          : `Shorten your prompt by ${prompt.length - promptMaxLength} characters.`
      )
    )
  }

  return Ok(prompt)
}

/**
 * Validates base64 encoded image data
 * @param imageData - Base64 encoded image string
 * @param mimeType - MIME type of the image
 * @returns Result with validated Buffer or error
 */
export function validateBase64Image(
  imageData?: string,
  mimeType?: string
): Result<Buffer | undefined, InputValidationError> {
  // If no image data provided, it's valid (optional parameter)
  if (!imageData) {
    return Ok(undefined)
  }

  // Validate MIME type if provided
  if (
    mimeType &&
    !SUPPORTED_MIME_TYPES.includes(mimeType as (typeof SUPPORTED_MIME_TYPES)[number])
  ) {
    return Err(
      new InputValidationError(
        `Unsupported MIME type: ${mimeType}. Supported types: ${SUPPORTED_MIME_TYPES.join(', ')}`,
        `Please provide an image with one of these MIME types: ${SUPPORTED_MIME_TYPES.join(', ')}`
      )
    )
  }

  // Check if it's valid base64
  // Remove data URI prefix if present
  const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/
  const cleanedData = imageData.replace(/^data:image\/[a-z]+;base64,/, '')

  if (!base64Regex.test(cleanedData)) {
    return Err(
      new InputValidationError(
        'Base64 validation failed: invalid encoding format.',
        'Provide a valid base64 encoded image string'
      )
    )
  }

  // Decode and check size
  let buffer: Buffer
  try {
    buffer = Buffer.from(cleanedData, 'base64')

    if (buffer.length > DEFAULT_VALIDATION_LIMITS.maxImageSize) {
      const sizeInMB = formatFileSize(buffer.length)
      const limitInMB = formatFileSize(DEFAULT_VALIDATION_LIMITS.maxImageSize)
      return Err(
        new InputValidationError(
          `Image size exceeds ${limitInMB}MB limit. Current size: ${sizeInMB}MB`,
          `Please compress your image or reduce its resolution to stay below ${limitInMB}MB`
        )
      )
    }
  } catch {
    return Err(
      new InputValidationError(
        'Failed to decode base64 image',
        'Please ensure the image is properly base64 encoded'
      )
    )
  }

  return Ok(buffer)
}

/**
 * Validates input image path
 * @param imagePath - Path to the input image file
 * @returns Result with validated path or error
 */
export function validateImagePath(
  imagePath?: string
): Result<string | undefined, InputValidationError> {
  // If no path provided, it's valid (optional parameter)
  if (!imagePath) {
    return Ok(undefined)
  }

  // Check if file exists
  if (!existsSync(imagePath)) {
    return Err(
      new InputValidationError(
        `Input image file not found: ${imagePath}`,
        'Please provide a valid absolute path to an existing image file'
      )
    )
  }

  // Check file extension
  const ext = extname(imagePath).toLowerCase()
  if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext as (typeof SUPPORTED_IMAGE_EXTENSIONS)[number])) {
    return Err(
      new InputValidationError(
        `Unsupported image format: ${ext}. Supported formats: ${SUPPORTED_IMAGE_EXTENSIONS.join(', ')}`,
        `Please provide an image with one of these extensions: ${SUPPORTED_IMAGE_EXTENSIONS.join(', ')}`
      )
    )
  }

  return Ok(imagePath)
}

/**
 * Validates output format parameter
 */
export function validateOutputFormat(
  format?: OutputFormat
): Result<OutputFormat | undefined, InputValidationError> {
  if (!format) {
    return Ok(undefined)
  }

  if (!SUPPORTED_OUTPUT_FORMATS.includes(format)) {
    return Err(
      new InputValidationError(
        `Invalid output format: ${format}. Supported formats: ${SUPPORTED_OUTPUT_FORMATS.join(', ')}`,
        `Use one of: ${SUPPORTED_OUTPUT_FORMATS.join(', ')}`
      )
    )
  }

  return Ok(format)
}

/**
 * Validates compression preset parameter
 */
export function validateCompressionPreset(
  preset?: CompressionPreset
): Result<CompressionPreset | undefined, InputValidationError> {
  if (!preset) {
    return Ok(undefined)
  }

  if (!SUPPORTED_COMPRESSION_PRESETS.includes(preset)) {
    return Err(
      new InputValidationError(
        `Invalid compression preset: ${preset}. Supported presets: ${SUPPORTED_COMPRESSION_PRESETS.join(', ')}`,
        `Use one of: ${SUPPORTED_COMPRESSION_PRESETS.join(', ')}`
      )
    )
  }

  return Ok(preset)
}

/**
 * Validates quality parameter
 */
export function validateQuality(
  quality?: number
): Result<number | undefined, InputValidationError> {
  if (quality === undefined) {
    return Ok(undefined)
  }

  const { qualityMin, qualityMax } = DEFAULT_VALIDATION_LIMITS

  if (typeof quality !== 'number' || !Number.isInteger(quality)) {
    return Err(
      new InputValidationError(
        'Quality must be an integer',
        `Provide an integer value between ${qualityMin} and ${qualityMax}`
      )
    )
  }

  if (quality < qualityMin || quality > qualityMax) {
    return Err(
      new InputValidationError(
        `Quality must be between ${qualityMin} and ${qualityMax}. Provided: ${quality}`,
        `Use a value between ${qualityMin} (maximum compression) and ${qualityMax} (best quality)`
      )
    )
  }

  return Ok(quality)
}

/**
 * Validates complete GenerateImageParams object
 */
export function validateGenerateImageParams(
  params: GenerateImageParams
): Result<GenerateImageParams, InputValidationError> {
  // Validate prompt
  const promptResult = validatePrompt(params.prompt)
  if (!promptResult.success) {
    return Err(promptResult.error)
  }

  // Validate input image path if provided
  const imagePathResult = validateImagePath(params.inputImagePath)
  if (!imagePathResult.success) {
    return Err(imagePathResult.error)
  }

  // Validate blendImages parameter
  if (params.blendImages !== undefined && typeof params.blendImages !== 'boolean') {
    return Err(
      new InputValidationError(
        'blendImages must be a boolean value',
        'Use true or false for blendImages parameter to enable/disable multi-image blending'
      )
    )
  }

  // Validate maintainCharacterConsistency parameter
  if (
    params.maintainCharacterConsistency !== undefined &&
    typeof params.maintainCharacterConsistency !== 'boolean'
  ) {
    return Err(
      new InputValidationError(
        'maintainCharacterConsistency must be a boolean value',
        'Use true or false for maintainCharacterConsistency parameter to enable/disable character consistency'
      )
    )
  }

  // Validate useWorldKnowledge parameter
  if (params.useWorldKnowledge !== undefined && typeof params.useWorldKnowledge !== 'boolean') {
    return Err(
      new InputValidationError(
        'useWorldKnowledge must be a boolean value',
        'Use true or false for useWorldKnowledge parameter to enable/disable world knowledge integration'
      )
    )
  }

  // Validate input image data if provided
  if (params.inputImage || params.inputImageMimeType) {
    const imageResult = validateBase64Image(params.inputImage, params.inputImageMimeType)
    if (!imageResult.success) {
      return Err(imageResult.error)
    }
  }

  // Validate aspectRatio parameter
  if (params.aspectRatio && !SUPPORTED_ASPECT_RATIOS.includes(params.aspectRatio)) {
    return Err(
      new InputValidationError(
        `Invalid aspect ratio: ${params.aspectRatio}. Supported values: ${SUPPORTED_ASPECT_RATIOS.join(', ')}`,
        `Please use one of the supported aspect ratios: ${SUPPORTED_ASPECT_RATIOS.join(', ')}`
      )
    )
  }

  // Validate outputFormat parameter
  const formatResult = validateOutputFormat(params.outputFormat)
  if (!formatResult.success) {
    return Err(formatResult.error)
  }

  // Validate compressionPreset parameter
  const presetResult = validateCompressionPreset(params.compressionPreset)
  if (!presetResult.success) {
    return Err(presetResult.error)
  }

  // Validate quality parameter
  const qualityResult = validateQuality(params.quality)
  if (!qualityResult.success) {
    return Err(qualityResult.error)
  }

  // Validate quality + lossless conflict
  if (params.quality !== undefined && params.compressionPreset === 'lossless') {
    return Err(
      new InputValidationError(
        'Cannot specify custom quality with lossless compression preset',
        'Remove quality parameter when using lossless preset, or use a different preset'
      )
    )
  }

  // F4 [High]: Validate JPEG + lossless conflict
  // JPEG is inherently lossy and cannot support true lossless compression
  if (params.outputFormat === 'jpeg' && params.compressionPreset === 'lossless') {
    return Err(
      new InputValidationError(
        'JPEG format does not support lossless compression',
        'Use PNG or WebP format for lossless output, or choose a different compression preset for JPEG'
      )
    )
  }

  return Ok(params)
}
