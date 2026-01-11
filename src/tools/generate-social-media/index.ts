/**
 * Generate Social Media Tool
 *
 * This module contains the tool definition exports for generate_social_media.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/generate-social-media
 */

// Export schema and types for use by other modules
export {
  generateSocialMediaSchema,
  type GenerateSocialMediaInput,
  type GenerateSocialMediaRawInput,
} from './schema'
export {
  SOCIAL_MEDIA_PLATFORMS,
  PLATFORM_ALIASES,
  SOCIAL_MEDIA_STYLES,
  SOCIAL_MEDIA_CONTENT_TYPES,
  TEXT_POSITIONS,
  OUTPUT_FORMATS,
  PLATFORM_SETTINGS,
} from './schema'

// Export handler and dependencies
export {
  handleGenerateSocialMedia,
  createDefaultDeps,
  normalizePlatformAlias,
  getPlatformSettings,
  getStylePromptEnhancements,
  getContentTypePromptEnhancements,
  getTextPositionPrompt,
  type GenerateSocialMediaDeps,
} from './handler'

// Export tool-specific types
export type {
  SocialMediaPlatform,
  SocialMediaStyle,
  SocialMediaContentType,
  TextPosition,
  PlatformSettings,
} from './types'
