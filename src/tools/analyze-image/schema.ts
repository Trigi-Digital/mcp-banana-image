/**
 * Zod Schema for Analyze Image Tool
 *
 * Provides schema validation for analyze_image tool parameters.
 * Supports multiple analysis types: description, alt-text, tags, detailed.
 *
 * @module tools/analyze-image/schema
 */

import { z } from 'zod'
import type { PerformanceGuards } from './types'

/**
 * Performance guards constants
 */
export const PERFORMANCE_GUARDS: PerformanceGuards = {
  maxInputSize: 10 * 1024 * 1024, // 10MB per FR52
  apiTimeout: 30000, // 30 seconds
  maxDimensions: 4096, // Resize if larger
  supportedFormats: ['jpeg', 'jpg', 'png', 'webp', 'gif', 'heic', 'heif'] as const,
  defaultAnalysisType: 'description' as const,
  maxAltTextLength: 125,
  maxTagCount: 20,
  cacheTtlMs: 60 * 60 * 1000, // 1 hour
}

/**
 * Analysis type enum
 */
const analysisTypeEnum = z.enum(['description', 'alt-text', 'tags', 'detailed'])

/**
 * Model selection enum
 */
const modelEnum = z.enum(['gemini-3-flash-preview', 'gemini-3-pro-preview'])

/**
 * Analyze Image Tool Schema
 *
 * Validates all parameters for the analyze_image tool.
 * Required: imagePath
 * Optional: analysisType, analysisTypes, extractText, focusOn, outputFilename,
 *           includeModeration, model, context, skipCache, timeout
 */
export const analyzeImageSchema = z.object({
  /** Path to input image (required) */
  imagePath: z
    .string({
      message:
        'Image analysis failed: imagePath is required. ' +
        'Provide the path to an image file (JPEG, PNG, WebP, GIF, HEIC, HEIF).',
    })
    .min(
      1,
      'Image analysis failed: imagePath cannot be empty. ' +
        'Provide the path to an image file (JPEG, PNG, WebP, GIF, HEIC, HEIF).'
    ),

  /** Type of analysis to perform */
  analysisType: analysisTypeEnum.default('description'),

  /** Multiple analysis types in single call (SCAMPER: Combine) */
  analysisTypes: z.array(analysisTypeEnum).optional(),

  /** Whether to extract/OCR visible text */
  extractText: z.boolean().default(false),

  /** Specific aspect to focus on (max 100 chars) */
  focusOn: z.string().max(100).optional(),

  /** Custom output filename for JSON results */
  outputFilename: z.string().optional(),

  /** Enable content safety/NSFW check */
  includeModeration: z.boolean().default(false),

  /** Model to use for analysis */
  model: modelEnum.default('gemini-3-flash-preview'),

  /** Additional context for analysis (max 500 chars) */
  context: z.string().max(500).optional(),

  /** Force fresh analysis, skip cache */
  skipCache: z.boolean().default(false),

  /** Request timeout in ms (5000-120000) */
  timeout: z.number().min(5000).max(120000).default(30000),
})

/**
 * TypeScript type inferred from schema (with defaults applied)
 */
export type AnalyzeImageInput = z.infer<typeof analyzeImageSchema>

/**
 * Type for raw input before validation
 */
export type AnalyzeImageRawInput = z.input<typeof analyzeImageSchema>
