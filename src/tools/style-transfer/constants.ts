/**
 * Style Transfer Tool Constants
 *
 * Constants for style aspects, preserve elements, and prompt templates.
 *
 * @module tools/style-transfer/constants
 */

import type { PreserveElement, StyleAspect, StyleStrengthRange } from './types'

/**
 * Supported style aspects for selective transfer
 */
export const STYLE_ASPECTS: readonly StyleAspect[] = [
  'color',
  'texture',
  'brushwork',
  'lighting',
  'composition',
  'mood',
] as const

/**
 * Supported elements to preserve from original
 */
export const PRESERVE_ELEMENTS: readonly PreserveElement[] = [
  'colors',
  'composition',
  'subject',
  'background',
  'lighting',
] as const

/**
 * Style aspect prompt additions
 */
export const STYLE_ASPECT_PROMPTS: Record<StyleAspect, string> = {
  color: 'Focus on transferring the color palette, saturation levels, and color harmonies.',
  texture: 'Emphasize the surface textures, patterns, and tactile qualities.',
  brushwork: 'Apply the brush stroke style, line quality, and mark-making techniques.',
  lighting: 'Transfer the lighting direction, intensity, shadows, and highlights.',
  composition: 'Adopt the compositional tendencies and spatial arrangements.',
  mood: 'Capture the emotional atmosphere and overall feeling.',
}

/**
 * Preserve element prompt additions
 */
export const PRESERVE_ELEMENT_PROMPTS: Record<PreserveElement, string> = {
  colors: 'Keep the original color palette unchanged.',
  composition: 'Maintain the original layout and arrangement.',
  subject: 'Preserve the main subject intact without alteration.',
  background: 'Keep the background elements as they are.',
  lighting: 'Retain the original lighting and shadows.',
}

/**
 * Style strength prompt templates
 */
export const STYLE_STRENGTH_PROMPTS: Record<StyleStrengthRange, string> = {
  subtle:
    'Apply a subtle hint of the reference style while preserving most of the original appearance. ' +
    'The style influence should be barely noticeable, like a gentle whisper of the artistic approach.',
  balanced:
    'Apply a balanced blend of the reference style and original appearance. ' +
    'Create a harmonious fusion where both styles are equally present.',
  prominent:
    'Apply the reference style prominently while maintaining content recognizability. ' +
    'The artistic style should be clearly visible and dominate the visual appearance.',
  complete:
    'Transform completely into the reference style, preserving only the essential content structure. ' +
    'The result should look like it was created entirely in the reference artistic style.',
}

/**
 * Style strength range mappings
 */
export const STYLE_STRENGTH_RANGES: Record<StyleStrengthRange, { min: number; max: number }> = {
  subtle: { min: 0.1, max: 0.3 },
  balanced: { min: 0.31, max: 0.6 },
  prominent: { min: 0.61, max: 0.85 },
  complete: { min: 0.86, max: 1.0 },
}

/**
 * Parameter aliases for snake_case to camelCase normalization
 */
export const PARAMETER_ALIASES: Record<string, string> = {
  reference_style_image: 'referenceStyleImage',
  reference_style_images: 'referenceStyleImages',
  content_description: 'contentDescription',
  content_image: 'contentImage',
  style_strength: 'styleStrength',
  preserve_elements: 'preserveElements',
  style_aspects: 'styleAspects',
  output_format: 'outputFormat',
  output_filename: 'outputFilename',
  aspect_ratio: 'aspectRatio',
  analyze_style_only: 'analyzeStyleOnly',
}

/**
 * Base style transfer prompt template
 */
export const STYLE_TRANSFER_PROMPT_TEMPLATE = `Transform the content to match the artistic style of the provided reference image.

{STRENGTH_CLAUSE}

{CONTENT_CLAUSE}

{STYLE_ASPECTS_CLAUSE}

{PRESERVE_ELEMENTS_CLAUSE}

Ensure the result:
- Captures the visual essence of the reference style
- Maintains coherent artistic consistency
- Produces a high-quality, professional result`

/**
 * Style analysis prompt template
 */
export const STYLE_ANALYSIS_PROMPT = `Analyze the artistic style of this reference image. Identify and describe:

1. Color Palette: List the dominant colors as hex codes
2. Textures: Describe the surface textures and patterns
3. Techniques: Identify artistic techniques (e.g., impasto, pointillism, smooth gradients)
4. Mood: Describe the emotional atmosphere
5. Complexity: Rate as low, medium, or high

Provide structured analysis that can guide style transfer.`
