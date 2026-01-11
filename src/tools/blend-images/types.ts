/**
 * Blend Images Tool Types
 *
 * Type definitions specific to the blend_images tool.
 *
 * @module tools/blend-images/types
 */

/**
 * Blend mode options
 */
export type BlendMode = 'seamless' | 'collage' | 'double-exposure' | 'overlay'

/**
 * Resize behavior options for handling different image dimensions
 */
export type ResizeBehavior = 'stretch' | 'contain' | 'cover' | 'none'

/**
 * Output format options
 */
export type OutputFormat = 'png' | 'jpeg' | 'webp'

/**
 * Performance guards for image blending
 */
export interface PerformanceGuards {
  /** Maximum number of images allowed */
  maxImagesCount: number
  /** Maximum input file size per image in bytes */
  maxInputSizePerImage: number
  /** Maximum total input size in bytes */
  maxTotalInputSize: number
  /** API timeout in milliseconds */
  apiTimeout: number
  /** Maximum retry attempts */
  maxRetryAttempts: number
  /** Supported input formats */
  supportedFormats: readonly string[]
  /** Default blend mode */
  defaultBlendMode: BlendMode
  /** Default opacity for overlay/double-exposure */
  defaultOpacity: number
  /** Default quality for JPEG/WebP */
  defaultQuality: number
  /** Default output format */
  defaultOutputFormat: OutputFormat
  /** Default resize behavior */
  defaultResizeBehavior: ResizeBehavior
  /** Maximum instruction length */
  maxInstructionLength: number
}

/**
 * Validated input after security checks
 */
export interface ValidatedImageInput {
  /** Resolved real path */
  path: string
  /** File size in bytes */
  size: number
  /** Detected MIME type */
  mimeType: string
  /** Image dimensions */
  dimensions?: {
    width: number
    height: number
  }
  /** Whether the image has transparency */
  hasTransparency: boolean
}

/**
 * Dimension analysis result
 */
export interface DimensionAnalysis {
  /** Whether images have drastically different dimensions (>10:1 ratio) */
  hasDrasticRatioVariance: boolean
  /** Recommended canvas size */
  recommendedCanvasSize: {
    width: number
    height: number
  }
  /** Dimension normalization info for metadata */
  normalizationInfo: string
}

/**
 * Blend response metadata
 */
export interface BlendMetadata {
  processingTime: string
  blendMode: BlendMode
  imagesBlended: number
  outputFormat: OutputFormat
  outputPath: string
  dimensionNormalization?: string
  qualityWarnings?: string[]
  hasTransparency: boolean
  schemaVersion: '1.0.0'
}

/**
 * Blend response structure
 */
export interface BlendResponse {
  schemaVersion: '1.0.0'
  success: boolean
  metadata: BlendMetadata
  warnings?: string[]
}

/**
 * Blend error codes
 */
export type BlendErrorCode =
  | 'BLEND_TOO_FEW_IMAGES'
  | 'BLEND_TOO_MANY_IMAGES'
  | 'BLEND_IMAGE_NOT_FOUND'
  | 'BLEND_IMAGE_TOO_LARGE'
  | 'BLEND_CUMULATIVE_SIZE_EXCEEDED'
  | 'BLEND_INVALID_FORMAT'
  | 'BLEND_INVALID_PATH'
  | 'BLEND_API_ERROR'
  | 'BLEND_TIMEOUT'
  | 'BLEND_TEXT_ONLY_RESPONSE'
  | 'BLEND_RATE_LIMIT'
  | 'BLEND_CONTENT_BLOCKED'
