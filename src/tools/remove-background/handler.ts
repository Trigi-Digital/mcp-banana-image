/**
 * Remove Background Tool Handler
 *
 * Handles the remove_background tool execution following ADR-002 tool organization.
 * Uses @imgly/background-removal-node for local ONNX-based background removal
 * that produces true RGBA transparency.
 *
 * Hybrid Approach: Primary uses @imgly, falls back to Gemini API if @imgly fails.
 *
 * @module tools/remove-background/handler
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
// NOTE: @imgly import kept for future use when stability issues are resolved
// import { removeBackground as imglyRemoveBackground } from '@imgly/background-removal-node'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import sharp from 'sharp'
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ImageProcessor } from 'src/core/image-processor'
import { createImageProcessor } from 'src/core/image-processor'
import type { ImageProvider } from 'src/core/providers'
import { createGeminiClient } from 'src/core/providers'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
import { getConfig } from 'src/shared/config'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import {
  type BaseError,
  Err,
  FileOperationError,
  InputValidationError,
  Ok,
  SecurityError,
} from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager } from 'src/shared/security'
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import { PERFORMANCE_GUARDS, removeBackgroundSchema } from './schema'
import type { AlphaVerificationResult, ValidatedInput } from './types'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
const PARAMETER_ALIASES: Record<string, string> = {
  image_path: 'imagePath',
  output_filename: 'outputFilename',
}

/**
 * Normalizes parameter aliases to canonical names
 */
function normalizeParams(params: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = { ...params }

  for (const [alias, canonical] of Object.entries(PARAMETER_ALIASES)) {
    if (alias in normalized && !(canonical in normalized)) {
      normalized[canonical] = normalized[alias]
      delete normalized[alias]
    }
  }

  return normalized
}

/**
 * Detects MIME type from file magic bytes
 */
export function detectMimeType(buffer: Buffer): string {
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const b0 = buffer[0]
  const b1 = buffer[1]
  const b2 = buffer[2]
  const b3 = buffer[3]
  const b8 = buffer[8]
  const b9 = buffer[9]
  const b10 = buffer[10]
  const b11 = buffer[11]

  if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4e && b3 === 0x47) {
    return 'png'
  }
  // JPEG: FF D8 FF
  if (b0 === 0xff && b1 === 0xd8 && b2 === 0xff) {
    return 'jpeg'
  }
  // GIF: 47 49 46 38
  if (b0 === 0x47 && b1 === 0x49 && b2 === 0x46 && b3 === 0x38) {
    return 'gif'
  }
  // WebP: 52 49 46 46 ... 57 45 42 50
  if (
    b0 === 0x52 &&
    b1 === 0x49 &&
    b2 === 0x46 &&
    b3 === 0x46 &&
    b8 === 0x57 &&
    b9 === 0x45 &&
    b10 === 0x42 &&
    b11 === 0x50
  ) {
    return 'webp'
  }
  // BMP: 42 4D
  if (b0 === 0x42 && b1 === 0x4d) {
    return 'bmp'
  }
  return 'unknown'
}

/**
 * Formats bytes into human-readable string
 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Validates file size before reading full content
 */
export async function validateFileSize(
  filePath: string
): Promise<Result<{ size: number }, InputValidationError>> {
  const stats = await fs.stat(filePath)
  if (stats.size > PERFORMANCE_GUARDS.maxInputSize) {
    return Err(
      new InputValidationError(
        `Background removal failed: file size ${formatBytes(stats.size)} exceeds 10MB limit. Resize the image before processing.`,
        'Use an image smaller than 10MB.'
      )
    )
  }
  return Ok({ size: stats.size })
}

/**
 * Validates MIME type using magic bytes
 */
export async function validateMimeType(
  filePath: string
): Promise<Result<{ mimeType: string }, InputValidationError>> {
  const handle = await fs.open(filePath, 'r')
  try {
    const buffer = Buffer.alloc(12)
    await handle.read(buffer, 0, 12, 0)
    const detectedType = detectMimeType(buffer)

    if (
      !PERFORMANCE_GUARDS.supportedFormats.includes(
        detectedType as (typeof PERFORMANCE_GUARDS.supportedFormats)[number]
      )
    ) {
      return Err(
        new InputValidationError(
          `Background removal failed: unsupported image format "${detectedType}". Supported formats: JPEG, PNG, WebP, GIF, BMP.`,
          'Convert the image to a supported format.'
        )
      )
    }
    return Ok({ mimeType: detectedType })
  } finally {
    await handle.close()
  }
}

/**
 * Resolves symlinks and validates path is within allowed directory
 */
export async function resolveAndValidatePath(
  filePath: string,
  allowedDir: string
): Promise<Result<string, SecurityError>> {
  try {
    const realPath = await fs.realpath(filePath)
    const realAllowedDir = await fs.realpath(allowedDir).catch(() => allowedDir)

    if (!realPath.startsWith(realAllowedDir) && !realPath.startsWith(process.cwd())) {
      return Err(new SecurityError('Path resolves outside allowed directory'))
    }
    return Ok(realPath)
  } catch {
    return Err(new SecurityError('Failed to resolve file path'))
  }
}

/**
 * Validates output path to prevent overwriting critical files
 */
export function validateOutputPath(outputPath: string): Result<string, SecurityError> {
  const criticalPatterns = [/package\.json$/, /tsconfig\.json$/, /\.env$/, /node_modules/]

  for (const pattern of criticalPatterns) {
    if (pattern.test(outputPath)) {
      return Err(new SecurityError('Cannot overwrite critical system files'))
    }
  }
  return Ok(outputPath)
}

/**
 * Optimizes image for processing by resizing if too large
 * CRITICAL: Always destroys Sharp instances in finally block
 */
export async function optimizeForProcessing(buffer: Buffer): Promise<Buffer> {
  const image = sharp(buffer)
  try {
    const metadata = await image.metadata()
    const width = metadata.width ?? 0
    const height = metadata.height ?? 0

    if (width > PERFORMANCE_GUARDS.maxDimensions || height > PERFORMANCE_GUARDS.maxDimensions) {
      return image
        .resize(PERFORMANCE_GUARDS.maxDimensions, PERFORMANCE_GUARDS.maxDimensions, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .toBuffer()
    }
    return buffer
  } finally {
    image.destroy()
  }
}

/**
 * Verifies alpha channel has actual transparency
 * CRITICAL: Always destroys Sharp instances in finally block
 */
export async function verifyAlphaChannel(buffer: Buffer): Promise<AlphaVerificationResult> {
  const image = sharp(buffer)
  try {
    const metadata = await image.metadata()

    if (metadata.channels !== 4) {
      return { hasAlpha: false, hasTransparency: false, transparencyRatio: 0 }
    }

    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true })
    const pixelCount = info.width * info.height

    let transparentPixels = 0
    for (let i = 3; i < data.length; i += 4) {
      const alphaValue = data[i]
      if (alphaValue !== undefined && alphaValue < 255) transparentPixels++
    }

    const transparencyRatio = transparentPixels / pixelCount
    return {
      hasAlpha: true,
      hasTransparency: transparencyRatio > 0.01,
      transparencyRatio,
    }
  } finally {
    image.destroy()
  }
}

/**
 * Removes background using @imgly library with fixed publicPath
 * NOTE: This function is disabled due to stability issues causing MCP server crashes.
 * The library loads large ONNX models which can cause process exit on resource errors.
 * Keeping for future reference when stability is resolved.
 */
export async function removeBackgroundWithImgly(
  _inputBuffer: Buffer,
  logger?: Logger
): Promise<Result<Buffer, InputValidationError>> {
  // DISABLED: @imgly causes MCP server crashes due to ONNX model loading issues
  // The library calls process.exit or has unhandled rejections that crash the server
  // Returning error immediately to trigger Gemini fallback
  logger?.debug(
    'remove-background-handler',
    '@imgly disabled due to stability issues, using Gemini fallback'
  )
  return Err(
    new InputValidationError(
      '@imgly background removal disabled: stability issues with ONNX model loading',
      'Using Gemini API for background removal.'
    )
  )

  /* Original implementation preserved for future reference:
  try {
    const inputBlob = new Blob([inputBuffer], { type: 'image/png' })

    const mainEntryPath = require.resolve('@imgly/background-removal-node')
    const distDir = path.dirname(mainEntryPath)
    const publicPath = `file://${distDir.replace(/\\/g, '/')}/`

    logger?.debug('remove-background-handler', 'Using imgly with publicPath', { publicPath })

    const resultBlob = await imglyRemoveBackground(inputBlob, {
      publicPath,
      output: {
        format: 'image/png',
        quality: 1.0,
      },
    })

    const arrayBuffer = await resultBlob.arrayBuffer()
    const outputBuffer = Buffer.from(arrayBuffer)

    return Ok(outputBuffer)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new InputValidationError(
        `@imgly background removal failed: ${message}`,
        'Falling back to Gemini API.'
      )
    )
  }
  */
}

/**
 * Removes background using Gemini API as fallback
 */
export async function removeBackgroundWithGemini(
  inputBuffer: Buffer,
  geminiClient: ImageProvider,
  logger?: Logger
): Promise<Result<Buffer, InputValidationError>> {
  try {
    logger?.info('remove-background-handler', 'Using Gemini API fallback for background removal')

    const base64Image = inputBuffer.toString('base64')

    const result = await geminiClient.generateImage({
      prompt:
        'Remove the background from this image completely. Make the background fully transparent (alpha = 0). Keep only the main subject/foreground with clean edges. Output as PNG with transparency.',
      inputImage: base64Image,
    })

    if (!result.success) {
      return Err(
        new InputValidationError(
          `Gemini background removal failed: ${result.error.message}`,
          'Try using an image with a clearer subject.'
        )
      )
    }

    return Ok(result.data.imageData)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new InputValidationError(
        `Background removal failed: ${message}. Ensure the image contains a clear subject (person, product, object).`,
        'Use an image with a distinct foreground subject.'
      )
    )
  }
}

/**
 * Hybrid background removal: tries @imgly first, falls back to Gemini API
 */
export async function removeBackgroundFromImage(
  inputBuffer: Buffer,
  geminiClient?: ImageProvider,
  logger?: Logger
): Promise<Result<Buffer, InputValidationError>> {
  // Try @imgly first (local, faster, no API cost)
  const imglyResult = await removeBackgroundWithImgly(inputBuffer, logger)

  if (imglyResult.success) {
    logger?.debug('remove-background-handler', 'Background removed successfully using @imgly')
    return imglyResult
  }

  // Log the @imgly failure
  logger?.warn('remove-background-handler', '@imgly failed, attempting Gemini fallback', {
    error: imglyResult.error.message,
  })

  // Fallback to Gemini API if available
  if (geminiClient) {
    return removeBackgroundWithGemini(inputBuffer, geminiClient, logger)
  }

  // No fallback available, return original error with enhanced message
  return Err(
    new InputValidationError(
      `Background removal failed: ${imglyResult.error.message}. Gemini API fallback not available.`,
      'Ensure @imgly/background-removal-node is properly installed or configure GEMINI_API_KEY for fallback.'
    )
  )
}

/**
 * Loads and validates input image
 */
async function loadAndValidateImage(
  imagePath: string,
  securityManager: SecurityManager
): Promise<Result<ValidatedInput, BaseError>> {
  // SSRF prevention
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return Err(
      new SecurityError(
        'Background removal failed: URLs not allowed for file paths. ' +
          'Provide a local file path instead.'
      )
    )
  }

  // Sanitize path
  const sanitizedPath = securityManager.sanitizeFilePath(imagePath)
  if (!sanitizedPath.success) {
    return Err(sanitizedPath.error)
  }

  // Resolve symlinks and validate path is within allowed directory
  const resolvedPath = await resolveAndValidatePath(sanitizedPath.data, process.cwd())
  if (!resolvedPath.success) {
    return Err(resolvedPath.error)
  }

  // Check file exists
  try {
    await fs.access(resolvedPath.data)
  } catch {
    return Err(
      new FileOperationError(
        `Background removal failed: file not found at "${imagePath}". Verify the file path is correct and provide a valid path to an existing image file.`
      )
    )
  }

  // Validate file size
  const sizeResult = await validateFileSize(resolvedPath.data)
  if (!sizeResult.success) {
    return Err(sizeResult.error)
  }

  // Validate MIME type
  const mimeResult = await validateMimeType(resolvedPath.data)
  if (!mimeResult.success) {
    return Err(mimeResult.error)
  }

  return Ok({
    path: resolvedPath.data,
    size: sizeResult.data.size,
    mimeType: mimeResult.data.mimeType,
  })
}

/**
 * Generates output filename for background-removed image
 */
function generateFilename(inputPath: string, customFilename?: string): string {
  if (customFilename) {
    const baseName = path.basename(customFilename).replace(/\.[^.]+$/, '')
    return `${baseName}.png`
  }

  const inputBaseName = path.basename(inputPath, path.extname(inputPath))
  const sanitized = inputBaseName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 30)

  return `${sanitized}-nobg-${Date.now()}.png`
}

/**
 * Dependencies for the remove background handler
 */
export interface RemoveBackgroundDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  imageProcessor: ImageProcessor
  geminiClient?: ImageProvider
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): RemoveBackgroundDeps {
  const deps: RemoveBackgroundDeps = {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
    imageProcessor: createImageProcessor(),
  }
  return deps
}

/**
 * Initializes Gemini client for fallback (lazy initialization)
 */
async function initializeGeminiClient(logger: Logger): Promise<ImageProvider | undefined> {
  const configResult = getConfig()
  if (!configResult.success) {
    logger.debug('remove-background-handler', 'Config not available for Gemini fallback')
    return undefined
  }

  const clientResult = createGeminiClient(configResult.data)
  if (!clientResult.success) {
    logger.debug('remove-background-handler', 'Gemini client not available for fallback', {
      error: clientResult.error.message,
    })
    return undefined
  }

  return clientResult.data
}

/**
 * Handles the remove_background tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleRemoveBackground(
  rawParams: Record<string, unknown>,
  deps?: Partial<RemoveBackgroundDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  // Check for deprecated parameters
  checkDeprecations('remove_background', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('remove_background', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = removeBackgroundSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Load and validate input image
  const inputResult = await loadAndValidateImage(params.imagePath, securityManager)
  if (!inputResult.success) {
    return Err(inputResult.error)
  }

  const validatedInput = inputResult.data

  logger.info('remove-background-handler', 'Processing image for background removal', {
    imagePath: validatedInput.path,
    size: formatBytes(validatedInput.size),
    mimeType: validatedInput.mimeType,
  })

  // Read input image
  const inputBuffer = await fs.readFile(validatedInput.path)

  // Optimize for processing if needed
  const optimizedBuffer = await optimizeForProcessing(inputBuffer)

  // Initialize Gemini client for fallback (lazy, only if needed)
  let geminiClient = fullDeps.geminiClient
  if (!geminiClient) {
    geminiClient = await initializeGeminiClient(logger)
  }

  // Remove background using hybrid approach (@imgly primary, Gemini fallback)
  const removalResult = await removeBackgroundFromImage(optimizedBuffer, geminiClient, logger)
  if (!removalResult.success) {
    return Err(removalResult.error)
  }

  const outputBuffer = removalResult.data

  // Verify alpha channel
  const alphaResult = await verifyAlphaChannel(outputBuffer)
  if (!alphaResult.hasTransparency) {
    logger.warn('remove-background-handler', 'Output has no transparency', {
      hasAlpha: alphaResult.hasAlpha,
      transparencyRatio: alphaResult.transparencyRatio,
    })
  }

  // Get configuration for output directory
  const configResult = getConfig()
  if (!configResult.success) {
    return Err(configResult.error)
  }

  // Generate output filename
  const fileName = generateFilename(params.imagePath, params.outputFilename)
  const outputPath = path.join(configResult.data.imageOutputDir, fileName)

  // Validate output path
  const outputValidation = validateOutputPath(outputPath)
  if (!outputValidation.success) {
    return Err(outputValidation.error)
  }

  // Sanitize output path
  const sanitizedOutputPath = securityManager.sanitizeFilePath(outputPath)
  if (!sanitizedOutputPath.success) {
    return Err(sanitizedOutputPath.error)
  }

  // Save image
  const saveResult = await fileManager.saveImage(outputBuffer, {
    outputPath: sanitizedOutputPath.data,
  })
  if (!saveResult.success) {
    return Err(saveResult.error)
  }

  logger.info('remove-background-handler', 'Background removed successfully', {
    inputPath: validatedInput.path,
    outputPath: saveResult.data.filePath,
    transparencyRatio: alphaResult.transparencyRatio.toFixed(2),
  })

  // Build response
  const response = await responseBuilder.buildSuccess(outputBuffer, saveResult.data.filePath)

  return Ok(response as CallToolResult)
}
