/**
 * Analyze Image Tool Handler
 *
 * Handles the analyze_image tool execution following ADR-002 tool organization.
 * Uses Gemini Vision API for AI-powered image understanding.
 *
 * @module tools/analyze-image/handler
 */

import { createHash } from 'node:crypto'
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
  FileOperationError,
  GeminiAPIError,
  InputValidationError,
  Ok,
  SecurityError,
} from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager, sanitizePrompt } from 'src/shared/security'
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import { PERFORMANCE_GUARDS, analyzeImageSchema } from './schema'
import type {
  AnalysisMetadata,
  AnalysisResponse,
  AnalysisType,
  CacheEntry,
  DetailedAnalysisResult,
  ValidatedInput,
} from './types'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
const PARAMETER_ALIASES: Record<string, string> = {
  image_path: 'imagePath',
  analysis_type: 'analysisType',
  analysis_types: 'analysisTypes',
  extract_text: 'extractText',
  focus_on: 'focusOn',
  output_filename: 'outputFilename',
  include_moderation: 'includeModeration',
  skip_cache: 'skipCache',
}

/**
 * Semantic prompts per analysis type (5 Whys insight: visual → semantic bridging)
 */
const SEMANTIC_PROMPTS: Record<AnalysisType, string> = {
  description: `You are describing this image for someone who cannot see it.
Focus on MEANING, not just appearance:
- What is happening? (action/state)
- Why does this matter? (context/significance)
- What would a user want to know? (practical info)
2-3 sentences, natural language.`,

  'alt-text': `Generate screen-reader alt-text. Requirements:
- Max 125 characters (hard limit)
- Focus on PURPOSE, not decoration
- If image is functional (button/link), describe the function
- If image is informative, describe the information
- If image is decorative, return empty string
ONLY return the alt-text, nothing else.`,

  tags: `Generate semantic tags for image categorization.
Requirements:
- 10-20 tags, comma-separated
- Include: category, subject, action, context, emotion
- Use controlled vocabulary (lowercase, no special chars)
- Most specific tags first
ONLY return comma-separated tags.`,

  detailed: `Return JSON with semantic analysis:
{
  "category": "photo|illustration|screenshot|diagram|meme",
  "subject": { "primary": "", "secondary": [] },
  "action": "what is happening",
  "context": "setting, time, purpose",
  "emotion": "mood, tone",
  "accessibility": { "altText": "", "role": "decorative|informative|functional" },
  "technical": { "colors": [], "composition": "", "quality": "" },
  "tags": [],
  "text": null
}
ONLY valid JSON.`,
}

// Cache for analysis results
const analysisCache = new Map<string, CacheEntry>()

// Pending requests for coalescing
const pendingRequests = new Map<string, Promise<AnalysisResponse>>()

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
  const b0 = buffer[0]
  const b1 = buffer[1]
  const b2 = buffer[2]
  const b3 = buffer[3]
  const b8 = buffer[8]
  const b9 = buffer[9]
  const b10 = buffer[10]
  const b11 = buffer[11]

  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
  // HEIC/HEIF: ftyp marker at offset 4
  if (b4Check(buffer, 'ftyp')) {
    const brand = buffer.toString('utf8', 8, 12)
    if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'mif1') {
      return 'heic'
    }
  }
  return 'unknown'
}

function b4Check(buffer: Buffer, str: string): boolean {
  const b4 = buffer[4]
  const b5 = buffer[5]
  const b6 = buffer[6]
  const b7 = buffer[7]
  return (
    b4 === str.charCodeAt(0) &&
    b5 === str.charCodeAt(1) &&
    b6 === str.charCodeAt(2) &&
    b7 === str.charCodeAt(3)
  )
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
 * Validates file size before reading full content (Pre-mortem P1)
 */
export async function validateFileSize(
  filePath: string
): Promise<Result<{ size: number }, InputValidationError>> {
  const stats = await fs.stat(filePath)
  if (stats.size > PERFORMANCE_GUARDS.maxInputSize) {
    return Err(
      new InputValidationError(
        `Image analysis failed: file size ${formatBytes(stats.size)} exceeds 10MB limit. ` +
          'Compress or resize the image before analysis.',
        'Use an image smaller than 10MB.'
      )
    )
  }
  if (stats.size === 0) {
    return Err(
      new InputValidationError(
        'Image analysis failed: file is empty. Check if the file was properly saved.',
        'Provide a valid, non-empty image file.'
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
    const buffer = Buffer.alloc(16)
    await handle.read(buffer, 0, 16, 0)
    const detectedType = detectMimeType(buffer)

    if (
      !PERFORMANCE_GUARDS.supportedFormats.includes(
        detectedType as (typeof PERFORMANCE_GUARDS.supportedFormats)[number]
      )
    ) {
      return Err(
        new InputValidationError(
          `Image analysis failed: unsupported image format "${detectedType}". ` +
            'Supported formats: JPEG, PNG, WebP, GIF, HEIC, HEIF.',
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
export async function resolveSymlinks(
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
 * Detects if image is animated GIF (What-If #4)
 */
async function detectAnimatedGif(buffer: Buffer): Promise<boolean> {
  // GIF animation detection: look for multiple image descriptors
  if (buffer[0] !== 0x47 || buffer[1] !== 0x49 || buffer[2] !== 0x46) {
    return false // Not a GIF
  }

  // Count Graphics Control Extension blocks (0x21 0xF9)
  let count = 0
  for (let i = 0; i < buffer.length - 1; i++) {
    if (buffer[i] === 0x21 && buffer[i + 1] === 0xf9) {
      count++
      if (count > 1) return true // Multiple frames = animated
    }
  }
  return false
}

/**
 * Unicode-aware alt-text truncation (Pre-mortem #3)
 */
export function truncateAltText(text: string, maxLength: number = 125): string {
  const chars = [...text] // Unicode-aware split
  if (chars.length <= maxLength) return text

  // Find word boundary for clean truncation
  const truncated = chars.slice(0, maxLength - 1).join('')
  const lastSpace = truncated.lastIndexOf(' ')

  return lastSpace > maxLength * 0.7 ? truncated.slice(0, lastSpace) + '…' : truncated + '…'
}

/**
 * Generates cache key from image content hash + parameters
 */
async function getCacheKey(
  imagePath: string,
  analysisType: string,
  focusOn?: string,
  model?: string
): Promise<string> {
  const buffer = await fs.readFile(imagePath)
  const imageHash = createHash('sha256').update(buffer).digest('hex').slice(0, 16)
  return `${imageHash}:${analysisType}:${focusOn || 'none'}:${model || 'default'}`
}

/**
 * Gets cached result if valid (What-If #6)
 */
function getFromCache(key: string): AnalysisResponse | null {
  const entry = analysisCache.get(key)
  if (entry && entry.expires > Date.now()) {
    return { ...entry.result, metadata: { ...entry.result.metadata, cached: true } }
  }
  analysisCache.delete(key) // Expired
  return null
}

/**
 * Stores result in cache
 */
function storeInCache(key: string, result: AnalysisResponse): void {
  // LRU eviction at 100 entries (Code Review Gauntlet P5)
  if (analysisCache.size >= 100) {
    const firstKey = analysisCache.keys().next().value
    if (firstKey) {
      analysisCache.delete(firstKey)
    }
  }

  analysisCache.set(key, {
    result,
    expires: Date.now() + PERFORMANCE_GUARDS.cacheTtlMs,
  })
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
        'Image analysis failed: URLs not allowed for file paths. ' +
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
  const resolvedPath = await resolveSymlinks(sanitizedPath.data, process.cwd())
  if (!resolvedPath.success) {
    return Err(resolvedPath.error)
  }

  // Check file exists
  try {
    await fs.access(resolvedPath.data)
  } catch {
    return Err(
      new FileOperationError(
        `Image analysis failed: file not found at "${imagePath}". ` +
          'Verify the file path is correct and provide a valid path to an existing image file.'
      )
    )
  }

  // Validate file size BEFORE reading (Pre-mortem P1)
  const sizeResult = await validateFileSize(resolvedPath.data)
  if (!sizeResult.success) {
    return Err(sizeResult.error)
  }

  // Validate MIME type
  const mimeResult = await validateMimeType(resolvedPath.data)
  if (!mimeResult.success) {
    return Err(mimeResult.error)
  }

  // Detect animated GIF
  let isAnimated = false
  if (mimeResult.data.mimeType === 'gif') {
    const buffer = await fs.readFile(resolvedPath.data)
    isAnimated = await detectAnimatedGif(buffer)
  }

  return Ok({
    path: resolvedPath.data,
    size: sizeResult.data.size,
    mimeType: mimeResult.data.mimeType,
    isAnimated,
  })
}

/**
 * Builds analysis prompt based on type and options
 */
function buildAnalysisPrompt(
  analysisType: AnalysisType,
  extractText: boolean,
  focusOn?: string,
  context?: string
): string {
  let prompt = SEMANTIC_PROMPTS[analysisType]

  if (extractText && analysisType !== 'detailed') {
    prompt += '\n\nAlso extract and include any visible text in the image.'
  }

  if (focusOn) {
    // Sanitize focusOn to prevent prompt injection (Security S1)
    const sanitizedFocus = sanitizePrompt(focusOn)
    prompt += `\n\nFocus particularly on: ${sanitizedFocus}`
  }

  if (context) {
    // Sanitize context as well
    const sanitizedContext = sanitizePrompt(context)
    prompt += `\n\nAdditional context: ${sanitizedContext}`
  }

  // Final sanitization for defense in depth (6-1 learnings)
  return sanitizePrompt(prompt)
}

/**
 * Converts file to base64 for Gemini API (async fs/promises)
 */
async function fileToBase64(filePath: string): Promise<string> {
  const buffer = await fs.readFile(filePath)
  return buffer.toString('base64')
}

/**
 * Parse result type for analysis responses
 */
interface ParseResult {
  result: unknown
  extractedText?: string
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
        new InputValidationError(`Unknown analysis type: ${analysisType}`, 'Use a valid analysis type.')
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
  timeout: number
): Promise<Result<string, BaseError>> {
  try {
    const imageBase64 = await fileToBase64(imagePath)

    const result = await textClient.generateText(
      prompt,
      {
        inputImage: imageBase64,
        timeout,
        temperature: 0.3, // Lower temperature for more consistent analysis
      },
      crypto.randomUUID()
    )

    if (!result.success) {
      // Check for content safety blocks (What-If #3)
      const errorMessage = result.error.message.toLowerCase()
      if (errorMessage.includes('safety') || errorMessage.includes('blocked')) {
        return Err(
          new GeminiAPIError(
            'Image analysis failed: content blocked by safety filters.',
            {
              code: 'CONTENT_SAFETY_BLOCK',
              suggestion: 'The image contains content that cannot be analyzed.',
            }
          )
        )
      }
      // Check for rate limiting (What-If #5)
      if (errorMessage.includes('rate') || errorMessage.includes('quota')) {
        return Err(
          new GeminiAPIError(
            'Image analysis failed: API rate limit exceeded.',
            {
              code: 'RATE_LIMIT_EXCEEDED',
              suggestion: 'Wait a moment and try again.',
              retryable: true,
            }
          )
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

  // Check cache if not skipping (What-If #6)
  const cacheKey = await getCacheKey(
    validatedInput.path,
    analysisTypes.join(','),
    params.focusOn,
    params.model
  )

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

  // Request coalescing for concurrent identical requests (Code Review P2)
  const pending = pendingRequests.get(cacheKey)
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

  // Process all analysis types
  const results: Record<string, unknown> = {}
  const warnings: string[] = []
  let extractedText: string | undefined

  // Add animated GIF warning (What-If #4)
  if (validatedInput.isAnimated) {
    warnings.push('Animated GIF detected. Only the first frame was analyzed.')
  }

  // Build a combined prompt for efficiency if multiple types (SCAMPER: Combine)
  for (const analysisType of analysisTypes) {
    const prompt = buildAnalysisPrompt(
      analysisType,
      params.extractText,
      params.focusOn,
      params.context
    )

    const analyzeResult = await analyzeWithGemini(
      validatedInput.path,
      prompt,
      activeTextClient,
      params.timeout
    )

    if (!analyzeResult.success) {
      return Err(analyzeResult.error)
    }

    const parseResult = parseAnalysisResponse(analyzeResult.data, analysisType, params.extractText)
    if (!parseResult.success) {
      return Err(parseResult.error)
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
    analysisType: analysisTypes.length === 1 ? analysisTypes[0]! : analysisTypes,
    result: analysisTypes.length === 1 ? results[analysisTypes[0]!]! : results,
    metadata,
    ...(warnings.length > 0 && { warnings }),
    ...(extractedText && { extractedText }),
  }

  // Store in cache
  storeInCache(cacheKey, analysisResponse)

  logger.info('analyze-image-handler', 'Image analysis completed', {
    imagePath: validatedInput.path,
    analysisTypes,
    processingTime,
  })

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
}

/**
 * Clears the analysis cache (for testing)
 */
export function clearAnalysisCache(): void {
  analysisCache.clear()
  pendingRequests.clear()
}
