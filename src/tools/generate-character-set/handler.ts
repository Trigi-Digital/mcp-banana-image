/**
 * Generate Character Set Tool Handler
 *
 * Handles the generate_character_set tool execution following ADR-002 tool organization.
 * Uses Gemini API for AI-powered character generation with consistency.
 *
 * @module tools/generate-character-set/handler
 */

import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ImageProvider } from 'src/core/providers/gemini/gemini-client'
import { createGeminiClient } from 'src/core/providers/gemini/gemini-client'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
import { type Config, getConfig } from 'src/shared/config'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import {
  type BaseError,
  Err,
  GeminiAPIError,
  InputValidationError,
  Ok,
} from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager } from 'src/shared/security'
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'
import {
  allocateTimeoutBudget,
  buildCharacterPrompt,
  buildExpressionPrompt,
  buildPosePrompt,
  combineResults,
  createSpriteSheet,
  detectInconsistency,
  generateConfirmationToken,
  generateFilenames,
  normalizeParams,
  validateReferenceImage,
  withSharp,
} from './helpers'
import { PERFORMANCE_GUARDS, generateCharacterSetSchema } from './schema'
import type {
  CharacterExpression,
  CharacterPose,
  CharacterStyle,
  GeneratedImage,
  OutputFormat,
} from './types'

/**
 * Dependencies for the character set handler
 */
export interface GenerateCharacterSetDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  imageClient?: ImageProvider
  config?: Config
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): GenerateCharacterSetDeps {
  const configResult = getConfig()

  const baseDeps: GenerateCharacterSetDeps = {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
  }

  if (configResult.success) {
    baseDeps.config = configResult.data
    const clientResult = createGeminiClient(configResult.data)
    if (clientResult.success) {
      baseDeps.imageClient = clientResult.data
    }
  }

  return baseDeps
}

/**
 * Timeout error for character generation operations
 */
class CharacterSetTimeoutError extends GeminiAPIError {
  constructor(timeoutMs: number) {
    super(
      `Character generation timed out after ${(timeoutMs / 1000).toFixed(0)} seconds.`,
      'Try with fewer poses/expressions or simpler character description.'
    )
    this.name = 'CharacterSetTimeoutError'
  }
}

/**
 * Delay helper for rate limiting between API calls
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * Generates a single image with timeout protection
 */
async function generateSingleImage(
  prompt: string,
  referenceImage: string | null,
  imageClient: ImageProvider,
  timeoutMs: number,
  correlationId: string
): Promise<Result<Buffer, GeminiAPIError>> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new CharacterSetTimeoutError(timeoutMs))
    }, timeoutMs)
  })

  try {
    const generateOptions: { prompt: string; inputImage?: string } = { prompt }
    if (referenceImage !== null) {
      generateOptions.inputImage = referenceImage
    }
    const result = await Promise.race([
      imageClient.generateImage(generateOptions, correlationId),
      timeoutPromise,
    ])

    if (!result.success) {
      return Err(result.error as GeminiAPIError)
    }

    return Ok(result.data.imageData)
  } catch (error) {
    if (error instanceof CharacterSetTimeoutError) {
      return Err(error)
    }
    return Err(
      new GeminiAPIError(
        `Character generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'Try again with simpler parameters.'
      )
    )
  }
}

/**
 * Handles the generate_character_set tool execution
 */
export async function handleGenerateCharacterSet(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateCharacterSetDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const startTime = Date.now()
  const correlationId = crypto.randomUUID()
  const defaultDeps = createDefaultDeps()

  const fullDeps: GenerateCharacterSetDeps = {
    logger: deps?.logger ?? defaultDeps.logger,
    fileManager: deps?.fileManager ?? defaultDeps.fileManager,
    responseBuilder: deps?.responseBuilder ?? defaultDeps.responseBuilder,
    securityManager: deps?.securityManager ?? defaultDeps.securityManager,
  }

  const imageClient = deps?.imageClient ?? defaultDeps.imageClient
  const config = deps?.config ?? defaultDeps.config
  if (imageClient) {
    fullDeps.imageClient = imageClient
  }
  if (config) {
    fullDeps.config = config
  }

  const { logger, fileManager, responseBuilder, securityManager } = fullDeps

  logger.info('character-set-handler', `[${correlationId}] Starting generate_character_set`)

  // Check for deprecated parameters
  checkDeprecations('generate_character_set', rawParams)
  const mappedParams = mapDeprecatedParams('generate_character_set', { ...rawParams })
  const normalizedParams = normalizeParams(mappedParams)

  // Validate input using Zod schema
  const validationResult = generateCharacterSetSchema.safeParse(normalizedParams)
  if (!validationResult.success) {
    const firstIssue = validationResult.error.issues[0]
    const errorMessage = firstIssue?.message ?? 'Unknown validation error'
    return Err(new InputValidationError(errorMessage, 'Check the input parameters and try again.'))
  }

  const params = validationResult.data

  // Set default poses if expressions provided but no poses
  const poses: CharacterPose[] =
    params.poses && params.poses.length > 0
      ? (params.poses as CharacterPose[])
      : params.expressions && params.expressions.length > 0
        ? ['front']
        : ['front']

  const expressions: CharacterExpression[] = (params.expressions as CharacterExpression[]) ?? []
  const style = params.style as CharacterStyle
  const outputFormat = params.outputFormat as OutputFormat

  // Calculate total items to generate
  const itemsToGenerate: Array<{
    name: string
    type: 'pose' | 'expression'
    pose: CharacterPose
    expression?: CharacterExpression
  }> = []

  if (expressions.length > 0 && poses.length > 0) {
    // Matrix mode: poses × expressions
    for (const pose of poses) {
      for (const expression of expressions) {
        itemsToGenerate.push({
          name: `${pose}-${expression}`,
          type: 'expression',
          pose,
          expression,
        })
      }
    }
  } else if (expressions.length > 0) {
    // Expression only mode
    for (const expression of expressions) {
      itemsToGenerate.push({
        name: expression,
        type: 'expression',
        pose: 'front',
        expression,
      })
    }
  } else {
    // Pose only mode
    for (const pose of poses) {
      itemsToGenerate.push({
        name: pose,
        type: 'pose',
        pose,
      })
    }
  }

  logger.info(
    'character-set-handler',
    `[${correlationId}] Will generate ${itemsToGenerate.length} images`,
    {
      poses,
      expressions,
      style,
      outputFormat,
    }
  )

  // Validate reference image if provided
  let referenceImageBase64: string | null = null
  let referenceWarnings: string[] = []

  if (params.referenceImage) {
    const refResult = await validateReferenceImage(params.referenceImage, securityManager)
    if (!refResult.success) {
      return Err(refResult.error)
    }
    referenceImageBase64 = refResult.data.buffer.toString('base64')

    // Check for inconsistency issues
    const inconsistencyResult = await detectInconsistency(refResult.data.realPath)
    if (inconsistencyResult.hasIssues) {
      referenceWarnings = inconsistencyResult.warnings
    }
  }

  // Check for image client availability
  let activeImageClient = imageClient
  if (!activeImageClient) {
    if (!config) {
      return Err(
        new GeminiAPIError(
          'Character set generation failed: configuration not available.',
          'Set GEMINI_API_KEY environment variable.'
        )
      )
    }
    const clientResult = createGeminiClient(config)
    if (!clientResult.success) {
      return Err(clientResult.error)
    }
    activeImageClient = clientResult.data
  }

  // Preview mode handling
  if (params.previewMode) {
    const previewPose = poses[0] ?? 'front'
    const previewPrompt = buildCharacterPrompt(params.characterDescription, style, previewPose)

    const previewResult = await generateSingleImage(
      previewPrompt,
      referenceImageBase64,
      activeImageClient,
      60000, // 60s for preview
      correlationId
    )

    if (!previewResult.success) {
      return Err(previewResult.error)
    }

    // Resize to preview size
    const resizeResult = await withSharp(previewResult.data, async (image) => {
      return image
        .resize(PERFORMANCE_GUARDS.previewSize, PERFORMANCE_GUARDS.previewSize, {
          fit: 'contain',
        })
        .toBuffer()
    })

    if (!resizeResult.success) {
      return Err(
        new GeminiAPIError(`Failed to create preview: ${resizeResult.error.message}`, 'Try again.')
      )
    }

    const previewFilename = `preview-${Date.now()}.png`
    const outputDir = config?.imageOutputDir ?? process.cwd()
    const previewPath = path.join(outputDir, previewFilename)

    const saveResult = await fileManager.saveImage(resizeResult.data, {
      outputPath: previewPath,
      overwrite: true,
    })

    if (!saveResult.success) {
      return Err(
        new GeminiAPIError(
          `Failed to save preview: ${saveResult.error.message}`,
          'Check disk space and permissions.'
        )
      )
    }

    const confirmationToken = generateConfirmationToken()
    const estimatedTime = `${(itemsToGenerate.length * 15).toFixed(0)}-${(itemsToGenerate.length * 30).toFixed(0)} seconds`

    logger.info('character-set-handler', `[${correlationId}] Preview generated`, {
      confirmationToken,
      estimatedFullGenerationTime: estimatedTime,
      totalImages: itemsToGenerate.length,
    })

    const response = await responseBuilder.buildSuccess(
      resizeResult.data,
      saveResult.data.filePath,
      {
        processingTimeMs: Date.now() - startTime,
      }
    )

    return Ok(response as CallToolResult)
  }

  // Allocate timeout budget
  const timeoutBudgets = allocateTimeoutBudget(
    itemsToGenerate.length,
    PERFORMANCE_GUARDS.totalTimeout
  )

  // Generate images sequentially
  const results: GeneratedImage[] = []
  let currentReference = referenceImageBase64
  const outputDir = config?.imageOutputDir ?? process.cwd()

  // Generate filenames
  const filenames = generateFilenames(
    params.outputFilenamePrefix,
    itemsToGenerate.map((item, idx) => ({ ...item, index: idx })),
    outputFormat
  )

  for (let i = 0; i < itemsToGenerate.length; i++) {
    const item = itemsToGenerate[i]
    const timeout = timeoutBudgets[i] ?? 60000
    const filename = filenames[i] ?? `character-${i}.${outputFormat}`

    if (!item) continue

    logger.info(
      'character-set-handler',
      `[${correlationId}] Generating ${i + 1}/${itemsToGenerate.length}: ${item.name}`
    )

    // Build appropriate prompt
    let prompt: string
    if (item.type === 'expression' && item.expression) {
      prompt = buildExpressionPrompt(params.characterDescription, style, item.expression, item.pose)
    } else {
      prompt = buildPosePrompt(params.characterDescription, style, item.pose)
    }

    // For first image without reference, use character prompt
    if (i === 0 && !currentReference) {
      prompt = buildCharacterPrompt(params.characterDescription, style, item.pose)
    }

    const genResult = await generateSingleImage(
      prompt,
      currentReference,
      activeImageClient,
      timeout,
      correlationId
    )

    if (!genResult.success) {
      // First image failure - early return (AC-21)
      if (i === 0 && !currentReference) {
        return Err(
          new GeminiAPIError(
            `Character set generation failed: could not generate initial character. ${genResult.error.message}`,
            'Try a simpler character description or different style.'
          )
        )
      }

      // Partial failure - continue with others
      results.push({
        name: item.name,
        type: item.type,
        buffer: Buffer.alloc(0),
        outputPath: '',
        success: false,
        error: genResult.error.message,
      })

      // Delay before next attempt
      await delay(PERFORMANCE_GUARDS.apiCallDelay)
      continue
    }

    // Use first successful image as reference for subsequent
    if (i === 0 && !currentReference) {
      currentReference = genResult.data.toString('base64')
    }

    // Save the image
    const outputPath = path.join(outputDir, filename)
    const saveResult = await fileManager.saveImage(genResult.data, {
      outputPath,
      overwrite: true,
    })

    if (!saveResult.success) {
      results.push({
        name: item.name,
        type: item.type,
        buffer: genResult.data,
        outputPath: '',
        success: false,
        error: `Failed to save: ${saveResult.error.message}`,
      })
    } else {
      results.push({
        name: item.name,
        type: item.type,
        buffer: genResult.data,
        outputPath: saveResult.data.filePath,
        success: true,
      })
    }

    // Delay between API calls (rate limiting)
    if (i < itemsToGenerate.length - 1) {
      await delay(PERFORMANCE_GUARDS.apiCallDelay)
    }
  }

  // Combine results
  const { successful, failed, warnings } = combineResults(results)

  // Add reference warnings
  if (referenceWarnings.length > 0) {
    warnings.push(...referenceWarnings)
  }

  // Handle sprite sheet output mode
  if (params.outputMode === 'sprite-sheet' && successful.length > 0) {
    const spriteResult = await createSpriteSheet(successful.map((r) => r.buffer))
    if (spriteResult.success) {
      const spriteFilename = `${params.outputFilenamePrefix ?? 'character'}-sprite-sheet-${Date.now()}.png`
      const spritePath = path.join(outputDir, spriteFilename)

      const saveResult = await fileManager.saveImage(spriteResult.data, {
        outputPath: spritePath,
        overwrite: true,
      })

      if (saveResult.success) {
        const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`

        logger.info('character-set-handler', `[${correlationId}] Sprite sheet created`, {
          outputPath: saveResult.data.filePath,
          imagesIncluded: successful.length,
          processingTime,
          failedCount: failed.length,
          warnings: warnings.length > 0 ? warnings : undefined,
        })

        const response = await responseBuilder.buildSuccess(
          spriteResult.data,
          saveResult.data.filePath,
          {
            processingTimeMs: Date.now() - startTime,
          }
        )

        return Ok(response as CallToolResult)
      }
    }
  }

  // Build final response
  const processingTime = `${((Date.now() - startTime) / 1000).toFixed(1)}s`

  logger.info('character-set-handler', `[${correlationId}] Character set generation completed`, {
    characterDescription: params.characterDescription,
    style,
    totalGenerated: successful.length,
    totalFailed: failed.length,
    processingTime,
    outputPaths: successful.map((s) => s.outputPath),
    poses,
    expressions: expressions.length > 0 ? expressions : undefined,
    failedItems:
      failed.length > 0
        ? Object.fromEntries(failed.map((f) => [f.name, f.error ?? 'Unknown error']))
        : undefined,
    warnings: warnings.length > 0 ? warnings : undefined,
    partial: failed.length > 0,
  })

  // Return first successful image with metadata
  if (successful.length === 0) {
    return Err(
      new GeminiAPIError(
        'Character set generation failed: no images were successfully generated.',
        'Try with simpler parameters or check the API configuration.'
      )
    )
  }

  const firstSuccess = successful[0]
  if (!firstSuccess) {
    return Err(
      new GeminiAPIError(
        'Character set generation failed: unexpected error processing results.',
        'Try again.'
      )
    )
  }

  const response = await responseBuilder.buildSuccess(
    firstSuccess.buffer,
    firstSuccess.outputPath,
    {
      processingTimeMs: Date.now() - startTime,
    }
  )

  return Ok(response as CallToolResult)
}
