/**
 * Resize Image Tool Handler
 *
 * Handles the resize_image tool execution following ADR-002 tool organization.
 * Implements image resizing without AI processing using Sharp-based ImageProcessor.
 *
 * @module tools/resize-image/handler
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ImageProcessor, ResizeOptions } from 'src/core/image-processor'
import { FORMAT_EXTENSIONS, createImageProcessor } from 'src/core/image-processor'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
import { ErrorHandler } from 'src/server/errorHandler'
import { getConfig } from 'src/shared/config'
import { type Logger, createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import {
  type BaseError,
  Err,
  FileOperationError,
  InputValidationError,
  Ok,
} from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager } from 'src/shared/security'
import type { ResizeImageInput } from './schema'
import { resizeImageSchema } from './schema'

export interface ResizeImageDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  imageProcessor: ImageProcessor
}

export function createDefaultDeps(): ResizeImageDeps {
  return {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
    imageProcessor: createImageProcessor(),
  }
}

const PARAMETER_ALIASES: Record<string, string> = {
  input_path: 'inputPath',
  output_format: 'outputFormat',
  compression_preset: 'compressionPreset',
  file_name: 'fileName',
  strip_metadata: 'stripMetadata',
  without_enlargement: 'withoutEnlargement',
  without_reduction: 'withoutReduction',
}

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

function validateResizeImageParams(
  params: Record<string, unknown>
): Result<ResizeImageInput, BaseError> {
  const parseResult = resizeImageSchema.safeParse(params)

  if (!parseResult.success) {
    const firstError = parseResult.error.issues[0]
    const errorMessage = firstError?.message ?? 'Invalid input parameters'
    return Err(
      new InputValidationError(
        `Image resize failed: ${errorMessage}`,
        'Check the input parameters and try again'
      )
    )
  }

  return Ok(parseResult.data)
}

export async function handleResizeImage(
  rawParams: Record<string, unknown>,
  deps?: Partial<ResizeImageDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager, imageProcessor } = fullDeps

  const result = await ErrorHandler.wrapWithResultType(async () => {
    const params = normalizeParams(rawParams)

    const validationResult = validateResizeImageParams(params)
    if (!validationResult.success) {
      throw validationResult.error
    }

    const validatedParams = validationResult.data
    const inputPath = validatedParams.inputPath

    if (inputPath.startsWith('http://') || inputPath.startsWith('https://')) {
      throw new InputValidationError(
        'Image resize failed: URLs not allowed for file paths. Use a local file path instead.',
        'Provide a local file path instead of a URL'
      )
    }

    const sanitizedInputPath = securityManager.sanitizeFilePath(inputPath)
    if (!sanitizedInputPath.success) {
      throw sanitizedInputPath.error
    }

    logger.info('resize-image-handler', 'Starting image resize', {
      inputPath: sanitizedInputPath.data,
      width: validatedParams.width,
      height: validatedParams.height,
      fit: validatedParams.fit,
    })

    let inputBuffer: Buffer
    try {
      inputBuffer = await fs.readFile(sanitizedInputPath.data)
    } catch (error) {
      const nodeError = error as NodeJS.ErrnoException
      if (nodeError.code === 'ENOENT') {
        throw new FileOperationError(
          `Image resize failed: input file not found at '${inputPath}'. Verify the file exists and path is correct.`
        )
      }
      if (nodeError.code === 'EACCES') {
        throw new FileOperationError(
          `Image resize failed: permission denied for '${inputPath}'. Check file read permissions.`
        )
      }
      throw new FileOperationError(
        `Image resize failed: could not read input file. ${(error as Error).message}`
      )
    }

    if (inputBuffer.length === 0) {
      throw new InputValidationError(
        'Image resize failed: input file is empty. Provide a valid image file.',
        'Ensure the image file contains data'
      )
    }

    logger.debug('resize-image-handler', 'Input file read successfully', {
      size: inputBuffer.length,
    })

    const resizeOptions: ResizeOptions = {
      stripMetadata: validatedParams.stripMetadata,
    }

    if (validatedParams.width !== undefined) {
      resizeOptions.width = validatedParams.width
    }
    if (validatedParams.height !== undefined) {
      resizeOptions.height = validatedParams.height
    }
    if (validatedParams.fit !== undefined) {
      resizeOptions.fit = validatedParams.fit
    }
    if (validatedParams.withoutEnlargement !== undefined) {
      resizeOptions.withoutEnlargement = validatedParams.withoutEnlargement
    }
    if (validatedParams.withoutReduction !== undefined) {
      resizeOptions.withoutReduction = validatedParams.withoutReduction
    }
    if (validatedParams.background !== undefined) {
      resizeOptions.background = validatedParams.background
    }
    if (validatedParams.outputFormat !== undefined) {
      resizeOptions.outputFormat = validatedParams.outputFormat
    }
    if (validatedParams.compressionPreset !== undefined) {
      resizeOptions.compressionPreset = validatedParams.compressionPreset
    }
    if (validatedParams.quality !== undefined) {
      resizeOptions.quality = validatedParams.quality
    }

    const startTime = Date.now()
    const resizeResult = await imageProcessor.resize(inputBuffer, resizeOptions)

    if (!resizeResult.success) {
      const processError = resizeResult.error
      throw new InputValidationError(
        `Image resize failed: ${processError.message}`,
        processError.suggestion
      )
    }

    const processingTimeMs = Date.now() - startTime
    const { buffer: outputBuffer, format, size, width, height } = resizeResult.data

    logger.info('resize-image-handler', 'Image resized successfully', {
      processingTimeMs,
      inputSize: inputBuffer.length,
      outputSize: size,
      format,
      width,
      height,
      compressionRatio: `${Math.round((1 - size / inputBuffer.length) * 100)}%`,
    })

    const configResult = getConfig()
    if (!configResult.success) {
      throw configResult.error
    }

    const inputBaseName = path.basename(
      sanitizedInputPath.data,
      path.extname(sanitizedInputPath.data)
    )
    const extension = FORMAT_EXTENSIONS[format] ?? `.${format}`
    const outputFileName = validatedParams.fileName
      ? `${path.basename(validatedParams.fileName).replace(/\.[^.]+$/, '')}${extension}`
      : `${inputBaseName}_resized${extension}`

    const outputPath = path.join(configResult.data.imageOutputDir, outputFileName)

    const sanitizedOutputPath = securityManager.sanitizeFilePath(outputPath)
    if (!sanitizedOutputPath.success) {
      throw sanitizedOutputPath.error
    }

    const saveResult = await fileManager.saveImage(outputBuffer, {
      outputPath: sanitizedOutputPath.data,
    })

    if (!saveResult.success) {
      throw saveResult.error
    }

    logger.info('resize-image-handler', 'Resized image saved', {
      filePath: saveResult.data.filePath,
      bytesWritten: saveResult.data.bytesWritten,
    })

    const response = await responseBuilder.buildSuccess(outputBuffer, saveResult.data.filePath, {
      processingTimeMs,
    })

    return response
  }, 'resize-image-handler')

  if (result.ok) {
    return Ok(result.value as CallToolResult)
  }

  return Err(result.error as BaseError)
}
