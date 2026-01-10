/**
 * Convert Image Tool Handler
 *
 * Handles the convert_image tool execution following ADR-002 tool organization.
 * Implements format conversion without AI processing using Sharp-based ImageProcessor.
 *
 * @module tools/convert-image/handler
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { FileManager } from 'src/business/fileManager'
import { createFileManager } from 'src/business/fileManager'
import type { ResponseBuilder } from 'src/business/responseBuilder'
import { createResponseBuilder } from 'src/business/responseBuilder'
import type { ImageProcessor, ProcessOptions } from 'src/core/image-processor'
import { createImageProcessor } from 'src/core/image-processor'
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
import type { ConvertImageInput } from './schema'
import { convertImageSchema } from './schema'

/**
 * Dependencies for the convert image handler
 */
export interface ConvertImageDeps {
  logger: Logger
  fileManager: FileManager
  responseBuilder: ResponseBuilder
  securityManager: SecurityManager
  imageProcessor: ImageProcessor
}

/**
 * Creates default dependencies for the handler
 */
export function createDefaultDeps(): ConvertImageDeps {
  return {
    logger: createLogger(),
    fileManager: createFileManager(),
    responseBuilder: createResponseBuilder(),
    securityManager: createSecurityManager(),
    imageProcessor: createImageProcessor(),
  }
}

/**
 * Parameter alias normalization map for convert_image
 */
const PARAMETER_ALIASES: Record<string, string> = {
  input_path: 'inputPath',
  output_format: 'outputFormat',
  compression_preset: 'compressionPreset',
  file_name: 'fileName',
  strip_metadata: 'stripMetadata',
}

/**
 * Extension mapping for output formats
 */
const FORMAT_EXTENSIONS: Record<string, string> = {
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
  avif: '.avif',
}

/**
 * Normalizes parameter aliases to canonical names
 *
 * Converts snake_case parameter names (e.g., input_path) to camelCase (inputPath)
 * to support both naming conventions from different AI clients.
 *
 * @param params - Raw input parameters with potential snake_case aliases
 * @returns Parameters with aliases converted to canonical camelCase names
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
 * Validates convert image input parameters
 */
function validateConvertImageParams(
  params: Record<string, unknown>
): Result<ConvertImageInput, BaseError> {
  const parseResult = convertImageSchema.safeParse(params)

  if (!parseResult.success) {
    const firstError = parseResult.error.issues[0]
    const errorMessage = firstError?.message ?? 'Invalid input parameters'
    return Err(
      new InputValidationError(
        `Format conversion failed: ${errorMessage}`,
        'Check the input parameters and try again'
      )
    )
  }

  return Ok(parseResult.data)
}

/**
 * Handles the convert_image tool execution
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleConvertImage(
  rawParams: Record<string, unknown>,
  deps?: Partial<ConvertImageDeps>
): Promise<Result<CallToolResult, BaseError>> {
  const fullDeps = { ...createDefaultDeps(), ...deps }
  const { logger, fileManager, responseBuilder, securityManager, imageProcessor } = fullDeps

  const result = await ErrorHandler.wrapWithResultType(async () => {
    // Normalize parameter aliases
    const params = normalizeParams(rawParams)

    // Validate input
    const validationResult = validateConvertImageParams(params)
    if (!validationResult.success) {
      throw validationResult.error
    }

    const validatedParams = validationResult.data
    const inputPath = validatedParams.inputPath

    // Security: SSRF Prevention - Block URLs in file paths
    if (inputPath.startsWith('http://') || inputPath.startsWith('https://')) {
      throw new InputValidationError(
        'Format conversion failed: URLs not allowed for file paths. Use a local file path instead.',
        'Provide a local file path instead of a URL'
      )
    }

    // Security: Validate input path with SecurityManager
    const sanitizedInputPath = securityManager.sanitizeFilePath(inputPath)
    if (!sanitizedInputPath.success) {
      throw sanitizedInputPath.error
    }

    logger.info('convert-image-handler', 'Starting image conversion', {
      inputPath: sanitizedInputPath.data,
      outputFormat: validatedParams.outputFormat,
      compressionPreset: validatedParams.compressionPreset,
    })

    // Read input image file
    let inputBuffer: Buffer
    try {
      inputBuffer = await fs.readFile(sanitizedInputPath.data)
    } catch (error) {
      const nodeError = error as NodeJS.ErrnoException
      if (nodeError.code === 'ENOENT') {
        throw new FileOperationError(
          `Format conversion failed: input file not found at '${inputPath}'. Verify the file exists and path is correct.`
        )
      }
      if (nodeError.code === 'EACCES') {
        throw new FileOperationError(
          `Format conversion failed: permission denied for '${inputPath}'. Check file read permissions.`
        )
      }
      throw new FileOperationError(
        `Format conversion failed: could not read input file. ${(error as Error).message}`
      )
    }

    // Validate input buffer is not empty
    if (inputBuffer.length === 0) {
      throw new InputValidationError(
        'Format conversion failed: input file is empty. Provide a valid image file.',
        'Ensure the image file contains data'
      )
    }

    logger.debug('convert-image-handler', 'Input file read successfully', {
      size: inputBuffer.length,
    })

    // Build process options for ImageProcessor
    const processOptions: ProcessOptions = {
      outputFormat: validatedParams.outputFormat,
      stripMetadata: validatedParams.stripMetadata,
    }

    // Add optional parameters only if defined
    if (validatedParams.compressionPreset !== undefined) {
      processOptions.compressionPreset = validatedParams.compressionPreset
    }
    if (validatedParams.quality !== undefined) {
      processOptions.quality = validatedParams.quality
    }

    // Convert image using ImageProcessor
    const startTime = Date.now()
    const processResult = await imageProcessor.convert(inputBuffer, processOptions)

    if (!processResult.success) {
      // Map ProcessError to user-friendly error message
      const processError = processResult.error
      throw new InputValidationError(
        `Format conversion failed: ${processError.message}`,
        processError.suggestion
      )
    }

    const processingTimeMs = Date.now() - startTime
    const { buffer: outputBuffer, format, size } = processResult.data

    logger.info('convert-image-handler', 'Image processed successfully', {
      processingTimeMs,
      inputSize: inputBuffer.length,
      outputSize: size,
      format,
      compressionRatio: `${Math.round((1 - size / inputBuffer.length) * 100)}%`,
    })

    // Get configuration for output directory
    const configResult = getConfig()
    if (!configResult.success) {
      throw configResult.error
    }

    // Generate output filename
    const inputBaseName = path.basename(
      sanitizedInputPath.data,
      path.extname(sanitizedInputPath.data)
    )
    const extension = FORMAT_EXTENSIONS[format] ?? `.${format}`
    const outputFileName = validatedParams.fileName
      ? `${path.basename(validatedParams.fileName).replace(/\.[^.]+$/, '')}${extension}`
      : `${inputBaseName}${extension}`

    const outputPath = path.join(configResult.data.imageOutputDir, outputFileName)

    // Validate output path with SecurityManager before saving
    const sanitizedOutputPath = securityManager.sanitizeFilePath(outputPath)
    if (!sanitizedOutputPath.success) {
      throw sanitizedOutputPath.error
    }

    // Save converted image using FileManager
    const saveResult = await fileManager.saveImage(outputBuffer, {
      outputPath: sanitizedOutputPath.data,
    })

    if (!saveResult.success) {
      throw saveResult.error
    }

    logger.info('convert-image-handler', 'Converted image saved', {
      filePath: saveResult.data.filePath,
      bytesWritten: saveResult.data.bytesWritten,
    })

    // Build success response using ResponseBuilder
    const response = await responseBuilder.buildSuccess(outputBuffer, saveResult.data.filePath, {
      processingTimeMs,
    })

    return response
  }, 'convert-image-handler')

  if (result.ok) {
    return Ok(result.value as CallToolResult)
  }

  return Err(result.error as BaseError)
}
