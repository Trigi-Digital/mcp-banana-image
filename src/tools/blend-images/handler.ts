/**
 * Blend Images Tool Handler
 *
 * Handles the blend_images tool execution following ADR-002 tool organization.
 * Uses Gemini API for AI-powered multi-image blending.
 *
 * @module tools/blend-images/handler
 */

import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ImageProvider } from 'src/core/providers/gemini/gemini-client'
import { createGeminiClient } from 'src/core/providers/gemini/gemini-client'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
import { type Config, getConfig } from 'src/shared/config'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import {
  type BaseError,
  Err,
  GeminiAPIError,
  InputValidationError,
  Ok,
} from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager } from 'src/shared/security'
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import {
  buildBlendPrompt,
  fileToBase64,
  formatBytes,
  generateOutputFilename,
  normalizeParams,
  validateAllImagePaths,
} from './helpers'
import { blendImagesSchema } from './schema'
import type { BlendMode, OutputFormat, ValidatedImageInput } from './types'

/**
 * Dependencies for the blend images handler
 */
export interface BlendImagesDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  imageClient?: ImageProvider
  config?: Config
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): BlendImagesDeps {
  const configResult = getConfig()

  // Build base deps
  const baseDeps: BlendImagesDeps = {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
  }

  // Add optional deps only if available (exactOptionalPropertyTypes compliance)
  if (configResult.success) {
    baseDeps.config = configResult.data
    const clientResult = createGeminiClient(configResult.data)
    if (clientResult.success) {
      baseDeps.imageClient = clientResult.data
    }
  }

  return baseDeps
}

/**
 * Executes blend with Gemini API
 */
async function executeBlend(
  validatedImages: ValidatedImageInput[],
  prompt: string,
  imageClient: ImageProvider,
  correlationId: string
): Promise<Result<Buffer, GeminiAPIError>> {
  // Use the image provider to generate the blended image
  // Pass the first image as inputImage for image-to-image context
  const firstImage = validatedImages[0]
  if (!firstImage) {
    return Err(
      new GeminiAPIError('Image blending failed: no images provided.', 'Provide at least 2 images.')
    )
  }

  const result = await imageClient.generateImage(
    {
      prompt,
      inputImage: await fileToBase64(firstImage.path),
    },
    correlationId
  )

  if (!result.success) {
    return Err(result.error as GeminiAPIError)
  }

  return Ok(result.data.imageData)
}

/**
 * Analyzes response for text-only content (AC 16)
 */
function analyzeBlendResponse(responseText: string | undefined): {
  isTextOnly: boolean
  reason: string
  retryable: boolean
} {
  if (!responseText) {
    return { isTextOnly: false, reason: '', retryable: false }
  }

  const lowerText = responseText.toLowerCase()

  // Content policy refusal
  if (
    lowerText.includes('cannot') ||
    lowerText.includes('unable to') ||
    lowerText.includes('policy')
  ) {
    return {
      isTextOnly: true,
      reason: 'Content policy restriction',
      retryable: false,
    }
  }

  // Technical refusal
  if (lowerText.includes('error') || lowerText.includes('failed')) {
    return {
      isTextOnly: true,
      reason: 'Technical error',
      retryable: true,
    }
  }

  return { isTextOnly: false, reason: '', retryable: false }
}

/**
 * Handles the blend_images tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleBlendImages(
  rawParams: Record<string, unknown>,
  deps?: Partial<BlendImagesDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const startTime = Date.now()
  const correlationId = crypto.randomUUID()
  const defaultDeps = createDefaultDeps()

  // Build fullDeps without explicit undefined values (exactOptionalPropertyTypes compliance)
  const fullDeps: BlendImagesDeps = {
    logger: deps?.logger ?? defaultDeps.logger,
    fileManager: deps?.fileManager ?? defaultDeps.fileManager,
    responseBuilder: deps?.responseBuilder ?? defaultDeps.responseBuilder,
    securityManager: deps?.securityManager ?? defaultDeps.securityManager,
  }

  // Add optional deps only if they have values
  const imageClient = deps?.imageClient ?? defaultDeps.imageClient
  const config = deps?.config ?? defaultDeps.config
  if (imageClient) {
    fullDeps.imageClient = imageClient
  }
  if (config) {
    fullDeps.config = config
  }

  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  logger.info('blend-images-handler', `[${correlationId}] Starting blend_images execution`)

  // Check for deprecated parameters
  checkDeprecations('blend_images', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('blend_images', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = blendImagesSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  logger.info(
    'blend-images-handler',
    `[${correlationId}] Validating ${params.imagePaths.length} image paths`
  )

  // Validate ALL image paths before loading any (Security: S1)
  const pathValidationResult = await validateAllImagePaths(params.imagePaths, securityManager)
  if (!pathValidationResult.success) {
    return Err(pathValidationResult.error)
  }

  const validatedImages = pathValidationResult.data

  logger.info(
    'blend-images-handler',
    `[${correlationId}] All ${validatedImages.length} images validated`,
    {
      totalSize: formatBytes(validatedImages.reduce((sum, img) => sum + img.size, 0)),
      mimeTypes: validatedImages.map((img) => img.mimeType),
    }
  )

  // Check for image client availability
  let activeImageClient = imageClient
  if (!activeImageClient) {
    if (!config) {
      return Err(
        new GeminiAPIError(
          'Image blending failed: configuration not available.',
          'Set GEMINI_API_KEY environment variable.'
        )
      )
    }
    const clientResult = createGeminiClient(config)
    if (!clientResult.success) {
      return Err(clientResult.error)
    }
    activeImageClient = clientResult.data
  }

  // Build the blend prompt
  const blendPrompt = buildBlendPrompt(
    params.instruction,
    params.blendMode as BlendMode,
    params.opacity
  )

  logger.info(
    'blend-images-handler',
    `[${correlationId}] Executing blend with mode: ${params.blendMode}`
  )

  // Execute the blend operation
  const blendResult = await executeBlend(
    validatedImages,
    blendPrompt,
    activeImageClient,
    correlationId
  )

  if (!blendResult.success) {
    // Check for text-only response (AC 16)
    const textAnalysis = analyzeBlendResponse(blendResult.error.message)
    if (textAnalysis.isTextOnly) {
      return Err(
        new GeminiAPIError(
          `Image blending failed: ${textAnalysis.reason}. ${blendResult.error.message}`,
          {
            code: 'BLEND_TEXT_ONLY_RESPONSE',
            suggestion: textAnalysis.retryable
              ? 'Try again with different images or instruction.'
              : 'Modify your instruction to avoid content restrictions.',
            retryable: textAnalysis.retryable,
          }
        )
      )
    }
    return Err(blendResult.error)
  }

  const blendedImageBuffer = blendResult.data

  // Determine output format - force PNG if any image has transparency (AC 15)
  const hasTransparency = validatedImages.some((img) => img.hasTransparency)
  const outputFormat: OutputFormat = hasTransparency ? 'png' : (params.outputFormat as OutputFormat)

  // Generate output filename
  const outputFilename = params.outputFilename ?? generateOutputFilename(outputFormat)

  // Get output directory from config
  const outputDir = config?.imageOutputDir ?? process.cwd()
  const outputPath = path.join(outputDir, outputFilename)

  // Save the blended image
  const saveResult = await fileManager.saveImage(blendedImageBuffer, {
    outputPath: outputPath,
    overwrite: true,
  })

  if (!saveResult.success) {
    return Err(
      new GeminiAPIError(
        `Image blending failed: could not save output file. ${saveResult.error.message}`,
        'Check disk space and write permissions.'
      )
    )
  }

  const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`

  // Add warnings if applicable
  const warnings: string[] = []
  if (hasTransparency && params.outputFormat !== 'png') {
    warnings.push(
      `Output format forced to PNG because input images contain transparency. Requested format was ${params.outputFormat}.`
    )
  }

  logger.info('blend-images-handler', `[${correlationId}] Blend completed successfully`, {
    outputPath: saveResult.data.filePath,
    processingTime,
    imagesBlended: validatedImages.length,
    blendMode: params.blendMode,
    outputFormat,
    hasTransparency,
    warnings: warnings.length > 0 ? warnings : undefined,
  })

  // Build MCP response with image content
  const response = await responseBuilder.buildSuccess(
    blendedImageBuffer,
    saveResult.data.filePath,
    { processingTimeMs: Date.now() - startTime }
  )

  return Ok(response as CallToolResult)
}

/**
 * Clears the blend cache (for testing)
 */
export function clearBlendCache(): void {
  // Currently no cache implemented for blend operations
  // Reserved for future caching implementation
}
