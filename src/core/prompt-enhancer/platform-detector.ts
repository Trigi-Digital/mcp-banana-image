/**
 * Platform Detector
 *
 * Detects social media platforms from prompt content and provides
 * optimal aspect ratios and style suggestions.
 */

import type { PlatformDetectionResult } from './types'

/**
 * Platform detection patterns and their optimal settings
 */
const PLATFORM_PATTERNS: ReadonlyArray<{
  pattern: RegExp
  platform: string
  aspectRatio: string
  styleSuggestion: string
}> = [
  {
    pattern: /\binstagram\s*(?:post|photo|image|pic)\b/i,
    platform: 'instagram-post',
    aspectRatio: '1:1',
    styleSuggestion: 'Vibrant, engaging, lifestyle-focused with high saturation',
  },
  {
    pattern: /\binstagram\s*(?:story|stories|reel|reels)\b/i,
    platform: 'instagram-story',
    aspectRatio: '9:16',
    styleSuggestion: 'Bold, mobile-optimized, vertical composition',
  },
  {
    pattern: /\binstagram\b/i,
    platform: 'instagram',
    aspectRatio: '4:5',
    styleSuggestion: 'Vibrant, engaging, lifestyle-focused',
  },
  {
    pattern: /\blinkedin\b/i,
    platform: 'linkedin',
    aspectRatio: '1.91:1',
    styleSuggestion: 'Professional, clean, business-appropriate',
  },
  {
    pattern: /\b(?:twitter|x\.com|tweet)\b/i,
    platform: 'twitter',
    aspectRatio: '16:9',
    styleSuggestion: 'Eye-catching, shareable, concise messaging',
  },
  {
    pattern: /\bpinterest\b/i,
    platform: 'pinterest',
    aspectRatio: '2:3',
    styleSuggestion: 'Inspirational, detailed, vertical orientation',
  },
  {
    pattern: /\btiktok\b/i,
    platform: 'tiktok',
    aspectRatio: '9:16',
    styleSuggestion: 'Dynamic, youth-oriented, mobile-first',
  },
  {
    pattern: /\bfacebook\b/i,
    platform: 'facebook',
    aspectRatio: '1.91:1',
    styleSuggestion: 'Social, engaging, community-focused',
  },
  {
    pattern: /\byoutube\s*(?:thumbnail|cover)\b/i,
    platform: 'youtube-thumbnail',
    aspectRatio: '16:9',
    styleSuggestion: 'Bold text-friendly, high contrast, attention-grabbing',
  },
]

/**
 * Detect platform from prompt content
 *
 * @param prompt - User prompt to analyze for platform mentions
 * @returns Platform detection result or undefined if no platform detected
 */
export function detectPlatform(prompt: string): PlatformDetectionResult | undefined {
  for (const config of PLATFORM_PATTERNS) {
    if (config.pattern.test(prompt)) {
      return {
        platform: config.platform,
        aspectRatio: config.aspectRatio,
        styleSuggestion: config.styleSuggestion,
      }
    }
  }
  return undefined
}
