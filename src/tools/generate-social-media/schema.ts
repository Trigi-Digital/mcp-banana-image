/**
 * Zod Schema for Generate Social Media Tool
 *
 * Provides schema validation for generate_social_media tool parameters.
 * Supports social media content generation with platform-specific aspect ratios,
 * styles, content types, and text position for overlay space.
 *
 * @module tools/generate-social-media/schema
 */

import { z } from 'zod'
import type { PlatformSettings, SocialMediaPlatform } from './types'

/**
 * Supported social media platforms (9 platforms)
 */
export const SOCIAL_MEDIA_PLATFORMS = [
  'instagram-post',
  'instagram-story',
  'instagram-reel',
  'tiktok',
  'youtube-thumbnail',
  'twitter',
  'linkedin',
  'facebook-post',
  'pinterest',
] as const

/**
 * Platform alias normalization map
 * All aliases are lowercase for consistent matching
 */
export const PLATFORM_ALIASES: Record<string, SocialMediaPlatform> = {
  // Instagram
  ig: 'instagram-post',
  insta: 'instagram-post',
  instagram: 'instagram-post',
  'ig-story': 'instagram-story',
  'insta-story': 'instagram-story',
  story: 'instagram-story',
  stories: 'instagram-story',
  'ig-reel': 'instagram-reel',
  'insta-reel': 'instagram-reel',
  reel: 'instagram-reel',
  reels: 'instagram-reel',
  // Facebook
  fb: 'facebook-post',
  facebook: 'facebook-post',
  // YouTube
  yt: 'youtube-thumbnail',
  youtube: 'youtube-thumbnail',
  'yt-thumb': 'youtube-thumbnail',
  thumbnail: 'youtube-thumbnail',
  // TikTok
  tt: 'tiktok',
  tok: 'tiktok',
  // LinkedIn
  li: 'linkedin',
  linked: 'linkedin',
  // Twitter/X
  tw: 'twitter',
  x: 'twitter',
  // Pinterest
  pin: 'pinterest',
  pins: 'pinterest',
}

/**
 * Visual styles for social media content
 */
export const SOCIAL_MEDIA_STYLES = [
  'vibrant',
  'minimal',
  'professional',
  'playful',
  'bold',
] as const

/**
 * Content types for social media (7 types including event)
 */
export const SOCIAL_MEDIA_CONTENT_TYPES = [
  'announcement',
  'promotion',
  'quote',
  'behind-the-scenes',
  'tutorial',
  'product-showcase',
  'event',
] as const

/**
 * Text position options for overlay space reservation
 */
export const TEXT_POSITIONS = ['top', 'bottom', 'left', 'right', 'center'] as const

/**
 * Supported output formats
 */
export const OUTPUT_FORMATS = ['png', 'jpeg', 'webp'] as const

/**
 * Platform-specific settings map (O(1) lookup)
 */
export const PLATFORM_SETTINGS: Record<SocialMediaPlatform, PlatformSettings> = {
  'instagram-post': {
    aspectRatio: '1:1',
    style: 'visually striking',
    promptAdditions: ['Vibrant colors', 'Eye-catching for feed scrolling', 'Instagram aesthetic'],
  },
  'instagram-story': {
    aspectRatio: '9:16',
    style: 'vertical format',
    promptAdditions: ['Vertical layout', 'Key content in center safe zone', 'Story format'],
  },
  'instagram-reel': {
    aspectRatio: '9:16',
    style: 'video thumbnail',
    promptAdditions: ['Vertical format', 'Bold and dynamic', 'Reel cover aesthetic'],
  },
  tiktok: {
    aspectRatio: '9:16',
    style: 'trendy and dynamic',
    promptAdditions: ['Vertical format', 'Gen-Z aesthetic', 'Trending visual style'],
  },
  'youtube-thumbnail': {
    aspectRatio: '16:9',
    style: 'clickbait friendly',
    promptAdditions: ['Bold text space on right', 'High contrast', 'Thumbnail optimized'],
  },
  twitter: {
    aspectRatio: '16:9',
    style: 'professional',
    promptAdditions: [
      'Clean horizontal layout',
      'Text-friendly composition',
      'Twitter card format',
    ],
  },
  linkedin: {
    aspectRatio: '1.91:1',
    style: 'professional and polished',
    promptAdditions: ['Business professional', 'Corporate aesthetic', 'LinkedIn optimized'],
  },
  'facebook-post': {
    aspectRatio: '1.91:1',
    style: 'engaging',
    promptAdditions: ['Shareable content', 'Facebook feed optimized', 'Engaging composition'],
  },
  pinterest: {
    aspectRatio: '2:3',
    style: 'vertical and inspiring',
    promptAdditions: [
      'Tall vertical format',
      'Pinterest aesthetic',
      'Inspirational and save-worthy',
    ],
  },
}

/**
 * Generate Social Media Tool Schema
 *
 * Validates all parameters for the generate_social_media tool.
 * Required: content, platform
 * Optional: style, contentType, textPosition, outputFormat, outputFilename
 */
export const generateSocialMediaSchema = z.object({
  /** Description of the content to generate (1-2000 characters) */
  content: z
    .string({
      message:
        'Social media generation failed: content is required. Provide a description of the social media content you want to create.',
    })
    .min(
      1,
      'Social media generation failed: content cannot be empty. Provide a description of the social media content you want to create.'
    )
    .max(
      2000,
      'Social media generation failed: content exceeds 2000 character limit. Shorten the description to 2000 characters or less.'
    ),

  /** Target platform (or platform alias) */
  platform: z
    .string({
      message:
        'Social media generation failed: platform is required. Specify the target platform (e.g., instagram-post, tiktok, youtube-thumbnail).',
    })
    .min(
      1,
      'Social media generation failed: platform cannot be empty. Specify the target platform (e.g., instagram-post, tiktok, youtube-thumbnail).'
    ),

  /** Visual style preference (optional, platform-based default) */
  style: z.enum(SOCIAL_MEDIA_STYLES).optional(),

  /** Content type for layout optimization (optional) */
  contentType: z.enum(SOCIAL_MEDIA_CONTENT_TYPES).optional(),

  /** Text overlay position for safe zone (optional) */
  textPosition: z.enum(TEXT_POSITIONS).optional(),

  /** Output format (default: 'png') */
  outputFormat: z.enum(OUTPUT_FORMATS).default('png'),

  /** Custom output filename (without extension, platform suffix added automatically) */
  outputFilename: z.string().optional(),
})

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type GenerateSocialMediaInput = z.infer<typeof generateSocialMediaSchema>

/**
 * Type for raw input before validation (all optional except content and platform)
 */
export type GenerateSocialMediaRawInput = z.input<typeof generateSocialMediaSchema>
