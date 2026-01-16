/**
 * ImageProvider Contract Interface
 *
 * Defines the contract for image generation providers.
 * All provider implementations must adhere to this interface.
 */

import type { Result } from 'src/shared/result-types'
import type { GeminiAPIError, NetworkError } from 'src/shared/result-types'

/**
 * Parameters for image generation
 */
export interface GenerationParams {
  /** The prompt describing the image to generate */
  prompt: string
  /** Optional base64-encoded input image for editing/transformation */
  inputImage?: string
  /** Aspect ratio of the generated image (e.g., '16:9', '1:1') */
  aspectRatio?: string
  /** Size of the generated image (e.g., '1024x1024') */
  imageSize?: string
  /** Whether to use Google Search for context grounding */
  useGoogleSearch?: boolean
}

/**
 * Metadata about the generated image
 */
export interface GenerationMetadata {
  /** Model used for generation */
  model: string
  /** Original prompt used */
  prompt: string
  /** Timestamp of generation */
  timestamp: Date
  /** Whether an input image was provided */
  inputImageProvided: boolean
  /** Model version (if available) */
  modelVersion?: string
  /** Response ID from API (if available) */
  responseId?: string
}

/**
 * Result of successful image generation
 */
export interface GenerationResult {
  /** Generated image data as Buffer */
  imageData: Buffer
  /** MIME type of the generated image */
  mimeType: string
  /** Generation metadata */
  metadata: GenerationMetadata
}

/**
 * ImageProvider contract interface
 *
 * All image generation providers must implement this interface.
 * This enables provider abstraction and easy swapping between implementations.
 */
export interface ImageProvider {
  /**
   * Generate an image based on the provided parameters
   *
   * @param params - Generation parameters including prompt and optional settings
   * @param correlationId - Optional correlation ID for request tracing
   * @returns Result containing the generated image or an error
   */
  generateImage(
    params: GenerationParams,
    correlationId?: string
  ): Promise<Result<GenerationResult, GeminiAPIError | NetworkError>>
}

/**
 * Type guard to check if an object implements ImageProvider interface
 */
export function isImageProvider(obj: unknown): obj is ImageProvider {
  if (!obj || typeof obj !== 'object') {
    return false
  }
  const provider = obj as Record<string, unknown>
  return typeof provider['generateImage'] === 'function'
}

/**
 * Type guard to check if an object is a valid GenerationParams
 */
export function isGenerationParams(obj: unknown): obj is GenerationParams {
  if (!obj || typeof obj !== 'object') {
    return false
  }
  const params = obj as Record<string, unknown>
  return typeof params['prompt'] === 'string' && params['prompt'].length > 0
}

/**
 * Type guard to check if an object is a valid GenerationResult
 */
export function isGenerationResult(obj: unknown): obj is GenerationResult {
  if (!obj || typeof obj !== 'object') {
    return false
  }
  const result = obj as Record<string, unknown>
  return (
    Buffer.isBuffer(result['imageData']) &&
    typeof result['mimeType'] === 'string' &&
    result['metadata'] !== null &&
    typeof result['metadata'] === 'object'
  )
}
