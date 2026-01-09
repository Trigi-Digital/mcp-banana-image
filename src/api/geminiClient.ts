/**
 * Backward-compatible re-export from src/core/providers
 *
 * This file provides backward compatibility for existing code that imports
 * from src/api/geminiClient. All functionality is now implemented in
 * src/core/providers/gemini/gemini-client.ts
 *
 * @deprecated Import from 'src/core/providers' instead
 */

// Re-export types with old names as aliases
export {
  createGeminiClient,
  resetGeminiClient,
  type GenerationParams as GeminiApiParams,
  type GenerationResult as GeneratedImageResult,
  type ImageProvider as GeminiClient,
} from 'src/core/providers'

// Re-export metadata type for compatibility
export type { GenerationResult } from 'src/core/providers'

/**
 * Legacy metadata type for backward compatibility
 * @deprecated Use GenerationResult directly - metadata fields are now at top level
 */
export interface GeminiGenerationMetadata {
  model: string
  prompt: string
  mimeType: string
  timestamp: Date
  inputImageProvided: boolean
  modelVersion?: string
  responseId?: string
}
