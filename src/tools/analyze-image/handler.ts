/**
 * Analyze Image Tool Handler
 *
 * Handles the analyze_image tool execution following ADR-002 tool organization.
 * Uses Gemini Vision API for AI-powered image understanding.
 *
 * @module tools/analyze-image/handler
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { TextProvider } from 'src/core/providers/gemini/gemini-text'
import { createGeminiTextClient } from 'src/core/providers/gemini/gemini-text'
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
  buildAnalysisPrompt,
  clearAnalysisCache as clearCache,
  fileToBase64,
  formatBytes,
  getCacheKey,
  getFromCache,
  getPendingRequest,
  loadAndValidateImage,
  normalizeParams,
  removePendingRequest,
  setPendingRequest,
  storeInCache,
  truncateAltText,
} from './helpers'
import { PERFORMANCE_GUARDS, analyzeImageSchema } from './schema'
import type {
  AnalysisMetadata,
  AnalysisResponse,
  AnalysisType,
  DetailedAnalysisResult,
} from './types'

// Re-export helpers for backward compatibility and testing
export {
  detectMimeType,
  truncateAltText,
  validateFileSize,
  validateMimeType,
  resolveSymlinks,
} from './helpers'

/**
 * Parse result type for analysis responses
 */
interface ParseResult {
  result: unknown
  extractedText?: string
  moderationFlag?: boolean
  moderationReason?: string
}

/**
 * Parses analysis response based on type
 */
function parseAnalysisResponse(
  rawResponse: string,
  analysisType: AnalysisType,
  extractText: boolean
): Result<ParseResult, InputValidationError> {
  const cleanResponse = rawResponse.trim()

  switch (analysisType) {
    case 'description': {
      // Check for extracted text in response
      let extractedText: string | undefined
      let description = cleanResponse

      if (extractText) {
        const textMatch = cleanResponse.match(/(?:Text found|Visible text|Extracted text):\s*(.+)/i)
        if (textMatch?.[1]) {
          extractedText = textMatch[1].trim()
          description = cleanResponse.replace(textMatch[0], '').trim()
        }
      }

      const result: ParseResult = { result: description }
      if (extractedText) {
        result.extractedText = extractedText
      }
      return Ok(result)
    }

    case 'alt-text': {
      // Apply Unicode-aware truncation (Pre-mortem #3)
      const altText = truncateAltText(cleanResponse, PERFORMANCE_GUARDS.maxAltTextLength)
      return Ok({ result: altText })
    }

    case 'tags': {
      // Post-process: lowercase, dedupe, strip #, limit count (Pre-mortem #6)
      const tags = cleanResponse
        .split(',')
        .map((tag) =>
          tag
            .trim()
            .toLowerCase()
            .replace(/^#/, '')
            .replace(/[^a-z0-9\s-]/g, '')
        )
        .filter((tag) => tag.length > 0)
        .filter((tag, index, self) => self.indexOf(tag) === index) // Dedupe
        .slice(0, PERFORMANCE_GUARDS.maxTagCount)

      return Ok({ result: tags })
    }

    case 'detailed': {
      try {
        // Handle potential markdown code blocks
        let jsonStr = cleanResponse
        if (jsonStr.startsWith('```json')) {
          jsonStr = jsonStr.slice(7)
        }
        if (jsonStr.startsWith('```')) {
          jsonStr = jsonStr.slice(3)
        }
        if (jsonStr.endsWith('```')) {
          jsonStr = jsonStr.slice(0, -3)
        }

        const detailed = JSON.parse(jsonStr.trim()) as DetailedAnalysisResult
        const result: ParseResult = { result: detailed }
        if (detailed.text) {
          result.extractedText = detailed.text
        }
        return Ok(result)
      } catch {
        return Err(
          new InputValidationError(
            'Image analysis failed: could not parse detailed response. ' +
              'Try with analysisType="description" instead.',
            'Use a simpler analysis type.'
          )
        )
      }
    }

    default:
      return Err(
        new InputValidationError(
          `Unknown analysis type: ${analysisType}`,
          'Use a valid analysis type.'
        )
      )
  }
}

/**
 * Analyzes image with Gemini Vision API
 */
async function analyzeWithGemini(
  imagePath: string,
  prompt: string,
  textClient: TextProvider,
  timeout: number,
  model: string
): Promise<Result<string, BaseError>> {
  try {
    const imageBase64 = await fileToBase64(imagePath)

    const result = await textClient.generateText(
      prompt,
      {
        inputImage: imageBase64,
        timeout,
        temperature: 0.3, // Lower temperature for more consistent analysis
        model, // Pass model to use
      },
      crypto.randomUUID()
    )

    if (!result.success) {
      // Check for content safety blocks (What-If #3)
      const errorMessage = result.error.message.toLowerCase()
      if (errorMessage.includes('safety') || errorMessage.includes('blocked')) {
        return Err(
          new GeminiAPIError('Image analysis failed: content blocked by safety filters.', {
            code: 'CONTENT_SAFETY_BLOCK',
            suggestion: 'The image contains content that cannot be analyzed.',
          })
        )
      }
      // Check for rate limiting (What-If #5)
      if (errorMessage.includes('rate') || errorMessage.includes('quota')) {
        return Err(
          new GeminiAPIError('Image analysis failed: API rate limit exceeded.', {
            code: 'RATE_LIMIT_EXCEEDED',
            suggestion: 'Wait a moment and try again.',
            retryable: true,
          })
        )
      }
      return Err(
        new GeminiAPIError(
          `Image analysis failed: ${result.error.message}`,
          'Check API configuration and retry.'
        )
      )
    }

    const text = result.data
    if (!text || text.trim().length === 0) {
      return Err(
        new GeminiAPIError(
          'Image analysis failed: empty response from API. ' +
            'Try with a clearer or higher quality image.',
          'Use a higher quality image.'
        )
      )
    }

    return Ok(text)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new GeminiAPIError(
        `Image analysis failed: ${message}. Check your API key and network connection.`,
        'Verify API configuration and retry.'
      )
    )
  }
}

/**
 * Dependencies for the analyze image handler
 */
export interface AnalyzeImageDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  textClient?: TextProvider
  config?: Config
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): AnalyzeImageDeps {
  const configResult = getConfig()

  // Build base deps
  const baseDeps: AnalyzeImageDeps = {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
  }

  // Add optional deps only if available (exactOptionalPropertyTypes compliance)
  if (configResult.success) {
    baseDeps.config = configResult.data
    const clientResult = createGeminiTextClient(configResult.data)
    if (clientResult.success) {
      baseDeps.textClient = clientResult.data
    }
  }

  return baseDeps
}

/**
 * Core analysis execution logic - separated for request coalescing
 */
async function executeAnalysis(
  params: {
    imagePath: string
    analysisTypes: AnalysisType[]
    extractText: boolean
    includeModeration: boolean
    focusOn?: string
    context?: string
    timeout: number
    outputFilename?: string
    model: string
  },
  validatedInput: { path: string; size: number; mimeType: string; isAnimated: boolean },
  textClient: TextProvider,
  deps: { logger: Logger; responseBuilder: ResponseBuilder },
  startTime: number
): Promise<AnalysisResponse> {
  const { logger } = deps
  const results: Record<string, unknown> = {}
  const warnings: string[] = []
  let extractedText: string | undefined

  // Add animated GIF warning (What-If #4)
  if (validatedInput.isAnimated) {
    warnings.push('Animated GIF detected. Only the first frame was analyzed.')
  }

  // Process all analysis types
  for (const analysisType of params.analysisTypes) {
    const prompt = buildAnalysisPrompt(
      analysisType,
      params.extractText,
      params.includeModeration,
      params.focusOn,
      params.context
    )

    const analyzeResult = await analyzeWithGemini(
      validatedInput.path,
      prompt,
      textClient,
      params.timeout,
      params.model
    )

    if (!analyzeResult.success) {
      throw analyzeResult.error
    }

    const parseResult = parseAnalysisResponse(analyzeResult.data, analysisType, params.extractText)
    if (!parseResult.success) {
      throw parseResult.error
    }

    results[analysisType] = parseResult.data.result
    if (parseResult.data.extractedText) {
      extractedText = parseResult.data.extractedText
    }
  }

  // Build response with schema version (Maintainability M1)
  const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`

  const metadata: AnalysisMetadata = {
    processingTime,
    cached: false,
    isAnimated: validatedInput.isAnimated,
    schemaVersion: '1.0.0',
  }

  if (validatedInput.isAnimated) {
    metadata.analyzedFrame = 'first'
  }

  const analysisResponse: AnalysisResponse = {
    schemaVersion: '1.0.0',
    analysisType:
      params.analysisTypes.length === 1 ? params.analysisTypes[0]! : params.analysisTypes,
    result: params.analysisTypes.length === 1 ? results[params.analysisTypes[0]!]! : results,
    metadata,
    ...(warnings.length > 0 && { warnings }),
    ...(extractedText && { extractedText }),
  }

  logger.info('analyze-image-handler', 'Image analysis completed', {
    imagePath: validatedInput.path,
    analysisTypes: params.analysisTypes,
    processingTime,
  })

  return analysisResponse
}

/**
 * Handles the analyze_image tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleAnalyzeImage(
  rawParams: Record<string, unknown>,
  deps?: Partial<AnalyzeImageDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const startTime = Date.now()
  const defaultDeps = createDefaultDeps()

  // Build fullDeps without explicit undefined values (exactOptionalPropertyTypes compliance)
  const fullDeps: AnalyzeImageDeps = {
    logger: deps?.logger ?? defaultDeps.logger,
    fileManager: deps?.fileManager ?? defaultDeps.fileManager,
    responseBuilder: deps?.responseBuilder ?? defaultDeps.responseBuilder,
    securityManager: deps?.securityManager ?? defaultDeps.securityManager,
  }

  // Add optional deps only if they have values
  const textClient = deps?.textClient ?? defaultDeps.textClient
  const config = deps?.config ?? defaultDeps.config
  if (textClient) {
    fullDeps.textClient = textClient
  }
  if (config) {
    fullDeps.config = config
  }

  const { logger, responseBuilder, securityManager } = fullDeps

  // Check for deprecated parameters
  checkDeprecations('analyze_image', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('analyze_image', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = analyzeImageSchema.safeParse(normalizedParams)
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

  logger.info('analyze-image-handler', 'Processing image for analysis', {
    imagePath: validatedInput.path,
    size: formatBytes(validatedInput.size),
    mimeType: validatedInput.mimeType,
    analysisType: params.analysisType,
    isAnimated: validatedInput.isAnimated,
  })

  // Determine which analysis types to process
  const analysisTypes: AnalysisType[] = params.analysisTypes ?? [params.analysisType]

  // Generate cache key (L3 fix: includes extractText)
  const cacheKey = await getCacheKey(
    validatedInput.path,
    analysisTypes.join(','),
    params.extractText,
    params.focusOn,
    params.model
  )

  // Check cache if not skipping (What-If #6)
  if (!params.skipCache) {
    const cached = getFromCache(cacheKey)
    if (cached) {
      logger.info('analyze-image-handler', 'Cache hit', { cacheKey })
      const jsonResponse = JSON.stringify(cached, null, 2)
      const response = responseBuilder.buildTextOnly(jsonResponse)
      return Ok(response as CallToolResult)
    }
  }

  // Check for text client availability
  let activeTextClient = textClient
  if (!activeTextClient) {
    if (!config) {
      return Err(
        new GeminiAPIError(
          'Image analysis failed: configuration not available.',
          'Set GEMINI_API_KEY environment variable.'
        )
      )
    }
    const clientResult = createGeminiTextClient(config)
    if (!clientResult.success) {
      return Err(clientResult.error)
    }
    activeTextClient = clientResult.data
  }

  // H1 FIX: Request coalescing for concurrent identical requests
  const pending = getPendingRequest(cacheKey)
  if (pending) {
    logger.info('analyze-image-handler', 'Coalescing with pending request', { cacheKey })
    try {
      const coalescedResult = await pending
      const jsonResponse = JSON.stringify(coalescedResult, null, 2)
      const response = responseBuilder.buildTextOnly(jsonResponse)
      return Ok(response as CallToolResult)
    } catch {
      // Fall through to make our own request if pending failed
      logger.warn('analyze-image-handler', 'Pending request failed, making new request')
    }
  }

  // Create promise for this request and store it for coalescing
  // Build params without undefined values (exactOptionalPropertyTypes compliance)
  const analysisParams: {
    imagePath: string
    analysisTypes: AnalysisType[]
    extractText: boolean
    includeModeration: boolean
    focusOn?: string
    context?: string
    timeout: number
    outputFilename?: string
    model: string
  } = {
    imagePath: params.imagePath,
    analysisTypes,
    extractText: params.extractText,
    includeModeration: params.includeModeration,
    timeout: params.timeout,
    model: params.model,
  }
  // Only add optional params if they have values
  if (params.focusOn) analysisParams.focusOn = params.focusOn
  if (params.context) analysisParams.context = params.context
  if (params.outputFilename) analysisParams.outputFilename = params.outputFilename

  const analysisPromise = executeAnalysis(
    analysisParams,
    validatedInput,
    activeTextClient,
    { logger, responseBuilder },
    startTime
  )

  // H1 FIX: Set pending request for coalescing
  setPendingRequest(cacheKey, analysisPromise)

  try {
    const analysisResponse = await analysisPromise

    // Store in cache
    storeInCache(cacheKey, analysisResponse)

    // Build response
    const jsonResponse = JSON.stringify(analysisResponse, null, 2)

    // Save to file if outputFilename provided
    if (params.outputFilename) {
      const configResult = getConfig()
      if (configResult.success) {
        const outputPath = path.join(configResult.data.imageOutputDir, params.outputFilename)
        await fs.writeFile(outputPath, jsonResponse, 'utf-8')
        logger.info('analyze-image-handler', 'Analysis saved to file', { outputPath })
      }
    }

    const response = responseBuilder.buildTextOnly(jsonResponse)
    return Ok(response as CallToolResult)
  } catch (error) {
    if (error instanceof Error && 'code' in error) {
      return Err(error as BaseError)
    }
    return Err(
      new GeminiAPIError(
        `Image analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Check the input and try again.'
      )
    )
  } finally {
    // H1 FIX: Clean up pending request
    removePendingRequest(cacheKey)
  }
}

/**
 * Clears the analysis cache (for testing)
 */
export function clearAnalysisCache(): void {
  clearCache()
}
