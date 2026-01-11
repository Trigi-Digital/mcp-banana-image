/**
 * Remove Background Tool Types
 *
 * Type definitions specific to the remove_background tool.
 *
 * @module tools/remove-background/types
 */

/**
 * Performance guards for background removal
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
}

/**
 * Result of alpha channel verification
 */
export interface AlphaVerificationResult {
  /** Whether the image has an alpha channel */
  hasAlpha: boolean
  /** Whether the alpha channel has actual transparency (not all opaque) */
  hasTransparency: boolean
  /** Ratio of transparent pixels (0-1) */
  transparencyRatio: number
}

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
}
