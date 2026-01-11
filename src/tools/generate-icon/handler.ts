/**
 * Generate Icon Tool Handler
 *
 * Handles the generate_icon tool execution following ADR-002 tool organization.
 * Implements icon-specific prompt building, image generation, and response building.
 * Supports icons, avatars, and stickers with various styles.
 *
 * @module tools/generate-icon/handler
 */

import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ImageProcessor } from 'src/core/image-processor'
import { createImageProcessor } from 'src/core/image-processor'
import type { ImageProvider } from 'src/core/providers'
import { createGeminiClient } from 'src/core/providers'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
import { getConfig } from 'src/shared/config'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import { type BaseError, Err, InputValidationError, Ok } from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager, sanitizePrompt } from 'src/shared/security'
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import { type GenerateIconInput, generateIconSchema } from './schema'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
const PARAMETER_ALIASES: Record<string, string> = {
  transparent_background: 'transparentBackground',
  background_color: 'backgroundColor',
  file_name: 'fileName',
}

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
 * Style-specific prompt modifiers for icon generation
 */
const ICON_STYLE_MODIFIERS: Record<string, string> = {
  flat: 'flat design, solid colors, no gradients, clean and simple',
  outlined: 'line-based design, hollow shapes, consistent stroke width, minimalist',
  filled: 'solid filled shapes, bold and clear, simple silhouette',
  gradient: 'smooth color gradients, modern appearance, depth through color transitions',
  '3d': 'three-dimensional appearance, subtle shadows, depth and volume',
  'hand-drawn': 'sketch-like style, organic lines, artistic and personal feel',
}

/**
 * Purpose-specific prompt templates
 */
const PURPOSE_TEMPLATES = {
  icon: {
    prefix: 'Create a clean, simple icon of',
    requirements: [
      'Design for clarity at small sizes (16x16 to 256x256 pixels)',
      'Use consistent line weight',
      'Ensure recognizable at a glance',
      'Suitable for app icons or UI elements',
    ],
  },
  avatar: {
    prefix: 'Create an avatar image of',
    requirements: [
      'Optimized for circular cropping',
      'Clear focal point in center',
      'Works well at small profile sizes',
      'Suitable for user profiles and chat',
    ],
  },
  sticker: {
    prefix: 'Create an expressive sticker of',
    requirements: [
      'Bold outlines for messaging apps',
      'Vibrant and eye-catching colors',
      'Clear expression or emotion',
      'Suitable for messaging and social media',
    ],
  },
} as const

/**
 * Dependencies for the generate icon handler
 */
export interface GenerateIconDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  imageProcessor: ImageProcessor
  geminiClient?: ImageProvider
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): GenerateIconDeps {
  return {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
    imageProcessor: createImageProcessor(),
  }
}

/**
 * Builds the icon generation prompt based on input parameters
 */
function buildIconPrompt(params: GenerateIconInput): string {
  const parts: string[] = []

  // Get purpose template
  const template = PURPOSE_TEMPLATES[params.purpose]
  parts.push(`${template.prefix} "${params.description}"`)

  // Add purpose-specific requirements
  for (const requirement of template.requirements) {
    parts.push(requirement)
  }

  // Add style modifier
  const styleModifier = ICON_STYLE_MODIFIERS[params.style]
  if (styleModifier) {
    parts.push(`Style: ${params.style} - ${styleModifier}`)
  }

  // Background handling
  if (params.transparentBackground) {
    parts.push('Use a transparent background')
  } else if (params.backgroundColor) {
    parts.push(`Background color: ${params.backgroundColor}`)
  }

  // Size consideration
  parts.push(`Target size: ${params.size}x${params.size} pixels`)

  // Quality requirements
  parts.push('High quality, vector-like clarity')
  parts.push('Suitable for digital use')

  return parts.join('. ')
}

/**
 * Generates a sanitized filename for the icon
 */
function generateFilename(description: string, purpose: string, customFileName?: string): string {
  const sanitizedDescription = description
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 30)

  const baseName = customFileName
    ? path.basename(customFileName).replace(/\.[^.]+$/, '')
    : `${purpose}-${sanitizedDescription}-${Date.now()}`

  return `${baseName}.png`
}

/**
 * Initializes lazy-loaded clients
 */
async function initializeClients(
  deps: GenerateIconDeps
): Promise<Result<{ geminiClient: ImageProvider }, BaseError>> {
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

  return Ok({ geminiClient })
}

/**
 * Handles the generate_icon tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateIcon(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateIconDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  // Check for deprecated parameters
  checkDeprecations('generate_icon', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('generate_icon', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = generateIconSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Build icon-specific prompt
  const iconPrompt = buildIconPrompt(params)

  // Sanitize prompt for security
  const sanitizedPrompt = sanitizePrompt(iconPrompt)

  logger.info('generate-icon-handler', 'Building icon prompt', {
    description: params.description,
    purpose: params.purpose,
    style: params.style,
    size: params.size,
    promptLength: sanitizedPrompt.length,
  })

  // Get configuration
  const configResult = getConfig()
  if (!configResult.success) {
    return Err(configResult.error)
  }

  // Initialize clients
  const clientsResult = await initializeClients(fullDeps)
  if (!clientsResult.success) {
    return Err(clientsResult.error)
  }
  const { geminiClient } = clientsResult.data

  // Generate icon with 1:1 aspect ratio (always square for icons)
  const generationResult = await geminiClient.generateImage({
    prompt: sanitizedPrompt,
    aspectRatio: '1:1',
  })

  if (!generationResult.success) {
    return Err(generationResult.error)
  }

  const imageData = generationResult.data.imageData

  // Ensure we have image data
  if (!imageData || imageData.length === 0) {
    return Err(
      new InputValidationError(
        'Icon generation failed: no image data received from API.',
        'Try again with a different description.'
      )
    )
  }

  // Generate filename
  const fileName = generateFilename(params.description, params.purpose, params.fileName)
  const outputPath = path.join(configResult.data.imageOutputDir, fileName)

  // Validate output path
  const sanitizedPath = securityManager.sanitizeFilePath(outputPath)
  if (!sanitizedPath.success) {
    return Err(sanitizedPath.error)
  }

  // Save image
  const saveResult = await fileManager.saveImage(imageData, {
    outputPath: sanitizedPath.data,
  })
  if (!saveResult.success) {
    return Err(saveResult.error)
  }

  logger.info('generate-icon-handler', 'Icon generated successfully', {
    description: params.description,
    purpose: params.purpose,
    style: params.style,
    outputPath: saveResult.data.filePath,
  })

  // Build response using buildSuccess method
  const response = await responseBuilder.buildSuccess(imageData, saveResult.data.filePath)

  return Ok(response as CallToolResult)
}
