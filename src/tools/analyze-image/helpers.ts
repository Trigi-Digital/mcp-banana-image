/**
 * Analyze Image Tool Helpers
 *
 * Pure helper functions extracted from handler for modularity.
 * Keeps handler.ts under 500 lines as per CLAUDE.md file size limits.
 *
 * @module tools/analyze-image/helpers
 */

import { createHash } from 'node:crypto'
import * as fs from 'node:fs/promises'
import type { Result } from 'src/shared/result-types'
import { Err, InputValidationError, Ok, SecurityError } from 'src/shared/result-types'
import type { SecurityManager } from 'src/shared/security'
import { sanitizePrompt } from 'src/shared/security'
import { PERFORMANCE_GUARDS } from './schema'
import type { AnalysisResponse, AnalysisType, CacheEntry, ValidatedInput } from './types'

// Cache for analysis results (module-level singleton)
const analysisCache = new Map<string, CacheEntry>()

// Pending requests for coalescing (module-level singleton)
const pendingRequests = new Map<string, Promise<AnalysisResponse>>()

/**
 * Semantic prompts per analysis type (5 Whys insight: visual → semantic bridging)
 */
export const SEMANTIC_PROMPTS: Record<AnalysisType, string> = {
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

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
export const PARAMETER_ALIASES: Record<string, string> = {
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
export function formatBytes(bytes: number): string {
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
        `Image analysis failed: file size ${formatBytes(stats.size)} exceeds 10MB limit. Compress or resize the image before analysis.`,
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
          `Image analysis failed: unsupported image format "${detectedType}". Supported formats: JPEG, PNG, WebP, GIF, HEIC, HEIF.`,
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
export async function detectAnimatedGif(buffer: Buffer): Promise<boolean> {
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
export function truncateAltText(text: string, maxLength = 125): string {
  const chars = [...text] // Unicode-aware split
  if (chars.length <= maxLength) return text

  // Find word boundary for clean truncation
  const truncated = chars.slice(0, maxLength - 1).join('')
  const lastSpace = truncated.lastIndexOf(' ')

  return lastSpace > maxLength * 0.7 ? `${truncated.slice(0, lastSpace)}…` : `${truncated}…`
}

/**
 * Generates cache key from image content hash + parameters
 * Includes extractText in key to prevent cache collision (L3 fix)
 */
export async function getCacheKey(
  imagePath: string,
  analysisType: string,
  extractText: boolean,
  focusOn?: string,
  model?: string
): Promise<string> {
  const buffer = await fs.readFile(imagePath)
  const imageHash = createHash('sha256').update(buffer).digest('hex').slice(0, 16)
  return `${imageHash}:${analysisType}:${extractText}:${focusOn || 'none'}:${model || 'default'}`
}

/**
 * Gets cached result if valid (What-If #6)
 */
export function getFromCache(key: string): AnalysisResponse | null {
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
export function storeInCache(key: string, result: AnalysisResponse): void {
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
 * Gets pending request for coalescing (H1 fix)
 */
export function getPendingRequest(key: string): Promise<AnalysisResponse> | undefined {
  return pendingRequests.get(key)
}

/**
 * Sets pending request for coalescing (H1 fix)
 */
export function setPendingRequest(key: string, promise: Promise<AnalysisResponse>): void {
  pendingRequests.set(key, promise)
}

/**
 * Removes pending request after completion (H1 fix)
 */
export function removePendingRequest(key: string): void {
  pendingRequests.delete(key)
}

/**
 * Clears the analysis cache and pending requests (for testing)
 */
export function clearAnalysisCache(): void {
  analysisCache.clear()
  pendingRequests.clear()
}

/**
 * Converts file to base64 for Gemini API (async fs/promises)
 */
export async function fileToBase64(filePath: string): Promise<string> {
  const buffer = await fs.readFile(filePath)
  return buffer.toString('base64')
}

/**
 * Builds analysis prompt based on type and options
 */
export function buildAnalysisPrompt(
  analysisType: AnalysisType,
  extractText: boolean,
  includeModeration: boolean,
  focusOn?: string,
  context?: string
): string {
  let prompt = SEMANTIC_PROMPTS[analysisType]

  if (extractText && analysisType !== 'detailed') {
    prompt += '\n\nAlso extract and include any visible text in the image.'
  }

  // H2 fix: Use includeModeration parameter
  if (includeModeration) {
    prompt +=
      '\n\nAlso assess if the image contains any NSFW, harmful, or inappropriate content. ' +
      'If detected, include a "moderationFlag": true in your response with "moderationReason" explaining why.'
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
 * Loads and validates input image
 */
export async function loadAndValidateImage(
  imagePath: string,
  securityManager: SecurityManager
): Promise<Result<ValidatedInput, InputValidationError | SecurityError>> {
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
      new InputValidationError(
        `Image analysis failed: file not found at "${imagePath}". Verify the file path is correct and provide a valid path to an existing image file.`,
        'Check the file path and try again.'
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
