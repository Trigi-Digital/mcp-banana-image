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
  ImageProcessingOptions,
  OutputFormat,
  ProcessedImageMetadata,
  ProcessedImageResult,
  ProcessErrorCode,
  ProcessOptions,
  ProcessResult,
  ProcessError,
  ResizeFitMode,
  ResizeOptions,
  ResizeResult,
} from './types'

// Constants
export {
  COMPRESSION_PRESETS,
  OUTPUT_FORMATS,
  FORMAT_EXTENSIONS,
  FORMAT_MIME_TYPES,
  RESIZE_FIT_MODES,
} from './types'

// Factory function - ProcessError class exported separately below
export { createImageProcessor } from './image-processor'

// Export ProcessError class implementation (implements ProcessError interface from types)
export { ProcessError as ProcessErrorClass } from './image-processor'
