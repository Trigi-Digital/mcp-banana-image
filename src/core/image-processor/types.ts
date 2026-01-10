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
