/**
 * Zod Schema for Generate Image Tool
 *
 * Provides schema validation for generate_image tool parameters.
 * Includes default values for optional parameters per AC3.
 */

import { z } from 'zod'

import { RESIZE_FIT_MODES } from 'src/core/image-processor'

/**
 * Supported aspect ratios for image generation
 */
export const ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
] as const

/**
 * Supported output formats
 */
export const OUTPUT_FORMATS = ['png', 'jpeg', 'webp', 'avif'] as const

/**
 * Supported MIME types for input images
 */
export const INPUT_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
] as const

/**
 * Supported compression presets
 */
export const COMPRESSION_PRESETS = ['lossless', 'high', 'balanced', 'maximum'] as const

/**
 * Supported image sizes
 */
export const IMAGE_SIZES = ['2K', '4K'] as const

/**
 * Supported style presets for image generation
 */
export const STYLE_PRESETS = [
  'photorealistic',
  'illustration',
  '3d-render',
  'anime',
  'watercolor',
  'oil-painting',
  'sketch',
  'pixel-art',
] as const

/**
 * Generate Image Tool Schema
 *
 * Validates all parameters for the generate_image tool.
 * Default values applied per AC3:
 * - outputFormat: 'png'
 * - aspectRatio: '1:1'
 */
export const generateImageSchema = z
  .object({
    /** Prompt for image generation (1-4000 characters) */
    prompt: z
      .string({
        error:
          'Prompt validation failed: prompt is required. Provide a descriptive prompt for image generation.',
      })
      .min(
        1,
        'Prompt validation failed: prompt cannot be empty. Provide a descriptive prompt for image generation.'
      )
      .max(
        4000,
        'Prompt validation failed: prompt exceeds 4000 character limit. Shorten your prompt to 4000 characters or less.'
      ),

    /** Optional file name for output (without extension) */
    fileName: z.string().optional(),

    /** Path to input image for image-to-image generation */
    inputImagePath: z.string().optional(),

    /** Base64-encoded input image data */
    inputImage: z.string().optional(),

    /** MIME type of input image */
    inputImageMimeType: z.enum(INPUT_IMAGE_MIME_TYPES).optional(),

    /** Enable multi-image blending */
    blendImages: z.boolean().optional(),

    /** Maintain character consistency across generations */
    maintainCharacterConsistency: z.boolean().optional(),

    /** Use real-world knowledge for context */
    useWorldKnowledge: z.boolean().optional(),

    /** Enable Google Search grounding */
    useGoogleSearch: z.boolean().optional(),

    /** Aspect ratio for generated image (default: '1:1') */
    aspectRatio: z.enum(ASPECT_RATIOS).default('1:1'),

    /** Image resolution */
    imageSize: z.enum(IMAGE_SIZES).optional(),

    /** Intended purpose for the image */
    purpose: z.string().optional(),

    /** Style preset for image generation (affects prompt enhancement) */
    style: z.enum(STYLE_PRESETS).optional(),

    /** Skip automatic prompt enhancement */
    skipPromptEnhancement: z.boolean().optional(),

    /** Include enhanced prompt in response */
    showEnhancedPrompt: z.boolean().optional(),

    /** Output format (default: 'png') */
    outputFormat: z.enum(OUTPUT_FORMATS).default('png'),

    /** Compression preset */
    compressionPreset: z.enum(COMPRESSION_PRESETS).optional(),

    /** Custom quality value (1-100, overrides compressionPreset) */
    quality: z
      .number()
      .int(
        'Quality validation failed: must be an integer. Provide a whole number between 1 and 100.'
      )
      .min(1, 'Quality validation failed: minimum value is 1. Use a value between 1 and 100.')
      .max(100, 'Quality validation failed: maximum value is 100. Use a value between 1 and 100.')
      .optional(),

    /** Remove metadata from output image */
    stripMetadata: z.boolean().default(true),

    /** Target width in pixels for final output (1-16384) */
    targetWidth: z
      .number()
      .int('targetWidth validation failed: must be an integer.')
      .min(1, 'targetWidth validation failed: minimum is 1 pixel.')
      .max(16384, 'targetWidth validation failed: maximum is 16384 pixels.')
      .optional(),

    /** Target height in pixels for final output (1-16384) */
    targetHeight: z
      .number()
      .int('targetHeight validation failed: must be an integer.')
      .min(1, 'targetHeight validation failed: minimum is 1 pixel.')
      .max(16384, 'targetHeight validation failed: maximum is 16384 pixels.')
      .optional(),

    /** Resize fit mode (default: 'contain') */
    resizeFit: z
      .enum(RESIZE_FIT_MODES, {
        error: 'resizeFit validation failed: must be cover, contain, fill, inside, or outside.',
      })
      .optional(),

    /** Background color for letterboxing (hex: #RRGGBB or #RRGGBBAA) */
    resizeBackground: z
      .string()
      .regex(
        /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/,
        'resizeBackground validation failed: must be hex color (e.g., #FFFFFF).'
      )
      .optional(),
  })
  .refine((data) => !(data.quality !== undefined && data.compressionPreset === 'lossless'), {
    message:
      'Parameter validation failed: cannot specify custom quality with lossless compression. Remove quality parameter or use a different compression preset.',
    path: ['quality'],
  })
  .refine((data) => !(data.outputFormat === 'jpeg' && data.compressionPreset === 'lossless'), {
    message:
      'Parameter validation failed: JPEG format does not support lossless compression. Use PNG or WebP for lossless output, or choose a different preset for JPEG.',
    path: ['compressionPreset'],
  })

/**
 * TypeScript type inferred from schema
 */
export type GenerateImageInput = z.infer<typeof generateImageSchema>

/**
 * Type for raw input before validation (all optional except prompt)
 */
export type GenerateImageRawInput = z.input<typeof generateImageSchema>
