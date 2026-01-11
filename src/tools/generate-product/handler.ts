/**
 * Generate Product Tool Handler
 *
 * Handles the generate_product tool execution following ADR-002 tool organization.
 * Implements product-specific prompt building with style presets, platform compliance,
 * and category optimization for professional e-commerce photography.
 *
 * @module tools/generate-product/handler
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
import { type GenerateProductInput, generateProductSchema } from './schema'
import type {
  MarketplacePlatform,
  PlatformRequirements,
  ProductBackground,
  ProductCategory,
  ResolvedStyleSettings,
} from './types'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
const PARAMETER_ALIASES: Record<string, string> = {
  product_description: 'productDescription',
  product_category: 'productCategory',
  aspect_ratio: 'aspectRatio',
  output_format: 'outputFormat',
  output_filename: 'outputFilename',
}

/**
 * Style preset to background + lighting mapping
 */
const STYLE_PRESETS: Record<string, ResolvedStyleSettings> = {
  clean: { background: 'white', lighting: 'studio' },
  warm: { background: 'gradient', lighting: 'soft' },
  premium: { background: 'gradient', lighting: 'dramatic' },
  rustic: { background: 'contextual', lighting: 'natural' },
  minimal: { background: 'white', lighting: 'soft' },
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
 * Resolves style preset to background + lighting settings.
 * Style preset takes precedence over individual settings.
 */
export function resolveStylePreset(params: GenerateProductInput): ResolvedStyleSettings {
  if (params.style) {
    const preset = STYLE_PRESETS[params.style]
    if (preset) {
      return preset
    }
  }
  return {
    background: params.background,
    lighting: params.lighting,
  }
}

/**
 * Returns platform-specific requirements for marketplace compliance.
 */
export function resolvePlatformRequirements(platform: MarketplacePlatform): PlatformRequirements {
  switch (platform) {
    case 'amazon':
      return {
        background: 'white',
        fillPercentage: 85,
        aspectRatio: '1:1',
        promptAdditions: [
          'Pure white background RGB(255,255,255)',
          'No props or text',
          'Product centered',
        ],
      }
    case 'shopee':
    case 'tokopedia':
      return {
        fillPercentage: 70,
        promptAdditions: ['Clean background', 'Product is main focus'],
      }
    default:
      return { promptAdditions: [] }
  }
}

/**
 * Returns category-specific prompt enhancements.
 */
export function getCategoryPromptEnhancements(category: ProductCategory): string[] {
  switch (category) {
    case 'food':
      return [
        'Appetizing, fresh appearance',
        'Avoid glossy or artificial look',
        'Natural food styling with garnish if appropriate',
        'Steam or condensation for warm items',
      ]
    case 'fashion':
      return ['Fabric texture clearly visible', 'Natural drape and fit', 'Color accuracy critical']
    case 'electronics':
      return [
        'Clean, minimalist presentation',
        'Screen or interface visible if applicable',
        'Reflective surfaces handled properly',
      ]
    case 'jewelry':
      return ['Macro detail focus', 'Sparkle and reflection', 'Scale reference if appropriate']
    case 'furniture':
      return [
        'Room context for scale',
        'Material and finish visible',
        'Lifestyle setting encouraged',
      ]
    default:
      return []
  }
}

/**
 * Builds the product photography prompt based on input parameters.
 */
function buildProductPrompt(params: GenerateProductInput): string {
  const parts: string[] = []
  const { background, lighting } = resolveStylePreset(params)

  // Platform requirements (may override background)
  const platformReqs = resolvePlatformRequirements(params.platform)
  const finalBackground: ProductBackground = platformReqs.background || background

  // Base product description
  parts.push(
    `Professional e-commerce product photograph of "${sanitizePrompt(params.productDescription)}"`
  )

  // Background style
  switch (finalBackground) {
    case 'white':
      parts.push('Clean, pure white seamless studio background')
      parts.push('No shadows or gradients, infinity cove style')
      break
    case 'gradient':
      parts.push('Subtle gradient background, professional studio style')
      parts.push('Soft transition from light to slightly darker shade')
      break
    case 'lifestyle':
      {
        const sanitizedContext = params.context ? sanitizePrompt(params.context) : 'natural setting'
        parts.push(`Product shown in realistic usage context: ${sanitizedContext}`)
        parts.push('Lifestyle photography style with environmental elements')
        parts.push('Product remains the clear focal point')
      }
      break
    case 'contextual':
      parts.push('Product in relevant contextual setting')
      parts.push('Complementary props and environment that enhance product appeal')
      break
  }

  // Lighting style
  switch (lighting) {
    case 'soft':
      parts.push('Soft, diffused lighting with minimal shadows')
      parts.push('Even illumination across the product')
      break
    case 'dramatic':
      parts.push('Dramatic lighting with strong contrast')
      parts.push('Strategic shadows to emphasize form and texture')
      break
    case 'natural':
      parts.push('Natural daylight appearance')
      parts.push('Soft window light style with gentle shadows')
      break
    case 'studio':
      parts.push('Professional studio three-point lighting')
      parts.push('Key light, fill light, and rim light setup')
      break
  }

  // Category-specific enhancements
  const categoryEnhancements = getCategoryPromptEnhancements(params.productCategory)
  parts.push(...categoryEnhancements)

  // Platform-specific additions
  parts.push(...platformReqs.promptAdditions)

  // E-commerce specific requirements
  parts.push('High-quality product photography suitable for online stores')
  parts.push('Sharp focus on the product with professional composition')
  parts.push('Color accuracy and detail preservation')

  return parts.join('. ')
}

/**
 * Generates a sanitized filename for the product image
 */
function generateFilename(
  description: string,
  outputFormat: string,
  customFilename?: string
): string {
  const sanitizedDescription = description
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 30)

  const baseName = customFilename
    ? path.basename(customFilename).replace(/\.[^.]+$/, '')
    : `product-${sanitizedDescription}-${Date.now()}`

  return `${baseName}.${outputFormat}`
}

/**
 * Dependencies for the generate product handler
 * Note: imageProcessor included for consistency with other tools (future use for resize/format ops)
 */
export interface GenerateProductDeps {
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
export function createDefaultDeps(): GenerateProductDeps {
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
  deps: GenerateProductDeps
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
 * Handles the generate_product tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateProduct(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateProductDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  // Check for deprecated parameters
  checkDeprecations('generate_product', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('generate_product', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = generateProductSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Build product-specific prompt
  const productPrompt = buildProductPrompt(params)

  // Sanitize final prompt for security (defense in depth)
  const sanitizedPrompt = sanitizePrompt(productPrompt)

  logger.info('generate-product-handler', 'Building product prompt', {
    productDescription: params.productDescription,
    style: params.style,
    background: params.background,
    lighting: params.lighting,
    platform: params.platform,
    productCategory: params.productCategory,
    aspectRatio: params.aspectRatio,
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

  // Determine aspect ratio (platform may override)
  const platformReqs = resolvePlatformRequirements(params.platform)
  const finalAspectRatio = platformReqs.aspectRatio || params.aspectRatio

  // Generate product image
  // Note: Timeout variance was considered (45s for lifestyle/contextual, 30s for simple)
  // but API client handles timeouts internally with appropriate defaults
  const generationResult = await geminiClient.generateImage({
    prompt: sanitizedPrompt,
    aspectRatio: finalAspectRatio,
  })

  if (!generationResult.success) {
    return Err(generationResult.error)
  }

  const imageData = generationResult.data.imageData

  // Ensure we have image data
  if (!imageData || imageData.length === 0) {
    return Err(
      new InputValidationError(
        'Product generation failed: no image data received from API.',
        'Try again with a different product description.'
      )
    )
  }

  // Generate filename
  const fileName = generateFilename(
    params.productDescription,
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

  logger.info('generate-product-handler', 'Product image generated successfully', {
    productDescription: params.productDescription,
    style: params.style,
    platform: params.platform,
    outputPath: saveResult.data.filePath,
  })

  // Build response using buildSuccess method
  const response = await responseBuilder.buildSuccess(imageData, saveResult.data.filePath)

  return Ok(response as CallToolResult)
}
