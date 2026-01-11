/**
 * Generate Social Media Tool Types
 *
 * Type definitions specific to the generate_social_media tool.
 *
 * @module tools/generate-social-media/types
 */

import type {
  SOCIAL_MEDIA_CONTENT_TYPES,
  SOCIAL_MEDIA_PLATFORMS,
  SOCIAL_MEDIA_STYLES,
  TEXT_POSITIONS,
} from './schema'

/**
 * Social media platform type
 */
export type SocialMediaPlatform = (typeof SOCIAL_MEDIA_PLATFORMS)[number]

/**
 * Social media style type
 */
export type SocialMediaStyle = (typeof SOCIAL_MEDIA_STYLES)[number]

/**
 * Content type for social media
 */
export type SocialMediaContentType = (typeof SOCIAL_MEDIA_CONTENT_TYPES)[number]

/**
 * Text position for overlay space reservation
 */
export type TextPosition = (typeof TEXT_POSITIONS)[number]

/**
 * Platform-specific settings configuration
 */
export interface PlatformSettings {
  /** Aspect ratio for the platform */
  aspectRatio: string
  /** Default style description for the platform */
  style: string
  /** Prompt additions specific to the platform */
  promptAdditions: string[]
}
