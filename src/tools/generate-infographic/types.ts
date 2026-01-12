/**
 * Generate Infographic Tool Types
 *
 * Type definitions specific to the generate_infographic tool.
 *
 * @module tools/generate-infographic/types
 */

/**
 * Infographic style options
 */
export type InfographicStyle = 'minimal' | 'colorful' | 'corporate' | 'playful'

/**
 * Infographic layout options
 */
export type InfographicLayout = 'vertical' | 'horizontal' | 'grid' | 'timeline'

/**
 * Output format options
 */
export type OutputFormat = 'png' | 'jpeg' | 'webp'

/**
 * Aspect ratio options
 */
export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4'

/**
 * Performance guards for infographic generation
 */
export interface PerformanceGuards {
  /** Minimum content length */
  minContentLength: number
  /** Maximum content length */
  maxContentLength: number
  /** Maximum brand colors allowed */
  maxBrandColors: number
  /** Maximum icon hints allowed */
  maxIconHints: number
  /** API timeout in milliseconds */
  apiTimeout: number
  /** Supported output formats */
  supportedFormats: readonly OutputFormat[]
  /** Default style */
  defaultStyle: InfographicStyle
  /** Default layout */
  defaultLayout: InfographicLayout
  /** Default quality for JPEG/WebP */
  defaultQuality: number
  /** Default output format */
  defaultOutputFormat: OutputFormat
}

/**
 * Infographic response metadata
 */
export interface InfographicMetadata {
  processingTime: string
  style: InfographicStyle
  layout: InfographicLayout
  outputFormat: OutputFormat
  outputPath: string
  aspectRatio?: string
  warnings?: string[]
  schemaVersion: '1.0.0'
}

/**
 * Infographic response structure
 */
export interface InfographicResponse {
  schemaVersion: '1.0.0'
  success: boolean
  metadata: InfographicMetadata
  warnings?: string[]
}

/**
 * Infographic error codes
 */
export type InfographicErrorCode =
  | 'INFOGRAPHIC_CONTENT_TOO_SHORT'
  | 'INFOGRAPHIC_CONTENT_TOO_LONG'
  | 'INFOGRAPHIC_INVALID_STYLE'
  | 'INFOGRAPHIC_INVALID_LAYOUT'
  | 'INFOGRAPHIC_INVALID_BRAND_COLOR'
  | 'INFOGRAPHIC_API_ERROR'
  | 'INFOGRAPHIC_TIMEOUT'
  | 'INFOGRAPHIC_TEXT_ONLY_RESPONSE'
  | 'INFOGRAPHIC_RATE_LIMIT'
  | 'INFOGRAPHIC_CONTENT_BLOCKED'

/**
 * Layout-AspectRatio compatibility map
 */
export const LAYOUT_ASPECT_COMPAT: Record<InfographicLayout, AspectRatio[]> = {
  vertical: ['9:16', '3:4', '1:1'],
  horizontal: ['16:9', '4:3', '1:1'],
  grid: ['1:1', '4:3', '16:9'],
  timeline: ['16:9', '4:3'],
}
