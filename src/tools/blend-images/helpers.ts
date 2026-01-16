/**
 * Blend Images Tool Helpers
 *
 * Pure helper functions extracted from handler for modularity.
 * Keeps handler.ts under 500 lines as per CLAUDE.md file size limits.
 *
 * @module tools/blend-images/helpers
 */

import { createHash } from 'node:crypto'
import * as fs from 'node:fs/promises'
import sharp from 'sharp'
import type { Result } from 'src/shared/result-types'
import { Err, InputValidationError, Ok, SecurityError } from 'src/shared/result-types'
import type { SecurityManager } from 'src/shared/security'
import { sanitizePrompt } from 'src/shared/security'
import { PERFORMANCE_GUARDS } from './schema'
import type { BlendMode, DimensionAnalysis, ValidatedImageInput } from './types'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
export const PARAMETER_ALIASES: Record<string, string> = {
  image_paths: 'imagePaths',
  blend_mode: 'blendMode',
  output_format: 'outputFormat',
  output_filename: 'outputFilename',
  resize_behavior: 'resizeBehavior',
  aspect_ratio: 'aspectRatio',
}

/**
 * Blend mode prompt templates
 */
export const BLEND_MODE_PROMPTS: Record<BlendMode, string> = {
  seamless: `Blend these images together seamlessly with natural, invisible transitions.
Create a cohesive composition where elements from all images merge naturally.
The result should look like a single photograph, not a composite.`,

  collage: `Arrange these images in an artistic collage layout.
Keep distinct sections for each image with creative arrangement.
Use artistic transitions between sections while maintaining visibility of all images.`,

  'double-exposure': `Create a double-exposure effect combining these images.
Layer the images with transparency, creating a dreamy, artistic overlap.
Both images should be visible through each other with balanced blending.`,

  overlay: `Overlay these images with the first image as the base.
Place subsequent images on top, preserving important elements from all.
Create a natural-looking composite with proper layering.`,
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
  return 'unknown'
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
 * Validates file size before reading full content
 */
export async function validateFileSize(
  filePath: string,
  maxSize: number = PERFORMANCE_GUARDS.maxInputSizePerImage
): Promise<Result<{ size: number }, InputValidationError>> {
  const stats = await fs.stat(filePath)
  if (stats.size > maxSize) {
    return Err(
      new InputValidationError(
        `Image blending failed: file size ${formatBytes(stats.size)} exceeds ${formatBytes(maxSize)} limit. Compress or resize the image before blending.`,
        'Use an image smaller than 10MB.'
      )
    )
  }
  if (stats.size === 0) {
    return Err(
      new InputValidationError(
        'Image blending failed: file is empty. Check if the file was properly saved.',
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
          `Image blending failed: unsupported image format "${detectedType}". Supported formats: JPEG, PNG, WebP, GIF.`,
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
 * Validates cumulative size of all images
 */
export async function validateCumulativeSize(
  filePaths: string[]
): Promise<Result<{ totalSize: number; sizes: number[] }, InputValidationError>> {
  const sizes: number[] = []
  let totalSize = 0

  for (const filePath of filePaths) {
    try {
      const stats = await fs.stat(filePath)
      sizes.push(stats.size)
      totalSize += stats.size
    } catch {
      return Err(
        new InputValidationError(
          `Image blending failed: cannot access file "${filePath}".`,
          'Verify the file path is correct.'
        )
      )
    }
  }

  if (totalSize > PERFORMANCE_GUARDS.maxTotalInputSize) {
    return Err(
      new InputValidationError(
        `Image blending failed: total image size ${formatBytes(totalSize)} exceeds ${formatBytes(PERFORMANCE_GUARDS.maxTotalInputSize)} limit. Compress images or use fewer images.`,
        'Reduce total image size to under 20MB.'
      )
    )
  }

  return Ok({ totalSize, sizes })
}

/**
 * Detects if image has alpha channel (transparency)
 */
export async function detectTransparency(mimeType: string, _filePath: string): Promise<boolean> {
  // Only PNG and WebP can have transparency
  // For simplicity, we assume PNG files may have transparency
  // A more accurate check would require loading the image with Sharp
  return mimeType === 'png' || mimeType === 'webp'
}

/**
 * Analyzes dimensions of multiple images for variance detection
 */
export function analyzeDimensions(
  dimensions: Array<{ width: number; height: number }>
): DimensionAnalysis {
  if (dimensions.length === 0) {
    return {
      hasDrasticRatioVariance: false,
      recommendedCanvasSize: { width: 1024, height: 1024 },
      normalizationInfo: 'No dimensions to analyze',
    }
  }

  // Calculate aspect ratios
  const aspectRatios = dimensions.map((d) => d.width / d.height)
  const minRatio = Math.min(...aspectRatios)
  const maxRatio = Math.max(...aspectRatios)

  // Check for >10:1 variance
  const hasDrasticRatioVariance = maxRatio / minRatio > 10

  // Calculate average dimensions for canvas size
  const avgWidth = Math.round(dimensions.reduce((sum, d) => sum + d.width, 0) / dimensions.length)
  const avgHeight = Math.round(dimensions.reduce((sum, d) => sum + d.height, 0) / dimensions.length)

  // Cap at 4096 (API limit)
  const recommendedCanvasSize = {
    width: Math.min(avgWidth, 4096),
    height: Math.min(avgHeight, 4096),
  }

  const normalizationInfo = hasDrasticRatioVariance
    ? `Images have drastically different aspect ratios (${minRatio.toFixed(2)} to ${maxRatio.toFixed(2)}). Auto-resizing applied.`
    : 'Dimensions normalized to common canvas size.'

  return {
    hasDrasticRatioVariance,
    recommendedCanvasSize,
    normalizationInfo,
  }
}

/**
 * Builds blend prompt based on mode and user instruction
 */
export function buildBlendPrompt(
  instruction: string,
  blendMode: BlendMode,
  opacity?: number
): string {
  const modePrompt = BLEND_MODE_PROMPTS[blendMode]
  const sanitizedInstruction = sanitizePrompt(instruction)

  let prompt = `${modePrompt}

User instruction: ${sanitizedInstruction}

Create a high-quality blended image following the user's instruction while applying the ${blendMode} blending style.
Output a single cohesive image.`

  // Add opacity hint for relevant modes
  if ((blendMode === 'overlay' || blendMode === 'double-exposure') && opacity !== undefined) {
    prompt += `\n\nUse approximately ${Math.round(opacity * 100)}% opacity for the overlay effect.`
  }

  // Final sanitization for defense in depth
  return sanitizePrompt(prompt)
}

/**
 * Generates a unique output filename
 */
export function generateOutputFilename(outputFormat: string): string {
  const timestamp = Date.now()
  const randomSuffix = crypto.randomUUID().slice(0, 8)
  return `blended-${timestamp}-${randomSuffix}.${outputFormat}`
}

/**
 * Converts file to base64 for Gemini API
 */
export async function fileToBase64(filePath: string): Promise<string> {
  const buffer = await fs.readFile(filePath)
  return buffer.toString('base64')
}

/**
 * Generates cache key from image content hashes + parameters
 */
export async function getCacheKey(
  imagePaths: string[],
  blendMode: string,
  instruction: string
): Promise<string> {
  const hashes: string[] = []

  for (const imagePath of imagePaths) {
    try {
      const buffer = await fs.readFile(imagePath)
      const hash = createHash('sha256').update(buffer).digest('hex').slice(0, 8)
      hashes.push(hash)
    } catch {
      hashes.push('unknown')
    }
  }

  const combinedHash = createHash('sha256')
    .update(hashes.join(':'))
    .update(blendMode)
    .update(instruction.slice(0, 100)) // Use first 100 chars of instruction
    .digest('hex')
    .slice(0, 16)

  return `blend:${combinedHash}`
}

/**
 * Validates a single image path with all security checks
 */
export async function validateSingleImagePath(
  imagePath: string,
  index: number,
  securityManager: SecurityManager
): Promise<Result<ValidatedImageInput, InputValidationError | SecurityError>> {
  // SSRF prevention
  if (
    imagePath.toLowerCase().startsWith('http://') ||
    imagePath.toLowerCase().startsWith('https://')
  ) {
    return Err(
      new SecurityError(
        `Image blending failed: URL not allowed for image path at index ${index}. Provide a local file path instead.`
      )
    )
  }

  // Sanitize path
  const sanitizedPath = securityManager.sanitizeFilePath(imagePath)
  if (!sanitizedPath.success) {
    return Err(
      new InputValidationError(
        `Image blending failed: invalid path at index ${index}. ${sanitizedPath.error.message}`,
        'Provide a valid file path.'
      )
    )
  }

  // Resolve symlinks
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
        `Image blending failed: file not found at index ${index} ("${imagePath}"). Verify the file path is correct.`,
        'Check the file path and try again.'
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

  // Check transparency
  const hasTransparency = await detectTransparency(mimeResult.data.mimeType, resolvedPath.data)

  return Ok({
    path: resolvedPath.data,
    size: sizeResult.data.size,
    mimeType: mimeResult.data.mimeType,
    hasTransparency,
  })
}

/**
 * Validates ALL image paths before loading any
 * Returns all validation errors, not just the first one
 */
export async function validateAllImagePaths(
  imagePaths: string[],
  securityManager: SecurityManager
): Promise<Result<ValidatedImageInput[], InputValidationError | SecurityError>> {
  const errors: string[] = []
  const validated: ValidatedImageInput[] = []

  // Validate cumulative size first
  const cumulativeResult = await validateCumulativeSize(imagePaths)
  if (!cumulativeResult.success) {
    return Err(cumulativeResult.error)
  }

  // Validate each path
  for (let i = 0; i < imagePaths.length; i++) {
    const imagePath = imagePaths[i]
    if (imagePath === undefined) continue

    const result = await validateSingleImagePath(imagePath, i, securityManager)
    if (!result.success) {
      errors.push(`[${i}]: ${result.error.message}`)
    } else {
      validated.push(result.data)
    }
  }

  if (errors.length > 0) {
    return Err(
      new InputValidationError(
        `Image blending failed: ${errors.length} path(s) invalid.\n${errors.join('\n')}`,
        'Fix the invalid paths and try again.'
      )
    )
  }

  return Ok(validated)
}

/**
 * Gets MIME type string for API from detected format
 */
export function getMimeTypeString(format: string): string {
  const mimeMap: Record<string, string> = {
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
  }
  return mimeMap[format] ?? 'image/png'
}

/**
 * Gets image dimensions using Sharp (H2 fix: AC 14)
 */
export async function getImageDimensions(
  filePath: string
): Promise<{ width: number; height: number } | null> {
  try {
    const metadata = await sharp(filePath).metadata()
    if (metadata.width && metadata.height) {
      return { width: metadata.width, height: metadata.height }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Detects actual transparency using Sharp (H3 fix: AC 15)
 * Checks if image has alpha channel with actual transparency data
 */
export async function detectTransparencyWithSharp(filePath: string): Promise<boolean> {
  try {
    const metadata = await sharp(filePath).metadata()
    // Check if image has alpha channel
    if (!metadata.hasAlpha) {
      return false
    }
    // For true transparency detection, sample the alpha channel
    const { data, info } = await sharp(filePath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })

    // Check if any pixel has transparency (alpha < 255)
    const channels = info.channels
    if (channels < 4) return false

    // Sample every 100th pixel for performance
    for (let i = 3; i < data.length; i += channels * 100) {
      const alpha = data[i]
      if (alpha !== undefined && alpha < 255) {
        return true
      }
    }
    return false
  } catch {
    return false
  }
}

/**
 * Creates a composite image from multiple images (M2 fix)
 * Arranges images side-by-side so Gemini can see all of them
 */
export async function createCompositeImage(
  imagePaths: string[]
): Promise<Result<Buffer, InputValidationError>> {
  try {
    // Get dimensions of all images
    const images = await Promise.all(
      imagePaths.map(async (p) => {
        const buffer = await fs.readFile(p)
        const metadata = await sharp(buffer).metadata()
        return { buffer, width: metadata.width ?? 512, height: metadata.height ?? 512 }
      })
    )

    // Calculate composite dimensions (arrange in a 2x2 grid or horizontal strip)
    const count = images.length
    let cols: number
    let rows: number

    if (count <= 2) {
      cols = 2
      rows = 1
    } else {
      cols = 2
      rows = 2
    }

    // Find max dimensions per cell
    const maxWidth = Math.max(...images.map((img) => img.width))
    const maxHeight = Math.max(...images.map((img) => img.height))

    // Cap dimensions
    const cellWidth = Math.min(maxWidth, 1024)
    const cellHeight = Math.min(maxHeight, 1024)

    const compositeWidth = cellWidth * cols
    const compositeHeight = cellHeight * rows

    // Create composite
    const composites: sharp.OverlayOptions[] = []

    for (let i = 0; i < images.length; i++) {
      const img = images[i]
      if (!img) continue

      const col = i % cols
      const row = Math.floor(i / cols)

      // Resize image to fit cell
      const resized = await sharp(img.buffer)
        .resize(cellWidth, cellHeight, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .toBuffer()

      composites.push({
        input: resized,
        left: col * cellWidth,
        top: row * cellHeight,
      })
    }

    const composite = await sharp({
      create: {
        width: compositeWidth,
        height: compositeHeight,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      },
    })
      .composite(composites)
      .png()
      .toBuffer()

    return Ok(composite)
  } catch (error) {
    return Err(
      new InputValidationError(
        `Failed to create composite image: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Check that all images are valid.'
      )
    )
  }
}
