/**
 * Image Processor Module - Type Definitions
 *
 * Contains type definitions for Sharp-based image processing.
 * Part of Layer 1 (Core) - depends only on shared/ layer.
 */

import type { Result } from 'src/shared/result-types'

/**
 * Supported output formats for image conversion
 */
export const OUTPUT_FORMATS = ['png', 'jpeg', 'webp', 'avif'] as const

export type OutputFormat = (typeof OUTPUT_FORMATS)[number]

/**
 * Compression presets with quality/compression mappings
 */
export const COMPRESSION_PRESETS = ['lossless', 'high', 'balanced', 'maximum'] as const

export type CompressionPreset = (typeof COMPRESSION_PRESETS)[number]

/**
 * File extensions for each output format
 */
export const FORMAT_EXTENSIONS: Record<OutputFormat, string> = {
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
  avif: '.avif',
}

/**
 * MIME types for each output format
 */
export const FORMAT_MIME_TYPES: Record<OutputFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
}

/**
 * Resize fit modes - how the image should fit within target dimensions
 */
export const RESIZE_FIT_MODES = ['cover', 'contain', 'fill', 'inside', 'outside'] as const

export type ResizeFitMode = (typeof RESIZE_FIT_MODES)[number]

/**
 * Options for image resizing
 */
export interface ResizeOptions {
  /** Target width in pixels (optional if height provided) */
  width?: number
  /** Target height in pixels (optional if width provided) */
  height?: number
  /** How to fit the image within dimensions (default: 'cover') */
  fit?: ResizeFitMode
  /** Do not enlarge if image is smaller than dimensions (default: false) */
  withoutEnlargement?: boolean
  /** Do not reduce if image is larger than dimensions (default: false) */
  withoutReduction?: boolean
  /** Background color when fit is 'contain' (default: transparent for PNG/WebP, black for JPEG) */
  background?: string
  /** Target output format (optional, preserves original if not specified) */
  outputFormat?: OutputFormat
  /** Compression preset for output */
  compressionPreset?: CompressionPreset
  /** Custom quality value (1-100) */
  quality?: number
  /** Whether to strip EXIF and metadata (default: true) */
  stripMetadata?: boolean
}

/**
 * Result of successful image resize
 */
export interface ResizeResult {
  /** Processed image buffer */
  buffer: Buffer
  /** Output format used */
  format: OutputFormat
  /** Size in bytes */
  size: number
  /** Output width */
  width: number
  /** Output height */
  height: number
  /** Original image metadata */
  metadata?: ProcessedImageMetadata
}

/**
 * Options for image processing
 */
export interface ProcessOptions {
  /** Target output format */
  outputFormat: OutputFormat
  /** Compression preset (mutually exclusive with custom quality for most formats) */
  compressionPreset?: CompressionPreset
  /** Custom quality value (1-100), overrides preset */
  quality?: number
  /** Whether to strip EXIF and metadata (default: true) */
  stripMetadata?: boolean
}

/**
 * Result of successful image processing
 */
export interface ProcessResult {
  /** Processed image buffer */
  buffer: Buffer
  /** Output format used */
  format: OutputFormat
  /** Size in bytes */
  size: number
  /** Original image metadata (only if stripMetadata: false) */
  metadata?: ProcessedImageMetadata
}

/**
 * Image metadata structure for processed images
 * Note: Using optional with undefined for exactOptionalPropertyTypes compatibility
 */
export interface ProcessedImageMetadata {
  width: number | undefined
  height: number | undefined
  format: string | undefined
  space: string | undefined
  channels: number | undefined
  depth: string | undefined
  density: number | undefined
  chromaSubsampling: string | undefined
  isProgressive: boolean | undefined
  hasProfile: boolean | undefined
  hasAlpha: boolean | undefined
}

/**
 * Configuration for ImageProcessor factory
 * Note: timeout is not currently implemented but reserved for future use
 */
export interface ImageProcessorConfig {
  /** Processing timeout in milliseconds (reserved for future use) */
  timeout?: number
}

/**
 * Error codes for image processing failures
 */
export type ProcessErrorCode =
  | 'CORRUPT_IMAGE'
  | 'UNSUPPORTED_FORMAT'
  | 'PROCESSING_FAILED'
  | 'INVALID_OPTIONS'

/**
 * Legacy ImageProcessingOptions - backward compatibility with business/imageProcessor
 * @deprecated Use ProcessOptions instead
 */
export interface ImageProcessingOptions {
  outputFormat: OutputFormat
  compressionPreset: CompressionPreset
  quality?: number
  stripMetadata: boolean
}

/**
 * Legacy ProcessedImageResult - backward compatibility with business/imageProcessor
 * @deprecated Use ProcessResult instead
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
 * ImageProcessor interface
 */
export interface ImageProcessor {
  /**
   * Convert image to target format with optional compression
   * @param input - Source image buffer
   * @param options - Processing options
   * @returns Result containing ProcessResult or ProcessError
   */
  convert(input: Buffer, options: ProcessOptions): Promise<Result<ProcessResult, ProcessError>>

  /**
   * Resize image to target dimensions
   * @param input - Source image buffer
   * @param options - Resize options
   * @returns Result containing ResizeResult or ProcessError
   */
  resize(input: Buffer, options: ResizeOptions): Promise<Result<ResizeResult, ProcessError>>

  /**
   * Legacy method - backward compatibility with business/imageProcessor
   * @deprecated Use convert() instead
   * @param inputBuffer - Source image buffer
   * @param options - Legacy processing options
   * @returns Result containing ProcessedImageResult or FileOperationError
   */
  processImage(
    inputBuffer: Buffer,
    options: ImageProcessingOptions
  ): Promise<Result<ProcessedImageResult, ProcessError>>
}

/**
 * ProcessError class - defined here to avoid circular imports
 * This is a forward declaration - implementation is in image-processor.ts
 */
export interface ProcessError extends Error {
  readonly code: ProcessErrorCode
  readonly suggestion: string
  readonly retryable: boolean
  readonly timestamp: string
  readonly context: Record<string, unknown> | undefined
}
