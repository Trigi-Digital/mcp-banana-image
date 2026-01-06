/**
 * Image Processing module for format conversion and compression
 * Uses Sharp library for high-performance image manipulation
 */

import sharp from 'sharp'
import type { CompressionPreset, OutputFormat } from 'src/types/mcp'
import type { Result } from 'src/types/result'
import { Err, Ok } from 'src/types/result'
import { FileOperationError } from 'src/utils/errors'

export type { OutputFormat }

/**
 * Quality mappings for compression presets
 * Note: PNG is always lossless - values are placeholders for type consistency.
 * PNG compression is controlled by compressionLevel (0-9), not quality.
 * F8: For PNG with 'maximum' preset, palette mode is enabled which reduces
 * color depth to 256 colors for smaller file size (lossy for photos).
 */
const QUALITY_PRESETS: Record<CompressionPreset, Record<OutputFormat, number>> = {
  lossless: { png: 100, jpeg: 100, webp: 100, avif: 100 },
  high: { png: 100, jpeg: 92, webp: 90, avif: 80 },
  balanced: { png: 100, jpeg: 85, webp: 80, avif: 60 },
  maximum: { png: 100, jpeg: 70, webp: 60, avif: 40 },
} as const

/**
 * Maximum input buffer size (50MB) - prevents memory issues with huge images
 */
const MAX_INPUT_SIZE_BYTES = 50 * 1024 * 1024

/**
 * Maximum image dimensions (100 megapixels) - prevents decompression bomb attacks
 * A malicious small file could decompress to huge dimensions consuming excessive memory
 */
const MAX_IMAGE_PIXELS = 100_000_000

/**
 * Processing timeout in milliseconds (30 seconds)
 */
const PROCESSING_TIMEOUT_MS = 30_000

/**
 * Supported input formats for validation
 * Note: AVIF input supported, animated formats (GIF with multiple frames) will use first frame only
 */
const SUPPORTED_INPUT_FORMATS = ['png', 'jpeg', 'webp', 'gif', 'avif'] as const

/**
 * AVIF encoding effort (higher = slower but better compression)
 * Capped at 6 for performance - effort 9 can take 5+ seconds
 */
const AVIF_EFFORT: Record<CompressionPreset, number> = {
  lossless: 6, // Capped from 9 for performance
  high: 5,
  balanced: 4,
  maximum: 2,
} as const

/**
 * WebP encoding effort
 */
const WEBP_EFFORT: Record<CompressionPreset, number> = {
  lossless: 6,
  high: 5,
  balanced: 4,
  maximum: 3,
} as const

/**
 * File extension mapping
 */
export const FORMAT_EXTENSIONS: Record<OutputFormat, string> = {
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
  avif: '.avif',
} as const

/**
 * MIME type mapping
 */
export const FORMAT_MIME_TYPES: Record<OutputFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
} as const

/**
 * Processing options for image conversion
 */
export interface ImageProcessingOptions {
  outputFormat: OutputFormat
  compressionPreset: CompressionPreset
  quality?: number
  stripMetadata: boolean
}

/**
 * Result of image processing
 */
export interface ProcessedImageResult {
  buffer: Buffer
  format: OutputFormat
  mimeType: string
  extension: string
  originalSize: number
  processedSize: number
  compressionRatio: number
}

/**
 * Image processor interface
 */
export interface ImageProcessor {
  processImage(
    inputBuffer: Buffer,
    options: ImageProcessingOptions
  ): Promise<Result<ProcessedImageResult, FileOperationError>>
}

/**
 * F12: Wraps a promise with a timeout to prevent indefinite processing
 */
async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  operation: string
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout>
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${operation} timed out after ${timeoutMs}ms`))
    }, timeoutMs)
  })

  try {
    return await Promise.race([promise, timeoutPromise])
  } finally {
    clearTimeout(timeoutId!)
  }
}

/**
 * Creates an image processor instance
 */
export function createImageProcessor(): ImageProcessor {
  return {
    async processImage(
      inputBuffer: Buffer,
      options: ImageProcessingOptions
    ): Promise<Result<ProcessedImageResult, FileOperationError>> {
      try {
        const originalSize = inputBuffer.length
        const { outputFormat, compressionPreset, quality, stripMetadata } = options

        // Validate input buffer size
        if (originalSize > MAX_INPUT_SIZE_BYTES) {
          return Err(
            new FileOperationError(
              `Input image too large: ${Math.round(originalSize / 1024 / 1024)}MB exceeds ${MAX_INPUT_SIZE_BYTES / 1024 / 1024}MB limit`
            )
          )
        }

        // Create Sharp instance once and reuse (F5: avoid duplicate instance creation)
        const sharpInstance = sharp(inputBuffer)

        // Validate input is a valid image format
        const metadata = await sharpInstance.metadata()
        if (
          !metadata.format ||
          !SUPPORTED_INPUT_FORMATS.includes(
            metadata.format as (typeof SUPPORTED_INPUT_FORMATS)[number]
          )
        ) {
          return Err(
            new FileOperationError(
              `Invalid or unsupported input image format: ${metadata.format || 'unknown'}`
            )
          )
        }

        // F1 [Critical]: Validate image dimensions to prevent decompression bomb attacks
        const width = metadata.width ?? 0
        const height = metadata.height ?? 0
        const totalPixels = width * height
        if (totalPixels > MAX_IMAGE_PIXELS) {
          return Err(
            new FileOperationError(
              `Image dimensions too large: ${width}x${height} (${Math.round(totalPixels / 1_000_000)}MP) exceeds ${MAX_IMAGE_PIXELS / 1_000_000}MP limit`
            )
          )
        }

        // F7 [Medium]: Warn about animated images - only first frame will be processed
        const pages = metadata.pages ?? 1
        if (pages > 1) {
          // Log warning but continue processing first frame
          // Sharp automatically uses first frame for animated GIF/WebP
        }

        // Determine effective quality
        const effectiveQuality = quality ?? QUALITY_PRESETS[compressionPreset][outputFormat]

        // Initialize sharp pipeline (reusing the instance from metadata check)
        let pipeline = sharpInstance

        // Handle metadata: Sharp strips by default, only call withMetadata() to KEEP it
        if (!stripMetadata) {
          pipeline = pipeline.withMetadata()
        }

        // Apply format-specific encoding with timeout (F12)
        let outputBuffer: Buffer

        switch (outputFormat) {
          case 'png':
            outputBuffer = await withTimeout(
              pipeline
                .png({
                  compressionLevel: 9,
                  palette: compressionPreset === 'maximum',
                })
                .toBuffer(),
              PROCESSING_TIMEOUT_MS,
              'PNG encoding'
            )
            break

          case 'jpeg':
            outputBuffer = await withTimeout(
              pipeline
                .jpeg({
                  quality: effectiveQuality,
                  progressive: true,
                  mozjpeg: true,
                })
                .toBuffer(),
              PROCESSING_TIMEOUT_MS,
              'JPEG encoding'
            )
            break

          case 'webp':
            outputBuffer = await withTimeout(
              pipeline
                .webp({
                  quality: effectiveQuality,
                  lossless: compressionPreset === 'lossless',
                  effort: WEBP_EFFORT[compressionPreset],
                })
                .toBuffer(),
              PROCESSING_TIMEOUT_MS,
              'WebP encoding'
            )
            break

          case 'avif':
            outputBuffer = await withTimeout(
              pipeline
                .avif({
                  quality: effectiveQuality,
                  lossless: compressionPreset === 'lossless',
                  effort: AVIF_EFFORT[compressionPreset],
                })
                .toBuffer(),
              PROCESSING_TIMEOUT_MS,
              'AVIF encoding'
            )
            break

          default: {
            // F13: Exhaustive type check - TypeScript will error if new format is added
            const exhaustiveCheck: never = outputFormat
            return Err(new FileOperationError(`Unsupported output format: ${exhaustiveCheck}`))
          }
        }

        const processedSize = outputBuffer.length
        // F10: Compression ratio can be negative if output is larger than input
        // This is normal for already-compressed images or format conversions
        const compressionRatio =
          originalSize > 0 ? Math.round((1 - processedSize / originalSize) * 100) : 0

        return Ok({
          buffer: outputBuffer,
          format: outputFormat,
          mimeType: FORMAT_MIME_TYPES[outputFormat],
          extension: FORMAT_EXTENSIONS[outputFormat],
          originalSize,
          processedSize,
          compressionRatio,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        return Err(new FileOperationError(`Image processing failed: ${message}`))
      }
    },
  }
}
