/**
 * Generate Image Tool Handler
 *
 * Handles the generate_image tool execution following ADR-002 tool organization.
 * Implements prompt enhancement, image generation, and response building.
 *
 * @module tools/generate-image/handler
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type {
  ImageProcessingOptions,
  ImageProcessor,
  ResizeOptions,
} from 'src/core/image-processor'
import { createImageProcessor } from 'src/core/image-processor'
import type { FeatureFlags, PromptEnhancer } from 'src/core/prompt-enhancer'
import { createPromptEnhancer } from 'src/core/prompt-enhancer'
import type { ImageProvider } from 'src/core/providers'
import { createGeminiClient } from 'src/core/providers'
import type { GeminiTextClient } from 'src/core/providers/gemini'
import { createGeminiTextClient } from 'src/core/providers/gemini'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
import { validateGenerateImageParams } from 'src/core/validation'
import { ErrorHandler } from 'src/server/errorHandler'
import { getConfig } from 'src/shared/config'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import { type BaseError, Err, InputValidationError, Ok } from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager, sanitizePrompt } from 'src/shared/security'
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import type { GenerateImageInput } from './schema'
import { ASPECT_RATIOS } from './schema'

/**
 * Dependencies for the generate image handler
 */
export interface GenerateImageDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  imageProcessor: ImageProcessor
  promptEnhancer?: PromptEnhancer
  geminiClient?: ImageProvider
  geminiTextClient?: GeminiTextClient
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): GenerateImageDeps {
  return {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
    imageProcessor: createImageProcessor(),
  }
}

/**
 * Style-specific prompt modifiers for enhancement
 */
const STYLE_MODIFIERS: Record<string, string> = {
  photorealistic: 'photorealistic, highly detailed photography, natural lighting',
  illustration: 'digital illustration, artistic style, clean lines',
  '3d-render': '3D rendered, octane render, volumetric lighting, high detail',
  anime: 'anime style, vibrant colors, expressive characters',
  watercolor: 'watercolor painting, soft edges, flowing colors',
  'oil-painting': 'oil painting, rich textures, classical technique',
  sketch: 'pencil sketch, hand-drawn, artistic lines',
  'pixel-art': 'pixel art, retro game style, 8-bit aesthetic',
}

/**
 * Parameter alias normalization map
 */
const PARAMETER_ALIASES: Record<string, string> = {
  format: 'outputFormat',
  output_format: 'outputFormat',
  aspect_ratio: 'aspectRatio',
  image_size: 'imageSize',
  file_name: 'fileName',
  input_image_path: 'inputImagePath',
  input_image: 'inputImage',
  input_image_mime_type: 'inputImageMimeType',
  blend_images: 'blendImages',
  maintain_character_consistency: 'maintainCharacterConsistency',
  use_world_knowledge: 'useWorldKnowledge',
  use_google_search: 'useGoogleSearch',
  compression_preset: 'compressionPreset',
  strip_metadata: 'stripMetadata',
  skip_prompt_enhancement: 'skipPromptEnhancement',
  show_enhanced_prompt: 'showEnhancedPrompt',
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
 * Initializes lazy-loaded clients
 */
async function initializeClients(
  deps: GenerateImageDeps
): Promise<Result<{ promptEnhancer: PromptEnhancer; geminiClient: ImageProvider }, BaseError>> {
  const configResult = getConfig()
  if (!configResult.success) {
    return Err(configResult.error)
  }

  // Initialize text client for prompt enhancement if not provided
  let textClient = deps.geminiTextClient
  if (!textClient) {
    const textClientResult = createGeminiTextClient(configResult.data)
    if (!textClientResult.success) {
      return Err(textClientResult.error)
    }
    textClient = textClientResult.data
  }

  // Initialize prompt enhancer if not provided
  const promptEnhancer = deps.promptEnhancer ?? createPromptEnhancer(textClient)

  // Initialize image client if not provided
  let geminiClient = deps.geminiClient
  if (!geminiClient) {
    const clientResult = createGeminiClient(configResult.data)
    if (!clientResult.success) {
      return Err(clientResult.error)
    }
    geminiClient = clientResult.data
  }

  return Ok({ promptEnhancer, geminiClient })
}

/**
 * Validates aspect ratio and returns helpful error if invalid
 */
function validateAspectRatio(
  aspectRatio: string | undefined,
  logger: Logger
): Result<string, BaseError> {
  if (!aspectRatio) {
    return Ok('1:1')
  }

  const validRatios = ASPECT_RATIOS as readonly string[]
  if (!validRatios.includes(aspectRatio)) {
    logger.warn('generate-image-handler', 'Invalid aspect ratio', { aspectRatio, validRatios })
    return Err(
      new InputValidationError(
        `Invalid aspect ratio: "${aspectRatio}". Valid options are: ${validRatios.join(', ')}.`,
        `Use one of the supported aspect ratios: ${validRatios.join(', ')}`
      )
    )
  }

  return Ok(aspectRatio)
}

/**
 * Handles the generate_image tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateImage(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateImageDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager, imageProcessor } = fullDeps

  const result = await ErrorHandler.wrapWithResultType(async () => {
    // Check for deprecated parameters
    checkDeprecations('generate_image', rawParams)

    // Map deprecated parameters to new names
    const mappedParams = mapDeprecatedParams('generate_image', { ...rawParams })

    // Normalize parameter aliases
    const params = normalizeParams(mappedParams)

    // Validate input
    const validationResult = validateGenerateImageParams(
      params as unknown as Parameters<typeof validateGenerateImageParams>[0]
    )
    if (!validationResult.success) {
      throw validationResult.error
    }

    const validatedParams = validationResult.data as GenerateImageInput & {
      skipPromptEnhancement?: boolean
      showEnhancedPrompt?: boolean
      style?: string
      targetWidth?: number
      targetHeight?: number
      resizeFit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside'
      resizeBackground?: string
    }

    // Sanitize prompt for security
    const sanitizedPrompt = sanitizePrompt(validatedParams.prompt)

    // Validate aspect ratio
    const aspectRatioResult = validateAspectRatio(validatedParams.aspectRatio, logger)
    if (!aspectRatioResult.success) {
      throw aspectRatioResult.error
    }

    // Get configuration
    const configResult = getConfig()
    if (!configResult.success) {
      throw configResult.error
    }

    // Initialize clients
    const clientsResult = await initializeClients(fullDeps)
    if (!clientsResult.success) {
      throw clientsResult.error
    }
    const { promptEnhancer, geminiClient } = clientsResult.data

    // Handle input image if provided
    let inputImageData: string | undefined
    if (validatedParams.inputImagePath) {
      const imageBuffer = await fs.readFile(validatedParams.inputImagePath)
      inputImageData = imageBuffer.toString('base64')
    } else if (validatedParams.inputImage) {
      inputImageData = validatedParams.inputImage
    }

    // Build feature flags for prompt enhancer
    const features: FeatureFlags = {}
    if (validatedParams.maintainCharacterConsistency !== undefined) {
      features.maintainCharacterConsistency = validatedParams.maintainCharacterConsistency
    }
    if (validatedParams.blendImages !== undefined) {
      features.blendImages = validatedParams.blendImages
    }
    if (validatedParams.useWorldKnowledge !== undefined) {
      features.useWorldKnowledge = validatedParams.useWorldKnowledge
    }
    if (validatedParams.useGoogleSearch !== undefined) {
      features.useGoogleSearch = validatedParams.useGoogleSearch
    }

    // Apply style modifier if specified
    let promptWithStyle = sanitizedPrompt
    if (validatedParams.style && STYLE_MODIFIERS[validatedParams.style]) {
      promptWithStyle = `${sanitizedPrompt}, ${STYLE_MODIFIERS[validatedParams.style]}`
    }

    // Generate enhanced prompt (unless skipped)
    let structuredPrompt = promptWithStyle
    const skipEnhancement =
      validatedParams.skipPromptEnhancement || configResult.data.skipPromptEnhancement

    if (!skipEnhancement) {
      const promptResult = await promptEnhancer.enhance(promptWithStyle, {
        features,
        ...(inputImageData !== undefined && { inputImageData }),
        ...(validatedParams.purpose !== undefined && { purpose: validatedParams.purpose }),
      })

      if (promptResult.success) {
        structuredPrompt = promptResult.data.enhancedPrompt

        logger.info('generate-image-handler', 'Prompt enhanced', {
          originalLength: promptWithStyle.length,
          enhancedLength: structuredPrompt.length,
          selectedPractices: promptResult.data.selectedPractices,
          ...(promptResult.data.detectedPlatform && {
            detectedPlatform: promptResult.data.detectedPlatform,
            suggestedAspectRatio: promptResult.data.suggestedAspectRatio,
          }),
        })
      } else {
        // Fallback to original prompt with warning
        logger.warn('generate-image-handler', 'Using original prompt', {
          error: promptResult.error.message,
        })
      }
    } else {
      logger.info('generate-image-handler', 'Prompt enhancement skipped')
    }

    // Generate image using Gemini
    const generationResult = await geminiClient.generateImage({
      prompt: structuredPrompt,
      ...(inputImageData && { inputImage: inputImageData }),
      ...(validatedParams.aspectRatio && { aspectRatio: validatedParams.aspectRatio }),
      ...(validatedParams.imageSize && { imageSize: validatedParams.imageSize }),
      ...(validatedParams.useGoogleSearch !== undefined && {
        useGoogleSearch: validatedParams.useGoogleSearch,
      }),
    })

    if (!generationResult.success) {
      throw generationResult.error
    }

    // Process image format conversion if needed
    const outputFormat = validatedParams.outputFormat || 'png'
    const compressionPreset = validatedParams.compressionPreset || 'balanced'
    const stripMetadata = validatedParams.stripMetadata !== false

    let finalImageBuffer = generationResult.data.imageData
    let finalExtension = '.png'
    const startTime = Date.now()

    const needsProcessing =
      outputFormat !== 'png' ||
      compressionPreset !== 'balanced' ||
      validatedParams.quality !== undefined ||
      validatedParams.stripMetadata !== undefined

    if (needsProcessing) {
      const processingOptions: ImageProcessingOptions = {
        outputFormat,
        compressionPreset,
        stripMetadata,
        ...(validatedParams.quality !== undefined && { quality: validatedParams.quality }),
      }

      const processResult = await imageProcessor.processImage(
        generationResult.data.imageData,
        processingOptions
      )

      if (!processResult.success) {
        throw processResult.error
      }

      finalImageBuffer = processResult.data.buffer
      finalExtension = processResult.data.extension

      logger.info('generate-image-handler', 'Image processed', {
        processingTimeMs: Date.now() - startTime,
        originalSize: processResult.data.originalSize,
        processedSize: processResult.data.processedSize,
        compressionRatio: `${processResult.data.compressionRatio}%`,
        format: outputFormat,
      })
    }

    // Auto-resize if target dimensions specified
    if (validatedParams.targetWidth !== undefined || validatedParams.targetHeight !== undefined) {
      const resizeStartTime = Date.now()

      // Build resize options (exactOptionalPropertyTypes compliant)
      const resizeOptions: ResizeOptions = {
        stripMetadata: validatedParams.stripMetadata !== false,
      }

      if (validatedParams.targetWidth !== undefined) {
        resizeOptions.width = validatedParams.targetWidth
      }
      if (validatedParams.targetHeight !== undefined) {
        resizeOptions.height = validatedParams.targetHeight
      }
      if (validatedParams.resizeFit !== undefined) {
        resizeOptions.fit = validatedParams.resizeFit
      } else {
        resizeOptions.fit = 'contain' // Default
      }
      if (validatedParams.resizeBackground !== undefined) {
        resizeOptions.background = validatedParams.resizeBackground
      }
      if (outputFormat !== 'png') {
        resizeOptions.outputFormat = outputFormat
      }
      if (validatedParams.compressionPreset !== undefined) {
        resizeOptions.compressionPreset = validatedParams.compressionPreset
      }
      if (validatedParams.quality !== undefined) {
        resizeOptions.quality = validatedParams.quality
      }

      logger.info('generate-image-handler', 'Auto-resize triggered', {
        targetWidth: validatedParams.targetWidth,
        targetHeight: validatedParams.targetHeight,
        fit: resizeOptions.fit,
      })

      const resizeResult = await imageProcessor.resize(finalImageBuffer, resizeOptions)

      if (!resizeResult.success) {
        throw new InputValidationError(
          `Auto-resize failed: ${resizeResult.error.message}`,
          resizeResult.error.suggestion
        )
      }

      finalImageBuffer = resizeResult.data.buffer

      logger.info('generate-image-handler', 'Auto-resize completed', {
        resizeTimeMs: Date.now() - resizeStartTime,
        outputSize: resizeResult.data.size,
        finalWidth: resizeResult.data.width,
        finalHeight: resizeResult.data.height,
      })
    }

    // Generate filename
    const sanitizedFileName = validatedParams.fileName
      ? path.basename(validatedParams.fileName).replace(/\.[^.]+$/, '')
      : `image-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
    const fileName = `${sanitizedFileName}${finalExtension}`

    const outputPath = path.join(configResult.data.imageOutputDir, fileName)

    // Validate output path
    const sanitizedPath = securityManager.sanitizeFilePath(outputPath)
    if (!sanitizedPath.success) {
      throw sanitizedPath.error
    }

    // Save image
    const saveResult = await fileManager.saveImage(finalImageBuffer, {
      outputPath: sanitizedPath.data,
    })
    if (!saveResult.success) {
      throw saveResult.error
    }

    // Build response
    const response = responseBuilder.buildSuccessResponse(
      generationResult.data,
      saveResult.data.filePath
    )

    // Add enhanced prompt to response if requested
    if (validatedParams.showEnhancedPrompt && structuredPrompt !== promptWithStyle) {
      const existingContent = response.content[0]
      if (existingContent && existingContent.type === 'text') {
        try {
          const parsed = JSON.parse(existingContent.text)
          parsed.enhancedPrompt = structuredPrompt
          existingContent.text = JSON.stringify(parsed)
        } catch (parseError) {
          logger.warn('generate-image-handler', 'Failed to add enhanced prompt to response', {
            error: parseError instanceof Error ? parseError.message : 'Unknown parse error',
          })
        }
      }
    }

    return response
  }, 'generate-image-handler')

  if (result.ok) {
    return Ok(result.value as CallToolResult)
  }

  return Err(result.error as BaseError)
}
