/**
 * Style Transfer Tool Handler
 *
 * Handles the style_transfer tool execution following ADR-002 tool organization.
 * Uses Gemini API for AI-powered style transfer with reference images.
 *
 * @module tools/style-transfer/handler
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
  buildImageToImagePrompt,
  buildMultiStylePrompt,
  buildTextToImagePrompt,
  calculateTimeout,
  generateOutputFilename,
  getStyleAnalysisPrompt,
  loadStyleImages,
  normalizeParams,
  parseStyleAnalysisResponse,
  validateContentImage,
  withRetry,
  withSharp,
} from './helpers'
import { PERFORMANCE_GUARDS, styleTransferSchema } from './schema'
import type { PreserveElement, StyleAspect } from './types'

/**
 * Dependencies for the style transfer handler
 */
export interface StyleTransferDeps {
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
export function createDefaultDeps(): StyleTransferDeps {
  const configResult = getConfig()

  const baseDeps: StyleTransferDeps = {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
  }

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
 * Timeout error for style transfer operations
 */
class StyleTransferTimeoutError extends GeminiAPIError {
  constructor(timeoutMs: number) {
    super(
      `Style transfer timed out after ${(timeoutMs / 1000).toFixed(0)} seconds.`,
      'Try with simpler style reference or smaller content.'
    )
    this.name = 'StyleTransferTimeoutError'
  }
}

/**
 * Generates styled image with timeout protection
 */
async function generateWithTimeout(
  prompt: string,
  styleImages: string[],
  contentImage: string | null,
  imageClient: ImageProvider,
  timeoutMs: number,
  correlationId: string
): Promise<Result<Buffer, GeminiAPIError>> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new StyleTransferTimeoutError(timeoutMs))
    }, timeoutMs)
  })

  try {
    // Build input for Gemini - first style image is primary reference
    const primaryStyle = styleImages[0]
    if (!primaryStyle) {
      return Err(
        new GeminiAPIError(
          'No style reference image provided.',
          'Provide at least one style image.'
        )
      )
    }

    const generateOptions: { prompt: string; inputImage?: string } = { prompt }

    // For image-to-image, use content image as input
    if (contentImage !== null) {
      generateOptions.inputImage = contentImage
    } else {
      // For text-to-styled, use style reference as input context
      generateOptions.inputImage = primaryStyle
    }

    const result = await Promise.race([
      imageClient.generateImage(generateOptions, correlationId),
      timeoutPromise,
    ])

    if (!result.success) {
      return Err(result.error as GeminiAPIError)
    }

    return Ok(result.data.imageData)
  } catch (error) {
    if (error instanceof StyleTransferTimeoutError) {
      return Err(error)
    }
    return Err(
      new GeminiAPIError(
        `Style transfer failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Try again with simpler parameters.'
      )
    )
  }
}

/**
 * Handles style analysis without generation (AC-23, AC-28)
 */
async function handleStyleAnalysis(
  styleImageBase64: string,
  imageClient: ImageProvider,
  correlationId: string,
  deps: StyleTransferDeps
): Promise<Result<CallToolResult, BaseError>> {
  const { logger } = deps
  const startTime = Date.now()

  logger.info('style-transfer-handler', `[${correlationId}] Analyzing style only`)

  const analysisPrompt = getStyleAnalysisPrompt()

  try {
    const result = await imageClient.generateImage(
      { prompt: analysisPrompt, inputImage: styleImageBase64 },
      correlationId
    )

    if (!result.success) {
      return Err(
        new GeminiAPIError(
          'Style analysis failed: could not analyze style reference.',
          'Try with a clearer style reference image.'
        )
      )
    }

    // Parse the text response into structured format
    // For style analysis, Gemini returns text description
    const responseText = result.data.imageData.toString('utf-8')
    const analysisResponse = parseStyleAnalysisResponse(responseText)

    const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`

    logger.info('style-transfer-handler', `[${correlationId}] Style analysis completed`, {
      processingTime,
      complexity: analysisResponse.styleComplexity,
      paletteSize: analysisResponse.extractedPalette.length,
    })

    // Build text-only response for analysis
    // Note: analyzed property comes from analysisResponse
    const responseData = {
      schemaVersion: '1.0.0',
      success: true,
      ...analysisResponse,
      processingTime,
      correlationId,
    }

    const response: CallToolResult = {
      content: [
        {
          type: 'text',
          text: JSON.stringify(responseData, null, 2),
        },
      ],
      isError: false,
    }

    return Ok(response)
  } catch (error) {
    return Err(
      new GeminiAPIError(
        `Style analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Try again with a different style reference.'
      )
    )
  }
}

/**
 * Handles the style_transfer tool execution
 */
export async function handleStyleTransfer(
  rawParams: Record<string, unknown>,
  deps?: Partial<StyleTransferDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const startTime = Date.now()
  const correlationId = crypto.randomUUID()
  const defaultDeps = createDefaultDeps()

  const fullDeps: StyleTransferDeps = {
    logger: deps?.logger ?? defaultDeps.logger,
    fileManager: deps?.fileManager ?? defaultDeps.fileManager,
    responseBuilder: deps?.responseBuilder ?? defaultDeps.responseBuilder,
    securityManager: deps?.securityManager ?? defaultDeps.securityManager,
  }

  const imageClient = deps?.imageClient ?? defaultDeps.imageClient
  const config = deps?.config ?? defaultDeps.config
  if (imageClient) {
    fullDeps.imageClient = imageClient
  }
  if (config) {
    fullDeps.config = config
  }

  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  logger.info('style-transfer-handler', `[${correlationId}] Starting style_transfer`)

  // Check for deprecated parameters
  checkDeprecations('style_transfer', rawParams)
  const mappedParams = mapDeprecatedParams('style_transfer', { ...rawParams })
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = styleTransferSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Determine style reference mode (single vs multiple)
  const styleImagePaths: string[] = params.referenceStyleImage
    ? [params.referenceStyleImage]
    : (params.referenceStyleImages ?? [])

  if (styleImagePaths.length === 0) {
    return Err(
      new InputValidationError(
        'Style transfer failed: no style reference provided.',
        'Provide referenceStyleImage or referenceStyleImages.'
      )
    )
  }

  logger.info(
    'style-transfer-handler',
    `[${correlationId}] Loading ${styleImagePaths.length} style references`
  )

  // Load and validate style images with cumulative memory tracking (AC-27)
  const styleImagesResult = await loadStyleImages(styleImagePaths, securityManager)
  if (!styleImagesResult.success) {
    return Err(styleImagesResult.error)
  }

  const styleImagesBase64 = styleImagesResult.data

  // Check for image client availability
  let activeImageClient = imageClient
  if (!activeImageClient) {
    if (!config) {
      return Err(
        new GeminiAPIError(
          'Style transfer failed: configuration not available.',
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

  // Handle analyze-only mode (AC-23, AC-28)
  if (params.analyzeStyleOnly) {
    const primaryStyle = styleImagesBase64[0]
    if (!primaryStyle) {
      return Err(
        new InputValidationError(
          'Style transfer failed: no style image available for analysis.',
          'Provide at least one style reference image.'
        )
      )
    }
    return handleStyleAnalysis(primaryStyle, activeImageClient, correlationId, fullDeps)
  }

  // Load content image if provided
  let contentImageBase64: string | null = null
  if (params.contentImage) {
    const contentResult = await validateContentImage(params.contentImage, securityManager)
    if (!contentResult.success) {
      return Err(contentResult.error)
    }
    contentImageBase64 = contentResult.data.buffer.toString('base64')
  }

  // Build appropriate prompt based on mode
  let prompt: string
  if (styleImagePaths.length > 1) {
    // Multi-style blending mode
    prompt = buildMultiStylePrompt(
      params.contentDescription,
      styleImagePaths.length,
      params.styleStrength,
      params.preserveElements as PreserveElement[] | undefined,
      params.styleAspects as StyleAspect[] | undefined
    )
  } else if (contentImageBase64) {
    // Image-to-styled-image mode
    prompt = buildImageToImagePrompt(
      params.styleStrength,
      params.preserveElements as PreserveElement[] | undefined,
      params.styleAspects as StyleAspect[] | undefined
    )
  } else {
    // Text-to-styled-image mode
    prompt = buildTextToImagePrompt(
      params.contentDescription ?? '',
      params.styleStrength,
      params.preserveElements as PreserveElement[] | undefined,
      params.styleAspects as StyleAspect[] | undefined
    )
  }

  // Calculate timeout based on output size
  const timeoutMs = calculateTimeout(params.size)

  logger.info('style-transfer-handler', `[${correlationId}] Generating styled image`, {
    styleCount: styleImagePaths.length,
    hasContentImage: !!contentImageBase64,
    hasContentDescription: !!params.contentDescription,
    styleStrength: params.styleStrength,
    timeout: `${timeoutMs / 1000}s`,
  })

  // Generate with retry for rate limiting (AC-29)
  const generateResult = await withRetry(
    () =>
      generateWithTimeout(
        prompt,
        styleImagesBase64,
        contentImageBase64,
        activeImageClient,
        timeoutMs,
        correlationId
      ),
    PERFORMANCE_GUARDS.maxRetryAttempts
  )

  if (!generateResult.success) {
    return Err(generateResult.error as BaseError)
  }

  // Process output format if needed
  const outputFormat = params.outputFormat
  const quality = params.quality
  let outputBuffer = generateResult.data

  if (outputFormat !== 'png') {
    const formatResult = await withSharp(generateResult.data, async (image) => {
      if (outputFormat === 'jpeg') {
        return image.jpeg({ quality }).toBuffer()
      }
      return image.webp({ quality }).toBuffer()
    })

    if (formatResult.success) {
      outputBuffer = formatResult.data
    }
  }

  // Generate output filename
  const outputFilename = generateOutputFilename(params.outputFilename, outputFormat)
  const outputDir = config?.imageOutputDir ?? process.cwd()
  const outputPath = path.join(outputDir, outputFilename)

  // Save the styled image
  const saveResult = await fileManager.saveImage(outputBuffer, {
    outputPath,
    overwrite: true,
  })

  if (!saveResult.success) {
    return Err(
      new GeminiAPIError(
        `Style transfer failed: could not save output image. ${saveResult.error.message}`,
        'Check disk space and permissions.'
      )
    )
  }

  const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`

  logger.info('style-transfer-handler', `[${correlationId}] Style transfer completed`, {
    outputPath: saveResult.data.filePath,
    processingTime,
    styleStrength: params.styleStrength,
    outputFormat,
  })

  // Build success response
  const response = await responseBuilder.buildSuccess(outputBuffer, saveResult.data.filePath, {
    processingTimeMs: Date.now() - startTime,
  })

  return Ok(response as CallToolResult)
}
