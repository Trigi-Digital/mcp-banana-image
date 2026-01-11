/**
 * Generate Logo Tool Handler
 *
 * Handles the generate_logo tool execution following ADR-002 tool organization.
 * Implements logo-specific prompt building, image generation, and response building.
 * Supports multiple aspect ratio outputs (square, horizontal, vertical).
 *
 * @module tools/generate-logo/handler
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
import { type GenerateLogoInput, generateLogoSchema } from './schema'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
const PARAMETER_ALIASES: Record<string, string> = {
  business_name: 'businessName',
  primary_color: 'primaryColor',
  secondary_color: 'secondaryColor',
  icon_only: 'iconOnly',
  aspect_ratio: 'aspectRatio',
  transparent_background: 'transparentBackground',
  file_name: 'fileName',
  output_variants: 'outputVariants',
  business_description: 'businessDescription',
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
 * Aspect ratio variants for logo generation
 */
const LOGO_VARIANTS = {
  square: '1:1',
  horizontal: '16:9',
  vertical: '3:4',
} as const

/**
 * Dependencies for the generate logo handler
 */
export interface GenerateLogoDeps {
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
export function createDefaultDeps(): GenerateLogoDeps {
  return {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
    imageProcessor: createImageProcessor(),
  }
}

/**
 * Style-specific prompt modifiers for logo generation
 */
const LOGO_STYLE_MODIFIERS: Record<string, string> = {
  minimalist: 'clean, simple, minimal elements, flat design, modern simplicity',
  vintage: 'retro style, classic typography, aged textures, nostalgic feel',
  modern: 'contemporary, sleek, professional, clean lines, forward-looking',
  playful: 'fun, colorful, whimsical, friendly, approachable design',
  corporate: 'professional, trustworthy, established, business-appropriate',
  elegant: 'sophisticated, refined, luxury feel, graceful typography',
  bold: 'strong, impactful, eye-catching, confident, powerful presence',
  handwritten: 'hand-lettered, organic, personal touch, artisan feel',
}

/**
 * Builds the logo generation prompt based on input parameters
 */
function buildLogoPrompt(params: GenerateLogoInput): string {
  const parts: string[] = []

  // Base instruction
  parts.push(`Create a professional logo for "${params.businessName}"`)

  // Business description for context
  if (params.businessDescription) {
    parts.push(`The business is: ${params.businessDescription}`)
  }

  // Tagline if present
  if (params.tagline) {
    parts.push(`Include the tagline: "${params.tagline}"`)
  }

  // Style
  const styleModifier = LOGO_STYLE_MODIFIERS[params.style]
  if (styleModifier) {
    parts.push(`Style: ${params.style} - ${styleModifier}`)
  }

  // Colors
  if (params.primaryColor) {
    parts.push(`Primary color: ${params.primaryColor}`)
  }
  if (params.secondaryColor) {
    parts.push(`Secondary color: ${params.secondaryColor}`)
  }

  // Icon-only mode
  if (params.iconOnly) {
    parts.push('Create an icon or symbol only, WITHOUT any text')
    parts.push('The icon should be recognizable and represent the business concept')
  } else {
    parts.push('The text should be clear, readable, and professionally styled')
    parts.push('Typography should match the overall logo style')
  }

  // Transparent background
  if (params.transparentBackground) {
    parts.push('Use a transparent background')
  }

  // Quality requirements
  parts.push('The logo should be vector-quality, suitable for scaling')
  parts.push('Ensure high contrast and readability at all sizes')

  return parts.join('. ')
}

/**
 * Generates a sanitized filename for the logo
 */
function generateFilename(
  businessName: string,
  aspectRatioSuffix: string,
  customFileName?: string
): string {
  const sanitizedBusinessName = businessName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 30)

  const baseName = customFileName
    ? path.basename(customFileName).replace(/\.[^.]+$/, '')
    : `logo-${sanitizedBusinessName}-${Date.now()}`

  return `${baseName}${aspectRatioSuffix}.png`
}

/**
 * Initializes lazy-loaded clients
 */
async function initializeClients(
  deps: GenerateLogoDeps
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
 * Handles the generate_logo tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateLogo(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateLogoDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  // Check for deprecated parameters
  checkDeprecations('generate_logo', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('generate_logo', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = generateLogoSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Build logo-specific prompt
  const logoPrompt = buildLogoPrompt(params)

  // Sanitize prompt for security
  const sanitizedPrompt = sanitizePrompt(logoPrompt)

  logger.info('generate-logo-handler', 'Building logo prompt', {
    businessName: params.businessName,
    style: params.style,
    iconOnly: params.iconOnly,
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

  // Determine which aspect ratios to generate
  const aspectRatiosToGenerate: Array<{ ratio: string; suffix: string }> = []

  if (params.outputVariants) {
    // Generate all three variants (square, horizontal, vertical)
    aspectRatiosToGenerate.push(
      { ratio: LOGO_VARIANTS.square, suffix: '-square' },
      { ratio: LOGO_VARIANTS.horizontal, suffix: '-horizontal' },
      { ratio: LOGO_VARIANTS.vertical, suffix: '-vertical' }
    )
  } else {
    // Generate single aspect ratio as specified
    aspectRatiosToGenerate.push({ ratio: params.aspectRatio, suffix: '' })
  }

  // Storage for generated files
  const generatedFiles: string[] = []
  let primaryImageData: Buffer | undefined

  // Generate logos for each aspect ratio
  for (const { ratio, suffix } of aspectRatiosToGenerate) {
    const generationResult = await geminiClient.generateImage({
      prompt: sanitizedPrompt,
      aspectRatio: ratio,
    })

    if (!generationResult.success) {
      return Err(generationResult.error)
    }

    // Store primary image data for response
    if (!primaryImageData) {
      primaryImageData = generationResult.data.imageData
    }

    // Generate filename
    const fileName = generateFilename(params.businessName, suffix, params.fileName)
    const outputPath = path.join(configResult.data.imageOutputDir, fileName)

    // Validate output path
    const sanitizedPath = securityManager.sanitizeFilePath(outputPath)
    if (!sanitizedPath.success) {
      return Err(sanitizedPath.error)
    }

    // Save image
    const saveResult = await fileManager.saveImage(generationResult.data.imageData, {
      outputPath: sanitizedPath.data,
    })
    if (!saveResult.success) {
      return Err(saveResult.error)
    }

    generatedFiles.push(saveResult.data.filePath)

    logger.info('generate-logo-handler', 'Logo variant generated', {
      businessName: params.businessName,
      aspectRatio: ratio,
      outputPath: saveResult.data.filePath,
    })
  }

  // Ensure we have image data
  if (!primaryImageData) {
    return Err(
      new InputValidationError(
        'Logo generation failed: no image data received from API.',
        'Try again with a different prompt.'
      )
    )
  }

  logger.info('generate-logo-handler', 'Logo generation completed', {
    businessName: params.businessName,
    style: params.style,
    variantsGenerated: generatedFiles.length,
    outputPaths: generatedFiles,
  })

  // Build response using new buildSuccess method
  const primaryFilePath = generatedFiles[0]
  if (!primaryFilePath) {
    return Err(
      new InputValidationError('Logo generation failed: no output file path.', 'Try again.')
    )
  }

  const response = await responseBuilder.buildSuccess(primaryImageData, primaryFilePath)

  // If multiple variants were generated, add info about additional files
  if (generatedFiles.length > 1) {
    const textContent = response.content[0]
    if (textContent && textContent.type === 'text') {
      const additionalInfo = `\n\nGenerated ${generatedFiles.length} logo variants:\n${generatedFiles.map((f) => `- ${path.basename(f)}`).join('\n')}`
      textContent.text += additionalInfo
    }
  }

  return Ok(response as CallToolResult)
}
