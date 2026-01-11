/**
 * Generate UGC Tool Handler
 *
 * Handles the generate_ugc tool execution following ADR-002 tool organization.
 * Implements authentic user-generated content style image generation with
 * scenario-specific, setting-specific, and mood-specific prompt building.
 *
 * @module tools/generate-ugc/handler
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
import { PLATFORM_SETTINGS } from 'src/tools/generate-social-media/schema'
import type { SocialMediaPlatform } from 'src/tools/generate-social-media/types'
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import {
  buildProductPrompt,
  getMoodPromptEnhancements,
  getScenarioPromptEnhancements,
  getSettingPromptEnhancements,
} from './helpers'
import { type GenerateUgcInput, UGC_AUTHENTICITY_PROMPTS, generateUgcSchema } from './schema'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
const PARAMETER_ALIASES: Record<string, string> = {
  product_in_scene: 'productInScene',
  demographic_hints: 'demographicHints',
  output_format: 'outputFormat',
  output_filename: 'outputFilename',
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
 * Gets aspect ratio for platform (if specified)
 */
function getPlatformAspectRatio(platform?: SocialMediaPlatform): string {
  if (!platform) {
    // Default UGC aspect ratios - square for general UGC
    return '1:1'
  }
  const settings = PLATFORM_SETTINGS[platform]
  return settings?.aspectRatio ?? '1:1'
}

/**
 * Builds the complete UGC prompt
 */
function buildUgcPrompt(params: GenerateUgcInput): string {
  const parts: string[] = []

  // Base description
  parts.push(`User-generated content: "${params.description}"`)

  // UGC authenticity base prompts (always applied)
  parts.push(...UGC_AUTHENTICITY_PROMPTS)

  // Scenario-specific enhancements (default to lifestyle if not specified)
  const scenario = params.scenario ?? 'lifestyle'
  parts.push(...getScenarioPromptEnhancements(scenario))

  // Setting-specific enhancements
  if (params.setting) {
    parts.push(...getSettingPromptEnhancements(params.setting))
  }

  // Mood-specific enhancements (default to authentic if not specified)
  const mood = params.mood ?? 'authentic'
  parts.push(...getMoodPromptEnhancements(mood))

  // Product integration
  if (params.productInScene) {
    parts.push(...buildProductPrompt(params.productInScene))
  }

  // Demographic hints
  if (params.demographicHints) {
    parts.push(`Representation: ${params.demographicHints}`)
    parts.push('Diverse and inclusive, natural representation')
  }

  // Final UGC emphasis
  parts.push('High quality but authentic user-generated content aesthetic')
  parts.push('NOT professionally shot, NOT stock photo style')

  return parts.join('. ')
}

/**
 * Generates a sanitized filename
 */
function generateFilename(
  description: string,
  scenario: string,
  outputFormat: string,
  customFilename?: string
): string {
  const sanitizedDesc = description
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 20)

  const baseName = customFilename
    ? path.basename(customFilename).replace(/\.[^.]+$/, '')
    : `ugc-${sanitizedDesc}-${scenario}-${Date.now()}`

  return `${baseName}.${outputFormat}`
}

/**
 * Dependencies for the generate UGC handler
 */
export interface GenerateUgcDeps {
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
export function createDefaultDeps(): GenerateUgcDeps {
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
  deps: GenerateUgcDeps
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
 * Handles the generate_ugc tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateUgc(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateUgcDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  // Check for deprecated parameters
  checkDeprecations('generate_ugc', rawParams)

  // Map deprecated parameters to new names
  const mappedParams = mapDeprecatedParams('generate_ugc', { ...rawParams })

  // Normalize parameter aliases (snake_case to camelCase)
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = generateUgcSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Get aspect ratio based on platform (if specified)
  const aspectRatio = getPlatformAspectRatio(params.platform as SocialMediaPlatform | undefined)

  // Build UGC-specific prompt
  const ugcPrompt = buildUgcPrompt(params)

  // Sanitize final prompt for security (defense in depth)
  const sanitizedPrompt = sanitizePrompt(ugcPrompt)

  const scenario = params.scenario ?? 'lifestyle'
  const mood = params.mood ?? 'authentic'

  logger.info('generate-ugc-handler', 'Building UGC prompt', {
    description: params.description,
    scenario,
    setting: params.setting,
    mood,
    productInScene: params.productInScene ? 'provided' : 'none',
    demographicHints: params.demographicHints ? 'provided' : 'none',
    platform: params.platform,
    aspectRatio,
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

  // Generate UGC image
  const generationResult = await geminiClient.generateImage({
    prompt: sanitizedPrompt,
    aspectRatio,
  })

  if (!generationResult.success) {
    return Err(generationResult.error)
  }

  const imageData = generationResult.data.imageData

  // Ensure we have image data
  if (!imageData || imageData.length === 0) {
    return Err(
      new InputValidationError(
        'UGC generation failed: no image data received from API.',
        'Simplify your description or try a different scenario. Check API status if issue persists.'
      )
    )
  }

  // Generate filename
  const fileName = generateFilename(
    params.description,
    scenario,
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

  logger.info('generate-ugc-handler', 'UGC image generated successfully', {
    description: params.description,
    scenario,
    setting: params.setting,
    mood,
    outputPath: saveResult.data.filePath,
  })

  // Build response using buildSuccess method
  const response = await responseBuilder.buildSuccess(imageData, saveResult.data.filePath)

  return Ok(response as CallToolResult)
}
