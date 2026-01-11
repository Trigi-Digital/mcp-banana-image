/**
 * Generate Social Media Tool Handler
 *
 * Handles the generate_social_media tool execution following ADR-002 tool organization.
 * Implements platform-specific prompt building with style options, content types,
 * and text position for professional social media content creation.
 *
 * @module tools/generate-social-media/handler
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
import {
  type GenerateSocialMediaInput,
  PLATFORM_ALIASES,
  PLATFORM_SETTINGS,
  SOCIAL_MEDIA_PLATFORMS,
  generateSocialMediaSchema,
} from './schema'
import type {
  PlatformSettings,
  SocialMediaContentType,
  SocialMediaPlatform,
  SocialMediaStyle,
  TextPosition,
} from './types'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
const PARAMETER_ALIASES: Record<string, string> = {
  content_type: 'contentType',
  text_position: 'textPosition',
  output_format: 'outputFormat',
  output_filename: 'outputFilename',
}

/**
 * Stopping power prompt additions for all social media content
 */
const STOPPING_POWER_PROMPTS = [
  'Eye-catching, scroll-stopping visual',
  'High contrast with clear focal point',
  'Designed for quick engagement',
  'Professional composition and color balance',
]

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
 * Normalizes platform alias to full platform name
 * Note: Returns string type since validation happens separately in validatePlatform()
 */
export function normalizePlatformAlias(input: string): string {
  const normalized = input.toLowerCase().trim()

  // Check if it's an alias
  const aliasMatch = PLATFORM_ALIASES[normalized]
  if (aliasMatch) {
    return aliasMatch
  }

  // Check if it's already a valid platform name
  if (SOCIAL_MEDIA_PLATFORMS.includes(normalized as SocialMediaPlatform)) {
    return normalized
  }

  // Return as-is, validation will catch invalid platforms in validatePlatform()
  return normalized
}

/**
 * Gets platform settings using object map lookup (O(1))
 */
export function getPlatformSettings(platform: SocialMediaPlatform): PlatformSettings {
  const settings = PLATFORM_SETTINGS[platform]
  if (settings) {
    return settings
  }
  // Fallback for unknown platforms (shouldn't happen with validation)
  return {
    aspectRatio: '1:1',
    style: 'general',
    promptAdditions: [],
  }
}

/**
 * Returns style-specific prompt enhancements
 */
export function getStylePromptEnhancements(style: SocialMediaStyle): string[] {
  switch (style) {
    case 'vibrant':
      return ['Bright, saturated colors', 'High energy visual', 'Eye-catching and bold']
    case 'minimal':
      return ['Clean, minimalist design', 'Lots of whitespace', 'Simple and elegant']
    case 'professional':
      return ['Corporate and polished', 'Sophisticated color palette', 'Business-appropriate']
    case 'playful':
      return ['Fun and whimsical', 'Bright, cheerful colors', 'Lighthearted mood']
    case 'bold':
      return ['Strong contrast', 'Impactful visuals', 'Statement-making design']
    default:
      return []
  }
}

/**
 * Returns content type-specific prompt enhancements
 */
export function getContentTypePromptEnhancements(contentType: SocialMediaContentType): string[] {
  switch (contentType) {
    case 'announcement':
      return ['Attention-grabbing layout', 'Clear focal point', 'Space for important information']
    case 'promotion':
      return ['Sale/offer focused', 'Urgency-inducing design', 'Clear call-to-action space']
    case 'quote':
      return ['Text-friendly background', 'Inspirational mood', 'Clean space for quote text']
    case 'behind-the-scenes':
      return ['Authentic, candid feel', 'Natural lighting style', 'Documentary aesthetic']
    case 'tutorial':
      return ['Step-by-step friendly layout', 'Educational visual style', 'Clear and instructive']
    case 'product-showcase':
      return ['Product-focused composition', 'Professional presentation', 'Highlight key features']
    case 'event':
      return [
        'Launch/webinar/event focused',
        'Space for event details and date',
        'Excitement and anticipation',
        'Clear focal point for event topic',
      ]
    default:
      return []
  }
}

/**
 * Returns text position prompt for safe zone reservation
 */
export function getTextPositionPrompt(position: TextPosition): string {
  switch (position) {
    case 'top':
      return 'Leave the top 25% of the image simple/empty for text overlay'
    case 'bottom':
      return 'Leave the bottom 25% of the image simple for text overlay'
    case 'left':
      return 'Leave the left 30% of the image simple for text overlay'
    case 'right':
      return 'Leave the right 30% of the image simple for text overlay'
    case 'center':
      return 'Leave the center area simple with a subtle background for text overlay'
    default:
      return ''
  }
}

/**
 * Builds platform-specific prompt part
 */
function buildPlatformPrompt(platform: SocialMediaPlatform): string[] {
  const settings = getPlatformSettings(platform)
  const parts: string[] = []

  parts.push(`Optimized for ${platform}`)
  parts.push(`${settings.style} visual style`)
  parts.push(...settings.promptAdditions)

  return parts
}

/**
 * Builds style-specific prompt part
 */
function buildStylePrompt(style?: SocialMediaStyle): string[] {
  if (!style) {
    return []
  }
  return getStylePromptEnhancements(style)
}

/**
 * Builds content type-specific prompt part
 */
function buildContentTypePrompt(contentType?: SocialMediaContentType): string[] {
  if (!contentType) {
    return []
  }
  return getContentTypePromptEnhancements(contentType)
}

/**
 * Builds the complete social media prompt
 */
function buildSocialMediaPrompt(
  params: GenerateSocialMediaInput,
  normalizedPlatform: SocialMediaPlatform
): string {
  const parts: string[] = []

  // Base content description (content will be sanitized in final prompt sanitization)
  parts.push(`Social media content for ${normalizedPlatform}: "${params.content}"`)

  // Platform-specific enhancements
  parts.push(...buildPlatformPrompt(normalizedPlatform))

  // Style enhancements (if provided)
  parts.push(...buildStylePrompt(params.style))

  // Content type enhancements (if provided)
  parts.push(...buildContentTypePrompt(params.contentType))

  // Text position for safe zone (if provided)
  if (params.textPosition) {
    const textPositionPrompt = getTextPositionPrompt(params.textPosition)
    if (textPositionPrompt) {
      parts.push(textPositionPrompt)
    }
  }

  // Stopping power prompts (always included)
  parts.push(...STOPPING_POWER_PROMPTS)

  return parts.join('. ')
}

/**
 * Generates a sanitized filename with platform suffix
 */
function generateFilename(
  content: string,
  platform: SocialMediaPlatform,
  outputFormat: string,
  customFilename?: string
): string {
  const sanitizedContent = content
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 20)

  const baseName = customFilename
    ? path.basename(customFilename).replace(/\.[^.]+$/, '')
    : `social-${sanitizedContent}-${platform}-${Date.now()}`

  return `${baseName}.${outputFormat}`
}

/**
 * Dependencies for the generate social media handler
 */
export interface GenerateSocialMediaDeps {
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
export function createDefaultDeps(): GenerateSocialMediaDeps {
  return {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
    imageProcessor: createImageProcessor(),
  }
}

/**
 * Initializes lazy-loaded clients
 */
async function initializeClients(
  deps: GenerateSocialMediaDeps
): Promise<Result<{ geminiClient: ImageProvider }, BaseError>> {
  const configResult = getConfig()
  if (!configResult.success) {
    return Err(configResult.error)
  }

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
 * Validates that the normalized platform is a valid platform
 */
function validatePlatform(platform: string): Result<SocialMediaPlatform, InputValidationError> {
  const normalized = normalizePlatformAlias(platform)

  if (!SOCIAL_MEDIA_PLATFORMS.includes(normalized as SocialMediaPlatform)) {
    return Err(
      new InputValidationError(
        `Social media generation failed: invalid platform "${platform}". ` +
          `Valid platforms: ${SOCIAL_MEDIA_PLATFORMS.join(', ')} or use aliases like ig, fb, yt, tt.`,
        'Use a valid platform name or alias.'
      )
    )
  }

  return Ok(normalized as SocialMediaPlatform)
}

/**
 * Handles the generate_social_media tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateSocialMedia(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateSocialMediaDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  // Check for deprecated parameters
  checkDeprecations('generate_social_media', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('generate_social_media', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = generateSocialMediaSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Validate and normalize platform
  const platformResult = validatePlatform(params.platform)
  if (!platformResult.success) {
    return Err(platformResult.error)
  }
  const normalizedPlatform = platformResult.data

  // Get platform settings for aspect ratio
  const platformSettings = getPlatformSettings(normalizedPlatform)

  // Build social media-specific prompt
  const socialMediaPrompt = buildSocialMediaPrompt(params, normalizedPlatform)

  // Sanitize final prompt for security (defense in depth)
  const sanitizedPrompt = sanitizePrompt(socialMediaPrompt)

  logger.info('generate-social-media-handler', 'Building social media prompt', {
    content: params.content,
    platform: normalizedPlatform,
    style: params.style,
    contentType: params.contentType,
    textPosition: params.textPosition,
    aspectRatio: platformSettings.aspectRatio,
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

  // Generate social media image
  const generationResult = await geminiClient.generateImage({
    prompt: sanitizedPrompt,
    aspectRatio: platformSettings.aspectRatio,
  })

  if (!generationResult.success) {
    return Err(generationResult.error)
  }

  const imageData = generationResult.data.imageData

  // Ensure we have image data
  if (!imageData || imageData.length === 0) {
    return Err(
      new InputValidationError(
        'Social media generation failed: no image data received from API.',
        'Simplify your content description or try a different platform. Check API status if issue persists.'
      )
    )
  }

  // Generate filename with platform suffix
  const fileName = generateFilename(
    params.content,
    normalizedPlatform,
    params.outputFormat,
    params.outputFilename
  )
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

  logger.info('generate-social-media-handler', 'Social media image generated successfully', {
    content: params.content,
    platform: normalizedPlatform,
    style: params.style,
    outputPath: saveResult.data.filePath,
  })

  // Build response using buildSuccess method
  const response = await responseBuilder.buildSuccess(imageData, saveResult.data.filePath)

  return Ok(response as CallToolResult)
}
