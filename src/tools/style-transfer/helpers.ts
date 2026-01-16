/**
 * Style Transfer Tool Helpers
 *
 * Pure helper functions for style transfer operations.
 *
 * @module tools/style-transfer/helpers
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import sharp from 'sharp'
import type { Result } from 'src/shared/result-types'
import { Err, InputValidationError, Ok, SecurityError } from 'src/shared/result-types'
import type { SecurityManager } from 'src/shared/security'
import { sanitizePrompt } from 'src/shared/security'
import {
  PARAMETER_ALIASES,
  PRESERVE_ELEMENT_PROMPTS,
  STYLE_ANALYSIS_PROMPT,
  STYLE_ASPECT_PROMPTS,
  STYLE_STRENGTH_PROMPTS,
  STYLE_STRENGTH_RANGES,
  STYLE_TRANSFER_PROMPT_TEMPLATE,
} from './constants'
import { PERFORMANCE_GUARDS } from './schema'
import type {
  PreserveElement,
  StyleAnalysisResponse,
  StyleAspect,
  StyleStrengthRange,
} from './types'

/**
 * Normalizes parameter aliases to canonical names
 */
export function normalizeParams(params: Record<string, unknown>): Record<string, unknown> {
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
 * Sanitizes filename to prevent path injection
 */
export function sanitizeFilename(filename: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: intentional - removes control chars for security
  const invalidCharsRegex = /[<>:"/\\|?*\x00-\x1f]/g
  return filename
    .replace(invalidCharsRegex, '') // Remove invalid chars
    .replace(/\.\./g, '') // Remove path traversal
    .replace(/^\.+/, '') // Remove leading dots
    .slice(0, 100) // Limit length
}

/**
 * Formats bytes into human-readable string
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Maps style strength value to descriptive range
 */
export function getStrengthRange(strength: number): StyleStrengthRange {
  if (strength <= STYLE_STRENGTH_RANGES.subtle.max) return 'subtle'
  if (strength <= STYLE_STRENGTH_RANGES.balanced.max) return 'balanced'
  if (strength <= STYLE_STRENGTH_RANGES.prominent.max) return 'prominent'
  return 'complete'
}

/**
 * Gets strength prompt clause based on strength value
 */
export function getStrengthPrompt(strength: number): string {
  const range = getStrengthRange(strength)
  return STYLE_STRENGTH_PROMPTS[range]
}

/**
 * Builds style aspects clause for prompt
 */
export function buildStyleAspectsClause(styleAspects?: StyleAspect[]): string {
  if (!styleAspects || styleAspects.length === 0) {
    return 'Transfer ALL style aspects from the reference image.'
  }

  const aspectDescriptions = styleAspects
    .map((aspect) => STYLE_ASPECT_PROMPTS[aspect])
    .filter(Boolean)
    .join('\n')

  return `Focus ONLY on these style aspects:\n${aspectDescriptions}`
}

/**
 * Builds preserve elements clause for prompt
 */
export function buildPreserveElementsClause(preserveElements?: PreserveElement[]): string {
  if (!preserveElements || preserveElements.length === 0) {
    return ''
  }

  const preserveDescriptions = preserveElements
    .map((element) => `- ${PRESERVE_ELEMENT_PROMPTS[element]}`)
    .filter(Boolean)
    .join('\n')

  return `PRESERVE these elements from the original:\n${preserveDescriptions}`
}

/**
 * Builds the complete style transfer prompt for text-to-styled-image
 */
export function buildTextToImagePrompt(
  contentDescription: string,
  styleStrength: number,
  preserveElements?: PreserveElement[],
  styleAspects?: StyleAspect[]
): string {
  const sanitizedDescription = sanitizePrompt(contentDescription)
  const strengthClause = getStrengthPrompt(styleStrength)
  const styleAspectsClause = buildStyleAspectsClause(styleAspects)
  const preserveClause = buildPreserveElementsClause(preserveElements)

  const prompt = STYLE_TRANSFER_PROMPT_TEMPLATE.replace('{STRENGTH_CLAUSE}', strengthClause)
    .replace('{CONTENT_CLAUSE}', `Generate new content: ${sanitizedDescription}`)
    .replace('{STYLE_ASPECTS_CLAUSE}', styleAspectsClause)
    .replace('{PRESERVE_ELEMENTS_CLAUSE}', preserveClause)

  // Final sanitization for defense in depth
  return sanitizePrompt(prompt)
}

/**
 * Builds the complete style transfer prompt for image-to-styled-image
 */
export function buildImageToImagePrompt(
  styleStrength: number,
  preserveElements?: PreserveElement[],
  styleAspects?: StyleAspect[]
): string {
  const strengthClause = getStrengthPrompt(styleStrength)
  const styleAspectsClause = buildStyleAspectsClause(styleAspects)
  const preserveClause = buildPreserveElementsClause(preserveElements)

  const prompt = STYLE_TRANSFER_PROMPT_TEMPLATE.replace('{STRENGTH_CLAUSE}', strengthClause)
    .replace(
      '{CONTENT_CLAUSE}',
      'Transform the provided content image to match the reference style.'
    )
    .replace('{STYLE_ASPECTS_CLAUSE}', styleAspectsClause)
    .replace('{PRESERVE_ELEMENTS_CLAUSE}', preserveClause)

  // Final sanitization for defense in depth
  return sanitizePrompt(prompt)
}

/**
 * Builds prompt for blending multiple style references
 */
export function buildMultiStylePrompt(
  contentDescription: string | undefined,
  styleCount: number,
  styleStrength: number,
  preserveElements?: PreserveElement[],
  styleAspects?: StyleAspect[]
): string {
  const strengthClause = getStrengthPrompt(styleStrength)
  const styleAspectsClause = buildStyleAspectsClause(styleAspects)
  const preserveClause = buildPreserveElementsClause(preserveElements)

  let contentClause: string
  if (contentDescription) {
    const sanitizedDescription = sanitizePrompt(contentDescription)
    contentClause = `Generate new content: ${sanitizedDescription}`
  } else {
    contentClause = 'Transform the provided content image.'
  }

  const blendingInstruction =
    `Blend the artistic styles from ${styleCount} reference images. ` +
    'The first reference has the highest influence, subsequent references add complementary elements.'

  const prompt = `${blendingInstruction}

${strengthClause}

${contentClause}

${styleAspectsClause}

${preserveClause}

Ensure the result:
- Creates a unique fusion of the provided styles
- Maintains coherent artistic consistency
- Produces a high-quality, professional result`

  return sanitizePrompt(prompt)
}

/**
 * Validates a style image with full security checks
 * Uses realpath BEFORE stat to prevent TOCTOU attacks
 */
export async function validateStyleImage(
  imagePath: string,
  securityManager: SecurityManager,
  cumulativeSize = 0
): Promise<
  Result<{ buffer: Buffer; realPath: string; size: number }, InputValidationError | SecurityError>
> {
  // Sanitize path first
  const sanitizedPath = securityManager.sanitizeFilePath(imagePath)
  if (!sanitizedPath.success) {
    return Err(
      new InputValidationError(
        `Style transfer failed: invalid style image path. ${sanitizedPath.error.message}`,
        'Provide a valid local file path.'
      )
    )
  }

  try {
    // CRITICAL: Resolve symlinks FIRST to prevent TOCTOU attacks (AC-25)
    const realPath = await fs.realpath(sanitizedPath.data)
    const cwd = process.cwd()

    // Re-validate resolved path with SecurityManager (AC-25)
    const realPathValidation = securityManager.sanitizeFilePath(realPath)
    if (!realPathValidation.success) {
      return Err(
        new SecurityError(
          'Style transfer failed: resolved symlink path failed security validation.'
        )
      )
    }

    // Check if resolved path is within allowed directory
    if (!realPath.startsWith(cwd) && !path.isAbsolute(realPath)) {
      return Err(
        new SecurityError(
          'Style transfer failed: style image path resolves outside allowed directory.'
        )
      )
    }

    // Check file exists using resolved path
    try {
      await fs.access(realPath)
    } catch {
      return Err(
        new InputValidationError(
          `Style transfer failed: style image not found at "${imagePath}".`,
          'Verify the file path is correct.'
        )
      )
    }

    // Check file size BEFORE loading into memory
    const stats = await fs.stat(realPath)
    if (stats.size > PERFORMANCE_GUARDS.maxStyleImageSize) {
      return Err(
        new InputValidationError(
          `Style transfer failed: style image size (${formatBytes(stats.size)}) exceeds ${formatBytes(PERFORMANCE_GUARDS.maxStyleImageSize)} limit.`,
          'Use a smaller style reference image (under 10MB).'
        )
      )
    }

    if (stats.size === 0) {
      return Err(
        new InputValidationError(
          'Style transfer failed: style image file is empty.',
          'Provide a valid, non-empty image file.'
        )
      )
    }

    // Check cumulative memory limit for multi-image loading (AC-27)
    const newCumulativeSize = cumulativeSize + stats.size
    if (newCumulativeSize > PERFORMANCE_GUARDS.maxCumulativeMemory) {
      return Err(
        new InputValidationError(
          `Style transfer failed: cumulative image size (${formatBytes(newCumulativeSize)}) exceeds ${formatBytes(PERFORMANCE_GUARDS.maxCumulativeMemory)} limit.`,
          'Use fewer or smaller style reference images.'
        )
      )
    }

    // Read file
    const buffer = await fs.readFile(realPath)

    // Validate image dimensions with Sharp
    const image = sharp(buffer)
    try {
      const metadata = await image.metadata()

      if (
        (metadata.width && metadata.width > PERFORMANCE_GUARDS.maxImageDimensions) ||
        (metadata.height && metadata.height > PERFORMANCE_GUARDS.maxImageDimensions)
      ) {
        return Err(
          new InputValidationError(
            `Style transfer failed: style image dimensions (${metadata.width}x${metadata.height}) exceed ${PERFORMANCE_GUARDS.maxImageDimensions}x${PERFORMANCE_GUARDS.maxImageDimensions} limit.`,
            'Resize the style reference image to smaller dimensions.'
          )
        )
      }

      return Ok({ buffer, realPath, size: stats.size })
    } finally {
      image.destroy()
    }
  } catch (error) {
    if (error instanceof InputValidationError || error instanceof SecurityError) {
      return Err(error)
    }
    return Err(
      new InputValidationError(
        `Style transfer failed: could not read style image. ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Check the file path and permissions.'
      )
    )
  }
}

/**
 * Validates content image with same security checks as style image
 */
export async function validateContentImage(
  imagePath: string,
  securityManager: SecurityManager
): Promise<Result<{ buffer: Buffer; realPath: string }, InputValidationError | SecurityError>> {
  const result = await validateStyleImage(imagePath, securityManager, 0)
  if (!result.success) {
    // Reformat error message for content image context
    const error = result.error
    const message = error.message.replace('style image', 'content image')
    if (error instanceof InputValidationError) {
      return Err(new InputValidationError(message, error.suggestion))
    }
    return Err(new SecurityError(message))
  }
  return Ok({ buffer: result.data.buffer, realPath: result.data.realPath })
}

/**
 * Loads multiple style images SEQUENTIALLY with cumulative memory tracking
 * Releases buffer after base64 conversion to prevent memory issues (AC-27)
 */
export async function loadStyleImages(
  imagePaths: string[],
  securityManager: SecurityManager
): Promise<Result<string[], InputValidationError | SecurityError>> {
  const base64Images: string[] = []
  let cumulativeSize = 0

  // Load SEQUENTIALLY (not parallel) to control memory usage (AC-27)
  for (const imagePath of imagePaths) {
    const result = await validateStyleImage(imagePath, securityManager, cumulativeSize)
    if (!result.success) {
      return Err(result.error)
    }

    // Convert to base64 and release buffer reference
    const base64 = result.data.buffer.toString('base64')
    base64Images.push(base64)

    // Track cumulative size
    cumulativeSize += result.data.size
  }

  return Ok(base64Images)
}

/**
 * Wrapper for Sharp operations with guaranteed cleanup
 */
export async function withSharp<T>(
  input: Buffer | string,
  operation: (image: sharp.Sharp) => Promise<T>
): Promise<Result<T, Error>> {
  const image = sharp(input)
  try {
    const result = await operation(image)
    return Ok(result)
  } catch (error) {
    return Err(error instanceof Error ? error : new Error(String(error)))
  } finally {
    image.destroy()
  }
}

/**
 * Delay helper for rate limiting and retries
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Exponential backoff with jitter for retries (AC-29)
 */
export async function withRetry<T>(
  operation: () => Promise<Result<T, Error>>,
  maxRetries: number = PERFORMANCE_GUARDS.maxRetryAttempts,
  baseDelayMs = 1000
): Promise<Result<T, Error>> {
  let lastError: Error | undefined

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const result = await operation()

    if (result.success) {
      return result
    }

    // Check if error is rate limit (retryable)
    const errorMessage = result.error.message.toLowerCase()
    const isRateLimitError =
      errorMessage.includes('rate') ||
      errorMessage.includes('429') ||
      errorMessage.includes('quota') ||
      errorMessage.includes('limit')

    if (!isRateLimitError || attempt === maxRetries) {
      return result
    }

    lastError = result.error

    // Exponential backoff with jitter
    const delayMs = baseDelayMs * 2 ** attempt
    const jitter = Math.random() * 500
    await delay(delayMs + jitter)
  }

  return Err(lastError ?? new Error('Unknown retry failure'))
}

/**
 * Analyzes text-only API response for error handling
 */
export function analyzeTextOnlyResponse(responseText: string): {
  reason: string
  retryable: boolean
  suggestion: string
} {
  const lowerText = responseText.toLowerCase()

  // Content policy refusal
  if (
    lowerText.includes('cannot') ||
    lowerText.includes('unable to') ||
    lowerText.includes('policy') ||
    lowerText.includes('inappropriate')
  ) {
    return {
      reason: 'Content policy restriction',
      retryable: false,
      suggestion:
        'Modify the content description to avoid content restrictions. ' +
        'Remove any potentially sensitive content.',
    }
  }

  // Technical refusal
  if (lowerText.includes('error') || lowerText.includes('failed')) {
    return {
      reason: 'Technical error',
      retryable: true,
      suggestion: 'Try again with a simpler style reference or content description.',
    }
  }

  // Rate limiting
  if (lowerText.includes('rate') || lowerText.includes('limit') || lowerText.includes('quota')) {
    return {
      reason: 'Rate limit exceeded',
      retryable: true,
      suggestion: 'Wait a moment before trying again.',
    }
  }

  // Default
  return {
    reason: 'Unknown API response',
    retryable: true,
    suggestion: 'Try again with different parameters.',
  }
}

/**
 * Parses style analysis response from Gemini into structured format (AC-28)
 */
export function parseStyleAnalysisResponse(responseText: string): StyleAnalysisResponse {
  // Default values
  const response: StyleAnalysisResponse = {
    analyzed: true,
    extractedPalette: [],
    dominantTextures: [],
    detectedTechniques: [],
    moodDescriptors: [],
    estimatedGenerationTime: '15-30 seconds',
    styleComplexity: 'medium',
    recommendedStrength: 0.8,
  }

  // Parse hex colors
  const hexColorRegex = /#[0-9a-fA-F]{6}/g
  const colors = responseText.match(hexColorRegex)
  if (colors) {
    response.extractedPalette = [...new Set(colors)].slice(0, 8)
  }

  // Parse complexity
  const lowerText = responseText.toLowerCase()
  if (lowerText.includes('high complexity') || lowerText.includes('complex')) {
    response.styleComplexity = 'high'
    response.estimatedGenerationTime = '30-60 seconds'
    response.recommendedStrength = 0.7
  } else if (lowerText.includes('low complexity') || lowerText.includes('simple')) {
    response.styleComplexity = 'low'
    response.estimatedGenerationTime = '10-20 seconds'
    response.recommendedStrength = 0.9
  }

  // Parse textures
  const textureKeywords = [
    'impasto',
    'smooth',
    'rough',
    'gradient',
    'stippled',
    'hatched',
    'dotted',
    'brushed',
  ]
  for (const texture of textureKeywords) {
    if (lowerText.includes(texture)) {
      response.dominantTextures.push(texture)
    }
  }

  // Parse techniques
  const techniqueKeywords = [
    'pointillism',
    'impressionism',
    'expressionism',
    'realism',
    'abstract',
    'surrealism',
    'minimalism',
    'chiaroscuro',
    'sfumato',
  ]
  for (const technique of techniqueKeywords) {
    if (lowerText.includes(technique)) {
      response.detectedTechniques.push(technique)
    }
  }

  // Parse mood
  const moodKeywords = [
    'serene',
    'dramatic',
    'peaceful',
    'energetic',
    'melancholic',
    'joyful',
    'mysterious',
    'vibrant',
  ]
  for (const mood of moodKeywords) {
    if (lowerText.includes(mood)) {
      response.moodDescriptors.push(mood)
    }
  }

  return response
}

/**
 * Gets the style analysis prompt
 */
export function getStyleAnalysisPrompt(): string {
  return STYLE_ANALYSIS_PROMPT
}

/**
 * Calculates timeout based on size and content
 */
export function calculateTimeout(size: '2k' | '4k'): number {
  return size === '4k' ? PERFORMANCE_GUARDS.highResTimeout : PERFORMANCE_GUARDS.standardTimeout
}

/**
 * Generates output filename for styled image
 */
export function generateOutputFilename(
  customFilename: string | undefined,
  outputFormat: string
): string {
  if (customFilename) {
    const sanitized = sanitizeFilename(customFilename)
    // Ensure proper extension
    if (!sanitized.toLowerCase().endsWith(`.${outputFormat}`)) {
      return `${sanitized}.${outputFormat}`
    }
    return sanitized
  }

  const timestamp = Date.now()
  return `style-transfer-${timestamp}.${outputFormat}`
}
