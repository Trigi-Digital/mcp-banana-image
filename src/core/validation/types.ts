/**
 * Validation Module - Type Definitions
 *
 * Contains type definitions for input validation functions.
 */

/**
 * Supported MIME types for image validation
 */
export const SUPPORTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
] as const

export type SupportedMimeType = (typeof SUPPORTED_MIME_TYPES)[number]

/**
 * Supported file extensions for image validation
 */
export const SUPPORTED_IMAGE_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
] as const

export type SupportedImageExtension = (typeof SUPPORTED_IMAGE_EXTENSIONS)[number]

/**
 * Validation limits configuration
 */
export interface ValidationLimits {
  /** Minimum prompt length (default: 1) */
  promptMinLength: number
  /** Maximum prompt length (default: 4000) */
  promptMaxLength: number
  /** Maximum image size in bytes (default: 10MB) */
  maxImageSize: number
  /** Minimum quality value (default: 1) */
  qualityMin: number
  /** Maximum quality value (default: 100) */
  qualityMax: number
}

/**
 * Default validation limits
 */
export const DEFAULT_VALIDATION_LIMITS: ValidationLimits = {
  promptMinLength: 1,
  promptMaxLength: 4000,
  maxImageSize: 10 * 1024 * 1024, // 10MB
  qualityMin: 1,
  qualityMax: 100,
}
