/**
 * Generate Infographic Tool Handler
 *
 * Handles the generate_infographic tool execution following ADR-002 tool organization.
 * Uses Gemini API for AI-powered infographic image generation.
 *
 * @module tools/generate-infographic/handler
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
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import {
  analyzeTextOnlyResponse,
  buildInfographicPrompt,
  generateOutputFilename,
  isTextHeavyContent,
  normalizeParams,
  rejectAfter,
} from './helpers'
import {
  PERFORMANCE_GUARDS,
  checkLayoutAspectRatioCompat,
  generateInfographicSchema,
} from './schema'
import type { InfographicLayout, InfographicStyle, OutputFormat } from './types'

/**
 * Dependencies for the generate infographic handler
 */
export interface GenerateInfographicDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  imageClient?: ImageProvider
  config?: Config
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): GenerateInfographicDeps {
  const configResult = getConfig()

  // Build base deps
  const baseDeps: GenerateInfographicDeps = {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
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
 * Timeout error for infographic operations
 */
class InfographicTimeoutError extends GeminiAPIError {
  constructor() {
    super(
      `Infographic generation failed: operation timed out after ${PERFORMANCE_GUARDS.apiTimeout / 1000} seconds.`,
      'Try with simpler content description or fewer elements.'
    )
    this.name = 'InfographicTimeoutError'
  }
}

/**
 * Executes infographic generation with Gemini API with timeout protection (AC-13)
 */
async function executeGeneration(
  prompt: string,
  aspectRatio: string | undefined,
  imageClient: ImageProvider,
  correlationId: string
): Promise<Result<Buffer, GeminiAPIError>> {
  try {
    // Build generation params (exactOptionalPropertyTypes compliance)
    const genParams: { prompt: string; aspectRatio?: string } = { prompt }
    if (aspectRatio) {
      genParams.aspectRatio = aspectRatio
    }

    // Race between API call and timeout (AC-13: 120s timeout)
    const result = await Promise.race([
      imageClient.generateImage(genParams, correlationId),
      rejectAfter<never>(PERFORMANCE_GUARDS.apiTimeout, new InfographicTimeoutError()),
    ])

    if (!result.success) {
      return Err(result.error as GeminiAPIError)
    }

    return Ok(result.data.imageData)
  } catch (error) {
    if (error instanceof InfographicTimeoutError) {
      return Err(error)
    }
    return Err(
      new GeminiAPIError(
        `Infographic generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Try again or simplify your content description.'
      )
    )
  }
}

/**
 * Handles the generate_infographic tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateInfographic(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateInfographicDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const startTime = Date.now()
  const correlationId = crypto.randomUUID()
  const defaultDeps = createDefaultDeps()

  // Build fullDeps without explicit undefined values (exactOptionalPropertyTypes compliance)
  const fullDeps: GenerateInfographicDeps = {
    logger: deps?.logger ?? defaultDeps.logger,
    fileManager: deps?.fileManager ?? defaultDeps.fileManager,
    responseBuilder: deps?.responseBuilder ?? defaultDeps.responseBuilder,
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

  const { logger, fileManager, responseBuilder } = fullDeps

  logger.info(
    'generate-infographic-handler',
    `[${correlationId}] Starting generate_infographic execution`
  )

  // Check for deprecated parameters
  checkDeprecations('generate_infographic', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('generate_infographic', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = generateInfographicSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Collect warnings
  const warnings: string[] = []

  // Check layout-aspectRatio compatibility (AC-16)
  const compatWarning = checkLayoutAspectRatioCompat(params.layout, params.aspectRatio)
  if (compatWarning) {
    warnings.push(compatWarning)
    logger.info(
      'generate-infographic-handler',
      `[${correlationId}] Layout-aspect ratio warning: ${compatWarning}`
    )
  }

  // Check for image client availability
  let activeImageClient = imageClient
  if (!activeImageClient) {
    if (!config) {
      return Err(
        new GeminiAPIError(
          'Infographic generation failed: configuration not available.',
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

  // Build the infographic prompt options (exactOptionalPropertyTypes compliance)
  const promptOptions: {
    brandColors?: string[]
    brandFont?: string
    aspectRatio?: string
    iconHints?: string[]
  } = {}
  if (params.brandColors) {
    promptOptions.brandColors = params.brandColors
  }
  if (params.brandFont) {
    promptOptions.brandFont = params.brandFont
  }
  if (params.aspectRatio) {
    promptOptions.aspectRatio = params.aspectRatio
  }
  if (params.iconHints) {
    promptOptions.iconHints = params.iconHints
  }

  const infographicPrompt = buildInfographicPrompt(
    params.content,
    params.style as InfographicStyle,
    params.layout as InfographicLayout,
    promptOptions
  )

  logger.info(
    'generate-infographic-handler',
    `[${correlationId}] Executing infographic generation with style: ${params.style}, layout: ${params.layout}`
  )

  // Execute the generation operation
  const generateResult = await executeGeneration(
    infographicPrompt,
    params.aspectRatio,
    activeImageClient,
    correlationId
  )

  if (!generateResult.success) {
    // Check for text-only response (AC-12)
    const textAnalysis = analyzeTextOnlyResponse(generateResult.error.message)
    if (textAnalysis.isTextOnly) {
      return Err(
        new GeminiAPIError(
          `Infographic generation failed: ${textAnalysis.reason}. ${generateResult.error.message}`,
          {
            code: 'INFOGRAPHIC_TEXT_ONLY_RESPONSE',
            suggestion: textAnalysis.retryable
              ? 'Try again with different content.'
              : 'Modify your content to avoid content restrictions.',
            retryable: textAnalysis.retryable,
          }
        )
      )
    }
    return Err(generateResult.error)
  }

  const infographicBuffer = generateResult.data

  // Add text rendering warning for text-heavy content (AC-17)
  if (isTextHeavyContent(params.content)) {
    warnings.push(
      'This infographic contains significant text content. AI-generated text in images may have ' +
        'rendering errors or inaccuracies. Please verify all text in the output image.'
    )
  }

  // Determine output format
  const outputFormat = params.outputFormat as OutputFormat

  // Generate output filename
  const outputFilename = params.outputFilename ?? generateOutputFilename(outputFormat)

  // Get output directory from config
  const outputDir = config?.imageOutputDir ?? process.cwd()
  const outputPath = path.join(outputDir, outputFilename)

  // Save the infographic image
  const saveResult = await fileManager.saveImage(infographicBuffer, {
    outputPath: outputPath,
    overwrite: true,
  })

  if (!saveResult.success) {
    return Err(
      new GeminiAPIError(
        `Infographic generation failed: could not save output file. ${saveResult.error.message}`,
        'Check disk space and write permissions.'
      )
    )
  }

  const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`

  logger.info(
    'generate-infographic-handler',
    `[${correlationId}] Infographic generated successfully`,
    {
      outputPath: saveResult.data.filePath,
      processingTime,
      style: params.style,
      layout: params.layout,
      outputFormat,
      warnings: warnings.length > 0 ? warnings : undefined,
    }
  )

  // Build MCP response with image content
  const response = await responseBuilder.buildSuccess(infographicBuffer, saveResult.data.filePath, {
    processingTimeMs: Date.now() - startTime,
  })

  return Ok(response as CallToolResult)
}
