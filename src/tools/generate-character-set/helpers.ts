/**
 * Generate Character Set Tool Helpers
 *
 * Pure helper functions for character set generation.
 *
 * @module tools/generate-character-set/helpers
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import sharp from 'sharp'
import type { Result } from 'src/shared/result-types'
import { Err, InputValidationError, Ok, SecurityError } from 'src/shared/result-types'
import type { SecurityManager } from 'src/shared/security'
import { sanitizePrompt } from 'src/shared/security'
import {
  CHARACTER_ARCHETYPES,
  EXPRESSION_PROMPTS,
  POSE_PROMPTS,
  STYLE_KEYWORDS,
  STYLE_PROMPTS,
} from './constants'
import { PERFORMANCE_GUARDS } from './schema'
import type { CharacterExpression, CharacterPose, CharacterStyle, GeneratedImage } from './types'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
export const PARAMETER_ALIASES: Record<string, string> = {
  character_description: 'characterDescription',
  reference_image: 'referenceImage',
  output_format: 'outputFormat',
  output_filename_prefix: 'outputFilenamePrefix',
  aspect_ratio: 'aspectRatio',
  preview_mode: 'previewMode',
  output_mode: 'outputMode',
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
 * Validates reference image with full security checks
 */
export async function validateReferenceImage(
  imagePath: string,
  securityManager: SecurityManager
): Promise<Result<{ buffer: Buffer; realPath: string }, InputValidationError | SecurityError>> {
  // Sanitize path
  const sanitizedPath = securityManager.sanitizeFilePath(imagePath)
  if (!sanitizedPath.success) {
    return Err(
      new InputValidationError(
        `Character set generation failed: invalid reference image path. ${sanitizedPath.error.message}`,
        'Provide a valid local file path.'
      )
    )
  }

  // Resolve symlinks and check directory
  try {
    const realPath = await fs.realpath(sanitizedPath.data)
    const cwd = process.cwd()

    // Check if resolved path is within allowed directory
    if (!realPath.startsWith(cwd) && !path.isAbsolute(realPath)) {
      return Err(
        new SecurityError(
          'Character set generation failed: reference image path resolves outside allowed directory.'
        )
      )
    }

    // Check file exists
    try {
      await fs.access(realPath)
    } catch {
      return Err(
        new InputValidationError(
          `Character set generation failed: reference image not found at "${imagePath}".`,
          'Verify the file path is correct.'
        )
      )
    }

    // Check file size BEFORE loading into memory
    const stats = await fs.stat(realPath)
    if (stats.size > PERFORMANCE_GUARDS.maxReferenceFileSize) {
      return Err(
        new InputValidationError(
          `Character set generation failed: reference image size (${formatBytes(stats.size)}) exceeds ${formatBytes(PERFORMANCE_GUARDS.maxReferenceFileSize)} limit.`,
          'Use a smaller reference image (under 10MB).'
        )
      )
    }

    if (stats.size === 0) {
      return Err(
        new InputValidationError(
          'Character set generation failed: reference image file is empty.',
          'Provide a valid, non-empty image file.'
        )
      )
    }

    // Read file
    const buffer = await fs.readFile(realPath)

    // Validate image dimensions
    const image = sharp(buffer)
    try {
      const metadata = await image.metadata()

      if (
        (metadata.width && metadata.width > PERFORMANCE_GUARDS.maxImageDimensions) ||
        (metadata.height && metadata.height > PERFORMANCE_GUARDS.maxImageDimensions)
      ) {
        return Err(
          new InputValidationError(
            `Character set generation failed: reference image dimensions (${metadata.width}x${metadata.height}) exceed ${PERFORMANCE_GUARDS.maxImageDimensions}x${PERFORMANCE_GUARDS.maxImageDimensions} limit.`,
            'Resize the image to smaller dimensions.'
          )
        )
      }

      return Ok({ buffer, realPath })
    } finally {
      image.destroy()
    }
  } catch (error) {
    if (error instanceof InputValidationError || error instanceof SecurityError) {
      return Err(error)
    }
    return Err(
      new InputValidationError(
        `Character set generation failed: could not read reference image. ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Check the file path and permissions.'
      )
    )
  }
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
 * Builds initial character prompt for first image generation
 */
export function buildCharacterPrompt(
  characterDescription: string,
  style: CharacterStyle,
  pose: CharacterPose
): string {
  const sanitizedDescription = sanitizePrompt(characterDescription)
  const stylePrompt = STYLE_PROMPTS[style]
  const posePrompt = POSE_PROMPTS[pose]

  const prompt = `Create a character illustration: ${sanitizedDescription}

${stylePrompt}

Pose: ${posePrompt}

Requirements:
- Full character visible
- Consistent character design
- Clean background for easy extraction
- High quality, detailed artwork
- Suitable for character turnaround or series`

  // Final sanitization for defense in depth
  return sanitizePrompt(prompt)
}

/**
 * Builds pose-specific prompt with reference to existing character
 */
export function buildPosePrompt(
  characterDescription: string,
  style: CharacterStyle,
  pose: CharacterPose
): string {
  const sanitizedDescription = sanitizePrompt(characterDescription)
  const stylePrompt = STYLE_PROMPTS[style]
  const posePrompt = POSE_PROMPTS[pose]

  const prompt = `Generate a new pose of this exact same character: ${sanitizedDescription}

${stylePrompt}

New pose: ${posePrompt}

CRITICAL: Maintain EXACTLY the same character features:
- Same face shape, eyes, hair color and style
- Same body proportions and build
- Same clothing and accessories
- Same color palette and art style
- Only change the pose as specified

This must look like the same character in a different position.`

  return sanitizePrompt(prompt)
}

/**
 * Builds expression-specific prompt with reference
 */
export function buildExpressionPrompt(
  characterDescription: string,
  style: CharacterStyle,
  expression: CharacterExpression,
  pose?: CharacterPose
): string {
  const sanitizedDescription = sanitizePrompt(characterDescription)
  const stylePrompt = STYLE_PROMPTS[style]
  const expressionPrompt = EXPRESSION_PROMPTS[expression]
  const posePrompt = pose ? POSE_PROMPTS[pose] : POSE_PROMPTS.front

  const prompt = `Generate this exact same character with a different expression: ${sanitizedDescription}

${stylePrompt}

Expression: ${expressionPrompt}
Pose: ${posePrompt}

CRITICAL: Maintain EXACTLY the same character features:
- Same face shape, hair color and style
- Same body proportions and build
- Same clothing and accessories
- Same color palette and art style
- Only change the facial expression as specified

This must look like the same character showing a different emotion.`

  return sanitizePrompt(prompt)
}

/**
 * Detects character archetype from description for prompt optimization
 */
export function detectCharacterArchetype(description: string): string | null {
  const lowerDesc = description.toLowerCase()

  for (const [archetype, keywords] of Object.entries(CHARACTER_ARCHETYPES)) {
    for (const keyword of keywords) {
      if (lowerDesc.includes(keyword)) {
        return archetype
      }
    }
  }

  return null
}

/**
 * Infers art style from description if not explicitly specified
 */
export function inferStyle(description: string): CharacterStyle | null {
  const lowerDesc = description.toLowerCase()

  for (const [style, keywords] of Object.entries(STYLE_KEYWORDS)) {
    for (const keyword of keywords) {
      if (lowerDesc.includes(keyword)) {
        return style as CharacterStyle
      }
    }
  }

  return null
}

/**
 * Allocates timeout budget proportionally
 * First image gets 25% of budget (reference establishment)
 * Remaining budget divided among other images
 */
export function allocateTimeoutBudget(itemCount: number, totalTimeout: number): number[] {
  if (itemCount <= 0) return []
  if (itemCount === 1) return [totalTimeout]

  const firstImageBudget = totalTimeout * PERFORMANCE_GUARDS.firstImageBudgetRatio
  const remainingBudget = totalTimeout - firstImageBudget
  const perItemBudget = remainingBudget / Math.max(1, itemCount - 1)

  return [firstImageBudget, ...Array(itemCount - 1).fill(perItemBudget)]
}

/**
 * Generates output filenames for character set
 */
export function generateFilenames(
  prefix: string | undefined,
  items: Array<{ name: string; type: 'pose' | 'expression'; index: number }>,
  outputFormat: string
): string[] {
  const basePrefix = prefix ? sanitizeFilename(prefix) : 'character'
  const timestamp = Date.now()

  return items.map((item) => {
    const sanitizedName = sanitizeFilename(item.name)
    return `${basePrefix}-${item.type}-${sanitizedName}-${timestamp}-${item.index}.${outputFormat}`
  })
}

/**
 * Combines generated images into results
 */
export function combineResults(results: GeneratedImage[]): {
  successful: GeneratedImage[]
  failed: GeneratedImage[]
  warnings: string[]
} {
  const successful = results.filter((r) => r.success)
  const failed = results.filter((r) => !r.success)
  const warnings: string[] = []

  if (failed.length > 0) {
    warnings.push(
      `${failed.length} of ${results.length} images failed to generate. ` +
        `Failed: ${failed.map((f) => f.name).join(', ')}`
    )
  }

  return { successful, failed, warnings }
}

/**
 * Detects potential inconsistency issues in reference image
 */
export async function detectInconsistency(
  imagePath: string
): Promise<{ hasIssues: boolean; warnings: string[] }> {
  const warnings: string[] = []

  try {
    const image = sharp(imagePath)
    try {
      const metadata = await image.metadata()

      // Check if image is very small (may lose detail)
      if ((metadata.width && metadata.width < 256) || (metadata.height && metadata.height < 256)) {
        warnings.push(
          'Reference image is small (under 256px). Character details may not be preserved accurately.'
        )
      }

      // Check aspect ratio (extreme ratios may cause issues)
      if (metadata.width && metadata.height) {
        const ratio = metadata.width / metadata.height
        if (ratio < 0.25 || ratio > 4) {
          warnings.push(
            'Reference image has extreme aspect ratio. This may affect consistency in standard poses.'
          )
        }
      }

      return { hasIssues: warnings.length > 0, warnings }
    } finally {
      image.destroy()
    }
  } catch {
    return { hasIssues: false, warnings: [] }
  }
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
 * Creates a sprite sheet from multiple images
 */
export async function createSpriteSheet(
  images: Buffer[],
  cols?: number
): Promise<Result<Buffer, InputValidationError>> {
  if (images.length === 0) {
    return Err(
      new InputValidationError(
        'Cannot create sprite sheet from empty image array.',
        'Provide at least one image.'
      )
    )
  }

  try {
    // Get dimensions of all images
    const dimensions = await Promise.all(
      images.map(async (buffer) => {
        const metadata = await sharp(buffer).metadata()
        return { width: metadata.width ?? 256, height: metadata.height ?? 256 }
      })
    )

    // Calculate grid layout
    const count = images.length
    const columns = cols ?? Math.ceil(Math.sqrt(count))
    const rows = Math.ceil(count / columns)

    // Use max dimensions for cell size
    const cellWidth = Math.max(...dimensions.map((d) => d.width))
    const cellHeight = Math.max(...dimensions.map((d) => d.height))

    // Create composite
    const composites: sharp.OverlayOptions[] = []

    for (let i = 0; i < images.length; i++) {
      const buffer = images[i]
      if (!buffer) continue

      const col = i % columns
      const row = Math.floor(i / columns)

      // Resize to fit cell while maintaining aspect ratio
      const resized = await sharp(buffer)
        .resize(cellWidth, cellHeight, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255, alpha: 0 },
        })
        .toBuffer()

      composites.push({
        input: resized,
        left: col * cellWidth,
        top: row * cellHeight,
      })
    }

    const spriteSheet = await sharp({
      create: {
        width: columns * cellWidth,
        height: rows * cellHeight,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      },
    })
      .composite(composites)
      .png()
      .toBuffer()

    return Ok(spriteSheet)
  } catch (error) {
    return Err(
      new InputValidationError(
        `Failed to create sprite sheet: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Check that all images are valid.'
      )
    )
  }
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
        'Modify the character description to avoid content restrictions. ' +
        'Remove any potentially sensitive content.',
    }
  }

  // Technical refusal
  if (lowerText.includes('error') || lowerText.includes('failed')) {
    return {
      reason: 'Technical error',
      retryable: true,
      suggestion: 'Try again with a simpler character description or different style.',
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
 * Generates confirmation token for preview mode
 */
export function generateConfirmationToken(): string {
  return crypto.randomUUID()
}
