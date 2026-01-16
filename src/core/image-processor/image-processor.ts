/**
 * Image Processor Module - Implementation
 *
 * Sharp-based image processor for format conversion and compression.
 * Part of Layer 1 (Core) - depends only on shared/ layer.
 *
 * CRITICAL: All Sharp instances MUST be destroyed in finally blocks
 * to prevent memory leaks.
 */

import sharp from 'sharp'
import { BaseError, Err, Ok, type Result } from 'src/shared/result-types'
import type {
  CompressionPreset,
  ImageProcessingOptions,
  ImageProcessor,
  ImageProcessorConfig,
  ProcessErrorCode,
  ProcessOptions,
  ProcessResult,
  ProcessedImageMetadata,
  ProcessedImageResult,
  ResizeFitMode,
  ResizeOptions,
  ResizeResult,
} from './types'
import {
  COMPRESSION_PRESETS,
  FORMAT_EXTENSIONS,
  FORMAT_MIME_TYPES,
  OUTPUT_FORMATS,
  RESIZE_FIT_MODES,
} from './types'

/**
 * ProcessError - Error class for image processing failures
 * Extends BaseError with required properties
 */
export class ProcessError extends BaseError {
  readonly code: ProcessErrorCode

  constructor(
    message: string,
    code: ProcessErrorCode,
    public readonly suggestion: string,
    context?: Record<string, unknown>,
    retryable = false
  ) {
    super(message, context, retryable)
    this.code = code
    this.name = 'ProcessError'
  }
}

/**
 * Compression settings for each format and preset
 */
const PRESET_SETTINGS: Record<
  CompressionPreset,
  {
    jpeg: { quality: number; mozjpeg: boolean }
    png: { compressionLevel: number; palette?: boolean }
    webp: { quality?: number; lossless?: boolean }
    avif: { quality: number }
  }
> = {
  lossless: {
    jpeg: { quality: 100, mozjpeg: true }, // Note: JPEG doesn't support true lossless
    png: { compressionLevel: 9, palette: false },
    webp: { lossless: true },
    avif: { quality: 100 },
  },
  high: {
    jpeg: { quality: 90, mozjpeg: true },
    png: { compressionLevel: 6 },
    webp: { quality: 90 },
    avif: { quality: 85 },
  },
  balanced: {
    jpeg: { quality: 75, mozjpeg: true },
    png: { compressionLevel: 9 },
    webp: { quality: 75 },
    avif: { quality: 65 },
  },
  maximum: {
    jpeg: { quality: 50, mozjpeg: true },
    png: { compressionLevel: 9, palette: true },
    webp: { quality: 50 },
    avif: { quality: 40 },
  },
}

/**
 * ImageProcessor Implementation
 * Uses factory pattern for instantiation
 */
class ImageProcessorImpl implements ImageProcessor {
  /**
   * Convert image to target format with optional compression
   *
   * @param input - Source image buffer
   * @param options - Processing options
   * @returns Result containing ProcessResult or ProcessError
   */
  async convert(
    input: Buffer,
    options: ProcessOptions
  ): Promise<Result<ProcessResult, ProcessError>> {
    // Validate options first
    const validationResult = this.validateOptions(options)
    if (!validationResult.success) {
      return validationResult
    }

    // Validate input buffer before creating Sharp instance
    if (!input || input.length === 0) {
      return Err(
        new ProcessError(
          'Image processing failed: input buffer is empty. Provide a valid image buffer.',
          'CORRUPT_IMAGE',
          'Provide a valid, non-empty image buffer'
        )
      )
    }

    // CRITICAL: Sharp instance must be destroyed in finally block
    const image = sharp(input)

    try {
      // First, validate the input image by trying to get metadata
      const inputMetadata = await this.getImageMetadata(image)
      if (!inputMetadata.success) {
        return inputMetadata
      }

      // Apply format conversion with compression settings
      const processedImage = this.applyFormatConversion(image, options)

      // Handle metadata stripping (default: true)
      const stripMetadata = options.stripMetadata !== false
      if (!stripMetadata) {
        processedImage.withMetadata()
      }

      // Get output buffer
      const buffer = await processedImage.toBuffer()

      // Prepare result
      const result: ProcessResult = {
        buffer,
        format: options.outputFormat,
        size: buffer.length,
      }

      // Include metadata if not stripped
      if (!stripMetadata) {
        result.metadata = inputMetadata.data
      }

      return Ok(result)
    } catch (error) {
      // Handle Sharp-specific errors
      return this.handleSharpError(error)
    } finally {
      // CRITICAL: Always destroy Sharp instance to prevent memory leaks
      image.destroy()
    }
  }

  /**
   * Validate processing options
   */
  private validateOptions(options: ProcessOptions): Result<void, ProcessError> {
    // Validate output format
    if (!OUTPUT_FORMATS.includes(options.outputFormat)) {
      return Err(
        new ProcessError(
          `Image processing failed: unsupported output format '${options.outputFormat}'. ` +
            `Use one of: ${OUTPUT_FORMATS.join(', ')}.`,
          'UNSUPPORTED_FORMAT',
          `Use one of the supported formats: ${OUTPUT_FORMATS.join(', ')}`
        )
      )
    }

    // Validate compression preset if provided
    if (options.compressionPreset !== undefined) {
      if (!COMPRESSION_PRESETS.includes(options.compressionPreset)) {
        return Err(
          new ProcessError(
            `Image processing failed: invalid compression preset '${options.compressionPreset}'. ` +
              `Use one of: ${COMPRESSION_PRESETS.join(', ')}.`,
            'INVALID_OPTIONS',
            `Use one of the supported presets: ${COMPRESSION_PRESETS.join(', ')}`
          )
        )
      }

      // JPEG doesn't support true lossless
      if (options.compressionPreset === 'lossless' && options.outputFormat === 'jpeg') {
        return Err(
          new ProcessError(
            'Image processing failed: JPEG format does not support lossless compression. ' +
              'Use WebP or PNG for lossless compression.',
            'INVALID_OPTIONS',
            'Use WebP or PNG format for lossless compression, or use a different preset for JPEG'
          )
        )
      }
    }

    // Validate quality if provided
    if (options.quality !== undefined) {
      if (typeof options.quality !== 'number' || options.quality < 1 || options.quality > 100) {
        return Err(
          new ProcessError(
            `Image processing failed: quality must be a number between 1 and 100. Received: ${options.quality}.`,
            'INVALID_OPTIONS',
            'Provide a quality value between 1 (lowest) and 100 (highest)'
          )
        )
      }
    }

    return Ok(undefined)
  }

  /**
   * Get and validate image metadata
   */
  private async getImageMetadata(
    image: sharp.Sharp
  ): Promise<Result<ProcessedImageMetadata, ProcessError>> {
    try {
      const metadata = await image.metadata()

      // Check if image is valid
      if (!metadata.width || !metadata.height) {
        return Err(
          new ProcessError(
            'Image processing failed: unable to read image dimensions. ' +
              'The image file may be corrupted or in an unsupported format.',
            'CORRUPT_IMAGE',
            'Verify the image file is not corrupted and is in a supported format (PNG, JPEG, WebP, AVIF)'
          )
        )
      }

      const result: ProcessedImageMetadata = {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        space: metadata.space,
        channels: metadata.channels,
        depth: metadata.depth,
        density: metadata.density,
        chromaSubsampling: metadata.chromaSubsampling,
        isProgressive: metadata.isProgressive,
        hasProfile: metadata.hasProfile,
        hasAlpha: metadata.hasAlpha,
      }

      return Ok(result)
    } catch {
      return Err(
        new ProcessError(
          'Image processing failed: unable to read image metadata. ' +
            'The image file may be corrupted or unreadable.',
          'CORRUPT_IMAGE',
          'Verify the image file is not corrupted and is in a supported format'
        )
      )
    }
  }

  /**
   * Apply format conversion with compression settings
   */
  private applyFormatConversion(image: sharp.Sharp, options: ProcessOptions): sharp.Sharp {
    const { outputFormat, compressionPreset, quality } = options

    // Get preset settings or use defaults
    const presetKey = compressionPreset ?? 'balanced'
    const presetSettings = PRESET_SETTINGS[presetKey]

    switch (outputFormat) {
      case 'jpeg': {
        const jpegSettings = { ...presetSettings.jpeg }
        if (quality !== undefined) {
          jpegSettings.quality = quality
        }
        return image.jpeg(jpegSettings)
      }

      case 'png': {
        const pngSettings = { ...presetSettings.png }
        // PNG uses compressionLevel, not quality
        // Map quality to compressionLevel if provided (inverse relationship)
        if (quality !== undefined) {
          // Quality 100 = compressionLevel 0 (no compression, fast)
          // Quality 1 = compressionLevel 9 (max compression, slow)
          pngSettings.compressionLevel = Math.round(9 - (quality / 100) * 9)
        }
        return image.png(pngSettings)
      }

      case 'webp': {
        if (quality !== undefined) {
          // Custom quality provided - use lossy mode with quality
          return image.webp({ quality })
        }
        // Use preset settings
        return image.webp(presetSettings.webp)
      }

      case 'avif': {
        const avifSettings = { ...presetSettings.avif }
        if (quality !== undefined) {
          avifSettings.quality = quality
        }
        return image.avif(avifSettings)
      }

      default: {
        // This should never happen due to validation, but TypeScript needs it
        const _exhaustiveCheck: never = outputFormat
        return _exhaustiveCheck
      }
    }
  }

  /**
   * Handle Sharp-specific errors and convert to ProcessError
   */
  private handleSharpError(error: unknown): Result<never, ProcessError> {
    const errorMessage = error instanceof Error ? error.message : String(error)
    const lowerMessage = errorMessage.toLowerCase()

    // Detect corrupt image errors
    if (
      lowerMessage.includes('corrupt') ||
      lowerMessage.includes('invalid') ||
      lowerMessage.includes('unsupported') ||
      lowerMessage.includes('vips') ||
      lowerMessage.includes('unable to decode')
    ) {
      return Err(
        new ProcessError(
          `Image processing failed: ${errorMessage}. Verify the image file is not corrupted.`,
          'CORRUPT_IMAGE',
          'Verify the image file is not corrupted and is in a supported format (PNG, JPEG, WebP, AVIF)'
        )
      )
    }

    // Generic processing failure
    return Err(
      new ProcessError(
        `Image processing failed: ${errorMessage}.`,
        'PROCESSING_FAILED',
        'Check the input image and processing options, then retry',
        { originalError: errorMessage },
        true // retryable
      )
    )
  }

  /**
   * Resize image to target dimensions
   *
   * @param input - Source image buffer
   * @param options - Resize options
   * @returns Result containing ResizeResult or ProcessError
   */
  async resize(input: Buffer, options: ResizeOptions): Promise<Result<ResizeResult, ProcessError>> {
    const validationResult = this.validateResizeOptions(options)
    if (!validationResult.success) {
      return validationResult
    }

    if (!input || input.length === 0) {
      return Err(
        new ProcessError(
          'Image resize failed: input buffer is empty. Provide a valid image buffer.',
          'CORRUPT_IMAGE',
          'Provide a valid, non-empty image buffer'
        )
      )
    }

    const image = sharp(input)

    try {
      const inputMetadata = await this.getImageMetadata(image)
      if (!inputMetadata.success) {
        return inputMetadata as Result<never, ProcessError>
      }

      const resizeOptions: sharp.ResizeOptions = {
        fit: (options.fit ?? 'cover') as keyof sharp.FitEnum,
        withoutEnlargement: options.withoutEnlargement ?? false,
        withoutReduction: options.withoutReduction ?? false,
      }

      if (options.background) {
        resizeOptions.background = options.background
      }

      image.resize(options.width, options.height, resizeOptions)

      const outputFormat = options.outputFormat ?? (inputMetadata.data.format as ResizeFitMode)
      const validFormat = OUTPUT_FORMATS.includes(outputFormat as (typeof OUTPUT_FORMATS)[number])
        ? (outputFormat as (typeof OUTPUT_FORMATS)[number])
        : 'png'

      const formatOptions: ProcessOptions = {
        outputFormat: validFormat,
        stripMetadata: options.stripMetadata !== false,
      }
      if (options.compressionPreset !== undefined) {
        formatOptions.compressionPreset = options.compressionPreset
      }
      if (options.quality !== undefined) {
        formatOptions.quality = options.quality
      }

      const formattedImage = this.applyFormatConversion(image, formatOptions)

      if (options.stripMetadata !== false) {
        // stripMetadata default true - do nothing (metadata stripped by default)
      } else {
        formattedImage.withMetadata()
      }

      const buffer = await formattedImage.toBuffer({ resolveWithObject: true })

      const result: ResizeResult = {
        buffer: buffer.data,
        format: validFormat,
        size: buffer.data.length,
        width: buffer.info.width,
        height: buffer.info.height,
      }

      if (options.stripMetadata === false) {
        result.metadata = inputMetadata.data
      }

      return Ok(result)
    } catch (error) {
      return this.handleSharpError(error)
    } finally {
      image.destroy()
    }
  }

  /**
   * Validate resize options
   */
  private validateResizeOptions(options: ResizeOptions): Result<void, ProcessError> {
    if (options.width === undefined && options.height === undefined) {
      return Err(
        new ProcessError(
          'Image resize failed: at least one of width or height must be specified.',
          'INVALID_OPTIONS',
          'Provide at least width or height parameter'
        )
      )
    }

    if (options.width !== undefined && (options.width < 1 || !Number.isInteger(options.width))) {
      return Err(
        new ProcessError(
          `Image resize failed: width must be a positive integer. Received: ${options.width}.`,
          'INVALID_OPTIONS',
          'Provide a positive integer for width'
        )
      )
    }

    if (options.height !== undefined && (options.height < 1 || !Number.isInteger(options.height))) {
      return Err(
        new ProcessError(
          `Image resize failed: height must be a positive integer. Received: ${options.height}.`,
          'INVALID_OPTIONS',
          'Provide a positive integer for height'
        )
      )
    }

    if (options.fit !== undefined && !RESIZE_FIT_MODES.includes(options.fit)) {
      return Err(
        new ProcessError(
          `Image resize failed: invalid fit mode '${options.fit}'. Use one of: ${RESIZE_FIT_MODES.join(', ')}.`,
          'INVALID_OPTIONS',
          `Use one of the supported fit modes: ${RESIZE_FIT_MODES.join(', ')}`
        )
      )
    }

    if (options.outputFormat !== undefined && !OUTPUT_FORMATS.includes(options.outputFormat)) {
      return Err(
        new ProcessError(
          `Image resize failed: unsupported output format '${options.outputFormat}'. Use one of: ${OUTPUT_FORMATS.join(', ')}.`,
          'UNSUPPORTED_FORMAT',
          `Use one of the supported formats: ${OUTPUT_FORMATS.join(', ')}`
        )
      )
    }

    if (options.quality !== undefined) {
      if (typeof options.quality !== 'number' || options.quality < 1 || options.quality > 100) {
        return Err(
          new ProcessError(
            `Image resize failed: quality must be a number between 1 and 100. Received: ${options.quality}.`,
            'INVALID_OPTIONS',
            'Provide a quality value between 1 (lowest) and 100 (highest)'
          )
        )
      }
    }

    return Ok(undefined)
  }

  /**
   * Legacy method - backward compatibility with business/imageProcessor
   * @deprecated Use convert() instead
   */
  async processImage(
    inputBuffer: Buffer,
    options: ImageProcessingOptions
  ): Promise<Result<ProcessedImageResult, ProcessError>> {
    const originalSize = inputBuffer.length

    // Map legacy options to new options - only include defined values
    const newOptions: ProcessOptions = {
      outputFormat: options.outputFormat,
      compressionPreset: options.compressionPreset,
      stripMetadata: options.stripMetadata,
    }

    // Only add quality if defined (exactOptionalPropertyTypes compliance)
    if (options.quality !== undefined) {
      newOptions.quality = options.quality
    }

    // Use the new convert method
    const result = await this.convert(inputBuffer, newOptions)

    if (!result.success) {
      return result
    }

    // Map new result to legacy result format
    const processedSize = result.data.size
    const compressionRatio =
      originalSize > 0 ? Math.round((1 - processedSize / originalSize) * 100) : 0

    const legacyResult: ProcessedImageResult = {
      buffer: result.data.buffer,
      format: result.data.format,
      mimeType: FORMAT_MIME_TYPES[result.data.format],
      extension: FORMAT_EXTENSIONS[result.data.format],
      originalSize,
      processedSize,
      compressionRatio,
    }

    return Ok(legacyResult)
  }
}

/**
 * Factory function to create ImageProcessor instance
 *
 * @param _config - Optional configuration (reserved for future use)
 * @returns ImageProcessor instance
 */
export function createImageProcessor(_config?: ImageProcessorConfig): ImageProcessor {
  return new ImageProcessorImpl()
}
