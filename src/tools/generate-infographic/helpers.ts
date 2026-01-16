/**
 * Generate Infographic Tool Helpers
 *
 * Pure helper functions for infographic generation.
 * Keeps handler.ts under 500 lines as per file size limits.
 *
 * @module tools/generate-infographic/helpers
 */

import { sanitizePrompt } from 'src/shared/security'
import type { InfographicLayout, InfographicStyle } from './types'

/**
 * Parameter alias normalization map for snake_case to camelCase
 */
export const PARAMETER_ALIASES: Record<string, string> = {
  output_format: 'outputFormat',
  output_filename: 'outputFilename',
  brand_colors: 'brandColors',
  brand_font: 'brandFont',
  aspect_ratio: 'aspectRatio',
  icon_hints: 'iconHints',
}

/**
 * Style-specific prompt templates
 */
export const STYLE_PROMPTS: Record<InfographicStyle, string> = {
  minimal: `Create a minimalist infographic with:
- Clean white/light background
- Simple flat icons
- Plenty of white space
- Subtle color accents
- Modern sans-serif typography
- Minimal decoration`,

  colorful: `Create a vibrant, colorful infographic with:
- Bold, saturated colors
- Playful icons and illustrations
- Dynamic visual elements
- Eye-catching gradients
- Fun, engaging typography
- Rich visual decoration`,

  corporate: `Create a professional corporate infographic with:
- Business-appropriate color palette (blues, grays)
- Clean, structured layout
- Professional icons
- Clear data hierarchy
- Serif or clean sans-serif fonts
- Formal presentation style`,

  playful: `Create a fun, playful infographic with:
- Warm, friendly colors
- Hand-drawn style icons
- Rounded shapes and elements
- Casual, approachable typography
- Whimsical illustrations
- Engaging visual storytelling`,
}

/**
 * Layout-specific prompt templates
 */
export const LAYOUT_PROMPTS: Record<InfographicLayout, string> = {
  vertical: `Arrange content in a vertical flow from top to bottom.
Use clear sections separated by visual dividers.
Place title at top, main content in middle, conclusion at bottom.`,

  horizontal: `Arrange content in a horizontal flow from left to right.
Use columns or horizontal sections.
Suitable for timeline-like progression or comparison.`,

  grid: `Arrange content in a grid layout.
Use equal-sized cells for consistent visual balance.
Great for listing items, features, or comparing multiple elements.`,

  timeline: `Arrange content as a timeline visualization.
Show progression, steps, or chronological sequence.
Include connecting lines or arrows between points.`,
}

/**
 * Normalizes parameter aliases to canonical names
 */
export function normalizeParams(params: Record<string, unknown>): Record<string, unknown> {
  const normalized: Record<string, unknown> = { ...params }

  for (const [alias, canonical] of Object.entries(PARAMETER_ALIASES)) {
    if (alias in normalized && !(canonical in normalized)) {
      normalized[canonical] = normalized[alias]
      delete normalized[alias]
    }
  }

  return normalized
}

/**
 * Content type detection for prompt optimization
 */
export type ContentType = 'comparison' | 'timeline' | 'data-driven' | 'steps' | 'general'

/**
 * Detects content type from description for better prompt construction
 */
export function detectContentType(content: string): ContentType {
  const lowerContent = content.toLowerCase()

  // Check for comparison patterns
  if (
    lowerContent.includes(' vs ') ||
    lowerContent.includes(' versus ') ||
    lowerContent.includes('compare') ||
    lowerContent.includes('comparison') ||
    lowerContent.includes('difference')
  ) {
    return 'comparison'
  }

  // Check for timeline patterns
  if (
    lowerContent.includes('timeline') ||
    lowerContent.includes('history') ||
    lowerContent.includes('evolution') ||
    lowerContent.includes('over time') ||
    lowerContent.includes('chronolog')
  ) {
    return 'timeline'
  }

  // Check for data-driven patterns
  if (
    lowerContent.includes('statistics') ||
    lowerContent.includes('percentage') ||
    lowerContent.includes('data') ||
    lowerContent.includes('numbers') ||
    lowerContent.includes('metrics') ||
    /%/.test(content)
  ) {
    return 'data-driven'
  }

  // Check for steps/process patterns
  if (
    lowerContent.includes('steps') ||
    lowerContent.includes('process') ||
    lowerContent.includes('how to') ||
    lowerContent.includes('guide') ||
    lowerContent.includes('tutorial')
  ) {
    return 'steps'
  }

  return 'general'
}

/**
 * Content type specific prompt additions
 */
const CONTENT_TYPE_PROMPTS: Record<ContentType, string> = {
  comparison: `
Focus on visual comparison elements:
- Use side-by-side or opposing layouts
- Highlight differences with contrasting colors
- Include comparison indicators (checkmarks, X marks, arrows)`,

  timeline: `
Emphasize chronological flow:
- Include clear date/time markers
- Use connecting lines or arrows between events
- Show progression from past to present/future`,

  'data-driven': `
Visualize the data clearly:
- Use charts, graphs, or visual representations of numbers
- Make percentages and statistics visually prominent
- Include legends or keys for data interpretation`,

  steps: `
Show clear progression:
- Number each step clearly
- Use arrows or flow indicators between steps
- Make the sequence obvious and easy to follow`,

  general: '',
}

/**
 * Checks if content is text-heavy (for warning inclusion AC-17)
 */
export function isTextHeavyContent(content: string): boolean {
  // Count word density - if content has many words relative to length, it's text-heavy
  const words = content.split(/\s+/).filter((w) => w.length > 0)
  return words.length > 50 || content.length > 500
}

/**
 * Builds the infographic prompt based on all parameters
 */
export function buildInfographicPrompt(
  content: string,
  style: InfographicStyle,
  layout: InfographicLayout,
  options: {
    brandColors?: string[]
    brandFont?: string
    aspectRatio?: string
    iconHints?: string[]
  }
): string {
  const stylePrompt = STYLE_PROMPTS[style]
  const layoutPrompt = LAYOUT_PROMPTS[layout]
  const contentType = detectContentType(content)
  const contentTypePrompt = CONTENT_TYPE_PROMPTS[contentType]

  // Sanitize user-controlled content
  const sanitizedContent = sanitizePrompt(content)

  let prompt = `Create a professional infographic image.

${stylePrompt}

${layoutPrompt}

Content to visualize:
${sanitizedContent}
${contentTypePrompt}`

  // Add brand colors if provided
  if (options.brandColors && options.brandColors.length > 0) {
    prompt += `\n\nUse these brand colors: ${options.brandColors.join(', ')}`
  }

  // Add brand font description if provided (sanitize for injection)
  if (options.brandFont) {
    const sanitizedFont = sanitizePrompt(options.brandFont)
    prompt += `\n\nUse typography style similar to: ${sanitizedFont}`
  }

  // Add icon hints if provided
  if (options.iconHints && options.iconHints.length > 0) {
    // Sanitize each icon hint
    const sanitizedHints = options.iconHints.map((hint) => sanitizePrompt(hint))
    prompt += `\n\nInclude icons representing: ${sanitizedHints.join(', ')}`
  }

  // Add aspect ratio if provided
  if (options.aspectRatio) {
    prompt += `\n\nAspect ratio: ${options.aspectRatio}`
  }

  // Add general requirements
  prompt += `

Requirements:
- Create a single cohesive infographic image
- Include clear visual hierarchy
- Use icons and illustrations to represent concepts
- Make text readable and well-organized
- Ensure professional quality output`

  // Final sanitization for defense in depth (5/5 CONSENSUS)
  return sanitizePrompt(prompt)
}

/**
 * Generates a unique output filename
 */
export function generateOutputFilename(outputFormat: string): string {
  const timestamp = Date.now()
  const randomSuffix = crypto.randomUUID().slice(0, 8)
  return `infographic-${timestamp}-${randomSuffix}.${outputFormat}`
}

/**
 * Analyzes text-only API response for actionable error handling (AC-12)
 */
export function analyzeTextOnlyResponse(responseText: string | undefined): {
  isTextOnly: boolean
  reason: string
  retryable: boolean
} {
  if (!responseText) {
    return { isTextOnly: false, reason: '', retryable: false }
  }

  const lowerText = responseText.toLowerCase()

  // Content policy refusal
  if (
    lowerText.includes('cannot') ||
    lowerText.includes('unable to') ||
    lowerText.includes('policy') ||
    lowerText.includes('inappropriate') ||
    lowerText.includes('not allowed')
  ) {
    return {
      isTextOnly: true,
      reason: 'Content policy restriction',
      retryable: false,
    }
  }

  // Technical refusal
  if (lowerText.includes('error') || lowerText.includes('failed')) {
    return {
      isTextOnly: true,
      reason: 'Technical error',
      retryable: true,
    }
  }

  return { isTextOnly: false, reason: '', retryable: false }
}

/**
 * Creates timeout promise for race pattern (AC-13)
 */
export function rejectAfter<T>(ms: number, error: Error): Promise<T> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(error), ms)
  })
}
