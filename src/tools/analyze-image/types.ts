/**
 * Analyze Image Tool Types
 *
 * Type definitions specific to the analyze_image tool.
 *
 * @module tools/analyze-image/types
 */

/**
 * Performance guards for image analysis
 */
export interface PerformanceGuards {
  /** Maximum input file size in bytes */
  maxInputSize: number
  /** API timeout in milliseconds */
  apiTimeout: number
  /** Maximum dimensions before resizing */
  maxDimensions: number
  /** Supported input formats */
  supportedFormats: readonly string[]
  /** Default analysis type */
  defaultAnalysisType: AnalysisType
  /** Maximum alt-text length */
  maxAltTextLength: number
  /** Maximum tag count */
  maxTagCount: number
  /** Cache TTL in milliseconds */
  cacheTtlMs: number
}

/**
 * Analysis type enum
 */
export type AnalysisType = 'description' | 'alt-text' | 'tags' | 'detailed'

/**
 * Validated input after security checks
 */
export interface ValidatedInput {
  /** Resolved real path */
  path: string
  /** File size in bytes */
  size: number
  /** Detected MIME type */
  mimeType: string
  /** Whether the image is animated (GIF) */
  isAnimated: boolean
}

/**
 * Detailed analysis result structure
 */
export interface DetailedAnalysisResult {
  category?: 'photo' | 'illustration' | 'screenshot' | 'diagram' | 'meme'
  subject?: {
    primary: string
    secondary?: string[]
  }
  action?: string
  context?: string
  emotion?: string
  accessibility?: {
    altText: string
    role: 'decorative' | 'informative' | 'functional'
  }
  technical?: {
    colors: string[]
    composition: string
    quality: string
  }
  tags?: string[]
  text?: string | null
}

/**
 * Analysis response metadata
 */
export interface AnalysisMetadata {
  processingTime: string
  cached: boolean
  contentType?: 'photo' | 'screenshot' | 'illustration' | 'text-heavy' | 'meme'
  isAnimated: boolean
  analyzedFrame?: 'first'
  confidence?: number
  schemaVersion: '1.0.0'
}

/**
 * Analysis response structure
 */
export interface AnalysisResponse {
  schemaVersion: '1.0.0'
  analysisType: AnalysisType | AnalysisType[]
  result: string | string[] | DetailedAnalysisResult | Record<string, unknown>
  metadata: AnalysisMetadata
  warnings?: string[]
  extractedText?: string | null
  qualityWarning?: string
}

/**
 * Cache entry for analysis results
 */
export interface CacheEntry {
  result: AnalysisResponse
  expires: number
}

/**
 * Analysis error codes
 */
export type AnalysisErrorCode =
  | 'IMAGE_NOT_FOUND'
  | 'IMAGE_INVALID_FORMAT'
  | 'IMAGE_TOO_LARGE'
  | 'IMAGE_EMPTY_FILE'
  | 'CONTENT_SAFETY_BLOCK'
  | 'RATE_LIMIT_EXCEEDED'
  | 'MALFORMED_RESPONSE'
  | 'FOCUS_ELEMENTS_NOT_FOUND'
  | 'ANALYSIS_TIMEOUT'
  | 'API_ERROR'
