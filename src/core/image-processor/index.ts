/**
 * Image Processor Module - Public Exports
 *
 * Re-exports all public API from the image processor module.
 * Part of Layer 1 (Core) - depends only on shared/ layer.
 *
 * NO LOGIC IN THIS FILE - exports only
 */

// Types (interfaces and type aliases)
export type {
  CompressionPreset,
  ImageProcessor,
  ImageProcessorConfig,
  OutputFormat,
  ProcessedImageMetadata,
  ProcessErrorCode,
  ProcessOptions,
  ProcessResult,
  ProcessError,
} from './types'

// Constants
export { COMPRESSION_PRESETS, OUTPUT_FORMATS } from './types'

// Factory function and ProcessError class implementation
export { createImageProcessor, ProcessError } from './image-processor'
