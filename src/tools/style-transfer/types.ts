/**
 * Style Transfer Tool Types
 *
 * Type definitions specific to the style_transfer tool.
 *
 * @module tools/style-transfer/types
 */

/**
 * Style aspects that can be transferred
 */
export type StyleAspect = 'color' | 'texture' | 'brushwork' | 'lighting' | 'composition' | 'mood'

/**
 * Elements that can be preserved from original
 */
export type PreserveElement = 'colors' | 'composition' | 'subject' | 'background' | 'lighting'

/**
 * Output format options
 */
export type OutputFormat = 'png' | 'jpeg' | 'webp'

/**
 * Aspect ratio options
 */
export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4'

/**
 * Output resolution options
 */
export type OutputSize = '2k' | '4k'

/**
 * Style complexity level
 */
export type StyleComplexity = 'low' | 'medium' | 'high'

/**
 * Style strength range for prompt mapping
 */
export type StyleStrengthRange = 'subtle' | 'balanced' | 'prominent' | 'complete'

/**
 * Performance guards for style transfer
 */
export interface PerformanceGuards {
  /** Maximum style image file size in bytes */
  maxStyleImageSize: number
  /** Maximum content image file size in bytes */
  maxContentImageSize: number
  /** Maximum image dimensions */
  maxImageDimensions: number
  /** Maximum number of style references */
  maxStyleReferences: number
  /** Standard timeout in milliseconds */
  standardTimeout: number
  /** High resolution timeout in milliseconds (4K) */
  highResTimeout: number
  /** Maximum content description length */
  maxContentDescriptionLength: number
  /** Minimum style strength */
  minStyleStrength: number
  /** Maximum style strength */
  maxStyleStrength: number
  /** Default style strength */
  defaultStyleStrength: number
  /** Default output format */
  defaultOutputFormat: OutputFormat
  /** Default quality */
  defaultQuality: number
  /** Default aspect ratio */
  defaultAspectRatio: AspectRatio
  /** Default size */
  defaultSize: OutputSize
  /** Maximum cumulative memory for multiple images */
  maxCumulativeMemory: number
  /** Maximum retry attempts for rate limiting */
  maxRetryAttempts: number
}

/**
 * Style analysis response for analyzeStyleOnly mode
 */
export interface StyleAnalysisResponse {
  analyzed: true
  extractedPalette: string[]
  dominantTextures: string[]
  detectedTechniques: string[]
  moodDescriptors: string[]
  estimatedGenerationTime: string
  styleComplexity: StyleComplexity
  recommendedStrength: number
}

/**
 * Style transfer response metadata
 */
export interface StyleTransferMetadata {
  processingTime: string
  referenceStyle: string | string[]
  contentSource: 'description' | 'image'
  contentDescription?: string
  contentImage?: string
  styleStrength: number
  outputPath: string
  aspectRatio: AspectRatio
  size: OutputSize
  outputFormat: OutputFormat
  preservedElements?: PreserveElement[]
  styleAspects?: StyleAspect[]
  schemaVersion: '1.0.0'
}

/**
 * Style transfer success response
 */
export interface StyleTransferResponse {
  schemaVersion: '1.0.0'
  success: boolean
  metadata: StyleTransferMetadata
  warnings?: string[]
}

/**
 * Style transfer error codes
 */
export type StyleTransferErrorCode =
  | 'STYLE_TRANSFER_MUTUAL_EXCLUSION_CONTENT'
  | 'STYLE_TRANSFER_MUTUAL_EXCLUSION_REFERENCE'
  | 'STYLE_TRANSFER_MISSING_CONTENT'
  | 'STYLE_TRANSFER_MISSING_REFERENCE'
  | 'STYLE_TRANSFER_STYLE_NOT_FOUND'
  | 'STYLE_TRANSFER_CONTENT_NOT_FOUND'
  | 'STYLE_TRANSFER_SYMLINK_ESCAPE'
  | 'STYLE_TRANSFER_TOCTOU_DETECTED'
  | 'STYLE_TRANSFER_FILE_TOO_LARGE'
  | 'STYLE_TRANSFER_DIMENSION_TOO_LARGE'
  | 'STYLE_TRANSFER_MEMORY_LIMIT'
  | 'STYLE_TRANSFER_RATE_LIMIT'
  | 'STYLE_TRANSFER_TIMEOUT'
  | 'STYLE_TRANSFER_GENERATION_FAILED'
  | 'STYLE_TRANSFER_ANALYSIS_FAILED'
  | 'STYLE_TRANSFER_TEXT_ONLY_RESPONSE'
  | 'STYLE_TRANSFER_CONTENT_BLOCKED'
