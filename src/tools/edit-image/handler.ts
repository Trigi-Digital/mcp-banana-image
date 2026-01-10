/**
 * Edit Image Tool Handler
 *
 * Handles the edit_image tool execution following ADR-002 tool organization.
 * Implements image loading, edit prompt construction, and response building.
 *
 * @module tools/edit-image/handler
 */

import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/business/fileManager'
import { createFileManager } from 'src/business/fileManager'
import type { ResponseBuilder } from 'src/business/responseBuilder'
import { createResponseBuilder } from 'src/business/responseBuilder'
import type { ImageProvider } from 'src/core/providers'
import { createGeminiClient } from 'src/core/providers'
import { type PreparedEditInput, loadEditImage } from 'src/core/validation'
import { ErrorHandler } from 'src/server/errorHandler'
import { getConfig } from 'src/shared/config'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import { type BaseError, Err, InputValidationError, Ok } from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager, sanitizePrompt } from 'src/shared/security'
import type { EditImageInput } from './schema'
import { ASPECT_RATIOS, editImageSchema } from './schema'

/**
 * Dependencies for the edit image handler
 */
export interface EditImageDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  geminiClient?: ImageProvider
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): EditImageDeps {
  return {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
  }
}

/**
 * Parameter alias normalization map for edit_image
 */
const EDIT_PARAMETER_ALIASES: Record<string, string> = {
  image_path: 'inputImagePath',
  imagePath: 'inputImagePath',
  input_image_path: 'inputImagePath',
  edit_prompt: 'editPrompt',
  instruction: 'editPrompt',
  prompt: 'editPrompt',
  aspect_ratio: 'aspectRatio',
  preserve_style: 'preserveStyle',
  file_name: 'fileName',
  input_image: 'inputImage',
  input_image_mime_type: 'inputImageMimeType',
}

/**
 * Normalizes parameter aliases to canonical names
 */
function normalizeParams(params: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = { ...params }

  for (const [alias, canonical] of Object.entries(EDIT_PARAMETER_ALIASES)) {
    if (alias in normalized && !(canonical in normalized)) {
      normalized[canonical] = normalized[alias]
      delete normalized[alias]
    }
  }

  return normalized
}

/**
 * Builds the edit prompt with optional style preservation modifier
 */
function buildEditPrompt(instruction: string, preserveStyle: boolean): string {
  if (preserveStyle) {
    return `Edit this image following these instructions while preserving the original artistic style, color palette, and aesthetic: ${instruction}`
  }
  return instruction
}

/**
 * Validates aspect ratio and returns helpful error if invalid
 */
function validateAspectRatio(
  aspectRatio: string | undefined,
  logger: Logger
): Result<string | undefined, BaseError> {
  if (!aspectRatio) {
    return Ok(undefined)
  }

  const validRatios = ASPECT_RATIOS as readonly string[]
  if (!validRatios.includes(aspectRatio)) {
    logger.warn('edit-image-handler', 'Invalid aspect ratio', { aspectRatio, validRatios })
    return Err(
      new InputValidationError(
        `Edit image failed: invalid aspect ratio '${aspectRatio}'. Use one of the supported ratios: ${validRatios.join(', ')}.`,
        `Use one of the supported aspect ratios: ${validRatios.join(', ')}`
      )
    )
  }

  return Ok(aspectRatio)
}

/**
 * Validates edit image input parameters
 */
function validateEditImageParams(
  params: Record<string, unknown>
): Result<EditImageInput, BaseError> {
  const parseResult = editImageSchema.safeParse(params)

  if (!parseResult.success) {
    const firstError = parseResult.error.issues[0]
    const errorMessage = firstError?.message ?? 'Invalid input parameters'
    return Err(
      new InputValidationError(
        `Edit image failed: ${errorMessage}`,
        'Check the input parameters and try again'
      )
    )
  }

  return Ok(parseResult.data)
}

/**
 * Initializes lazy-loaded Gemini client
 */
async function initializeClient(deps: EditImageDeps): Promise<Result<ImageProvider, BaseError>> {
  const configResult = getConfig()
  if (!configResult.success) {
    return Err(configResult.error)
  }

  // Initialize image client if not provided
  let geminiClient = deps.geminiClient
  if (!geminiClient) {
    const clientResult = createGeminiClient(configResult.data)
    if (!clientResult.success) {
      return Err(clientResult.error)
    }
    geminiClient = clientResult.data
  }

  return Ok(geminiClient)
}

/**
 * Handles the edit_image tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleEditImage(
  rawParams: Record<string, unknown>,
  deps?: Partial<EditImageDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  const result = await ErrorHandler.wrapWithResultType(async () => {
    // Normalize parameter aliases
    const params = normalizeParams(rawParams)

    // Validate input
    const validationResult = validateEditImageParams(params)
    if (!validationResult.success) {
      throw validationResult.error
    }

    const validatedParams = validationResult.data

    // Sanitize edit prompt for security
    const sanitizedPrompt = sanitizePrompt(validatedParams.editPrompt)

    // Validate aspect ratio
    const aspectRatioResult = validateAspectRatio(validatedParams.aspectRatio, logger)
    if (!aspectRatioResult.success) {
      throw aspectRatioResult.error
    }

    // Get configuration
    const configResult = getConfig()
    if (!configResult.success) {
      throw configResult.error
    }

    // Load the input image using edit-image-loader
    const loadResult = await loadEditImage(
      validatedParams.inputImagePath,
      validatedParams.inputImage,
      validatedParams.inputImageMimeType
    )

    if (!loadResult.success) {
      throw loadResult.error
    }

    const preparedInput: PreparedEditInput = loadResult.data

    logger.info('edit-image-handler', 'Image loaded for editing', {
      width: preparedInput.width,
      height: preparedInput.height,
      mimeType: preparedInput.mimeType,
      size: preparedInput.size,
    })

    // Initialize Gemini client
    const clientResult = await initializeClient(fullDeps)
    if (!clientResult.success) {
      throw clientResult.error
    }
    const geminiClient = clientResult.data

    // Build edit prompt with style preservation modifier
    const preserveStyle = validatedParams.preserveStyle ?? true
    const editPrompt = buildEditPrompt(sanitizedPrompt, preserveStyle)

    logger.info('edit-image-handler', 'Sending edit request', {
      promptLength: editPrompt.length,
      preserveStyle,
      aspectRatio: aspectRatioResult.data,
    })

    // Generate edited image using Gemini with input image
    const generationResult = await geminiClient.generateImage({
      prompt: editPrompt,
      inputImage: preparedInput.base64,
      ...(aspectRatioResult.data && { aspectRatio: aspectRatioResult.data }),
    })

    if (!generationResult.success) {
      // Wrap API error with edit-specific context per AC#5:
      // Include what went wrong, suggestion to simplify, AND example of valid instruction
      const apiError = generationResult.error
      throw new InputValidationError(
        `Edit image failed: ${apiError.message}. Simplify the edit instruction or break it into smaller steps. Example: "remove the background" or "make the sky more blue".`,
        'Try a simpler edit instruction. Valid examples: "remove background", "add sunset lighting", "crop to square"'
      )
    }

    // Generate filename
    const sanitizedFileName = validatedParams.fileName
      ? path.basename(validatedParams.fileName).replace(/\.[^.]+$/, '')
      : `edited-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
    const fileName = `${sanitizedFileName}.png`

    const outputPath = path.join(configResult.data.imageOutputDir, fileName)

    // Validate output path
    const sanitizedPath = securityManager.sanitizeFilePath(outputPath)
    if (!sanitizedPath.success) {
      throw sanitizedPath.error
    }

    // Save edited image
    const saveResult = await fileManager.saveImage(generationResult.data.imageData, {
      outputPath: sanitizedPath.data,
    })
    if (!saveResult.success) {
      throw saveResult.error
    }

    logger.info('edit-image-handler', 'Edited image saved', {
      filePath: saveResult.data.filePath,
    })

    // Build response
    const response = responseBuilder.buildSuccessResponse(
      generationResult.data,
      saveResult.data.filePath
    )

    return response
  }, 'edit-image-handler')

  if (result.ok) {
    return Ok(result.value as CallToolResult)
  }

  return Err(result.error as BaseError)
}
