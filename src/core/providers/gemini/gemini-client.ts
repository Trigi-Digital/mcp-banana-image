/**
 * Gemini API client for image generation
 *
 * Implements ImageProvider contract for Gemini AI image generation.
 * Supports text-to-image and image editing with automatic retry handling.
 */

import { GoogleGenAI } from '@google/genai'
import type { GenerationParams, GenerationResult, ImageProvider } from 'src/core/contracts'
import type { Config } from 'src/shared/config'
import type { Logger } from 'src/shared/logger'
import { createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import { Err, GeminiAPIError, NetworkError, Ok } from 'src/shared/result-types'
import { DEFAULT_RETRY_CONFIG, type RetryConfig, withRetry } from './retry-handler'

/**
 * Simplified Gemini API response types
 */
interface ContentPart {
  inlineData?: {
    data: string
    mimeType: string
  }
  text?: string
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: ContentPart[]
    }
    finishReason?: string
  }>
  modelVersion?: string
  responseId?: string
}

interface GeminiClientInstance {
  models: {
    generateContent(params: {
      model: string
      contents: unknown[] | string
      systemInstruction?: string
      generationConfig?: {
        [key: string]: unknown
      }
      config?: {
        imageConfig?: {
          aspectRatio?: string
        }
        responseModalities?: string[]
      }
      tools?: Array<{ googleSearch: Record<string, never> }>
    }): Promise<unknown>
  }
}

interface ErrorWithCode extends Error {
  code?: string
}

/**
 * Safely analyze response structure for debugging (removes sensitive data)
 */
function analyzeResponseStructure(obj: unknown): Record<string, unknown> {
  if (!obj || typeof obj !== 'object') {
    return { type: typeof obj, value: obj }
  }

  const seen = new WeakSet()

  const sanitize = (value: unknown, depth = 0): unknown => {
    if (depth > 3) return '[max depth]'

    if (value === null || value === undefined) return value
    if (typeof value !== 'object')
      return typeof value === 'string' && value.length > 100
        ? `[string length: ${value.length}]`
        : value

    if (seen.has(value)) return '[circular]'
    seen.add(value)

    if (Array.isArray(value)) {
      return value.slice(0, 3).map((v) => sanitize(v, depth + 1))
    }

    const record = value as Record<string, unknown>
    const result: Record<string, unknown> = {}

    for (const [key, val] of Object.entries(record)) {
      if (/apikey|token|secret|password|credential/i.test(key)) {
        result[key] = '[REDACTED]'
      } else if (key === 'data' && typeof val === 'string' && val.length > 100) {
        result[key] = `[base64 data, length: ${val.length}]`
      } else {
        result[key] = sanitize(val, depth + 1)
      }
    }

    return result
  }

  return sanitize(obj) as Record<string, unknown>
}

/**
 * Type guard for Gemini response validation
 */
function isGeminiResponse(obj: unknown): obj is GeminiResponse {
  if (!obj || typeof obj !== 'object') return false
  const response = obj as Record<string, unknown>

  if ('response' in response && response['response'] && typeof response['response'] === 'object') {
    const innerResponse = response['response'] as Record<string, unknown>
    return 'candidates' in innerResponse && Array.isArray(innerResponse['candidates'])
  }

  return 'candidates' in response && Array.isArray(response['candidates'])
}

/**
 * Implementation of Gemini API client with ImageProvider contract
 */
class GeminiClientImpl implements ImageProvider {
  private readonly modelName = 'gemini-3-pro-image-preview'
  private readonly logger: Logger
  private readonly retryConfig: RetryConfig

  constructor(
    private readonly genai: GeminiClientInstance,
    logger?: Logger,
    retryConfig?: RetryConfig
  ) {
    this.logger = logger ?? createLogger()
    this.retryConfig = retryConfig ?? DEFAULT_RETRY_CONFIG
  }

  async generateImage(
    params: GenerationParams,
    correlationId?: string
  ): Promise<Result<GenerationResult, GeminiAPIError | NetworkError>> {
    const corrId = correlationId ?? crypto.randomUUID()

    // Use retry wrapper for the actual API call
    return withRetry(
      () => this.executeGenerateImage(params, corrId),
      this.retryConfig,
      corrId,
      this.logger
    )
  }

  private async executeGenerateImage(
    params: GenerationParams,
    correlationId: string
  ): Promise<Result<GenerationResult, GeminiAPIError | NetworkError>> {
    try {
      this.logger.debug('GeminiClient', `[${correlationId}] Starting image generation`, {
        hasInputImage: !!params.inputImage,
        aspectRatio: params.aspectRatio,
      })

      // Validate inputImage if provided (check !== undefined to catch empty strings)
      if (params.inputImage !== undefined) {
        const validationResult = this.validateBase64Image(params.inputImage)
        if (!validationResult.success) {
          return validationResult
        }
      }

      // Prepare the request content with proper structure for multimodal input
      const requestContent: unknown[] = []

      if (params.inputImage && params.inputImage.length > 0) {
        // Detect mime type from base64 header or default to jpeg
        const mimeType = this.detectImageMimeType(params.inputImage)
        requestContent.push({
          parts: [
            {
              inlineData: {
                data: params.inputImage,
                mimeType,
              },
            },
            {
              text: params.prompt,
            },
          ],
        })
      } else {
        requestContent.push({
          parts: [
            {
              text: params.prompt,
            },
          ],
        })
      }

      // Construct config object for generateContent
      // Note: For gemini-3-pro-image-preview, responseModalities is not needed
      // as the model natively outputs images. Adding it may interfere with imageConfig.
      const imageConfig: Record<string, string> = {}
      if (params.aspectRatio) {
        imageConfig['aspectRatio'] = params.aspectRatio
      }
      if (params.imageSize) {
        imageConfig['imageSize'] = params.imageSize
      }

      // Build config with imageConfig only when parameters are provided
      // Per Gemini API docs, imageConfig contains aspectRatio and imageSize for native image models
      const config = Object.keys(imageConfig).length > 0 ? { imageConfig } : undefined

      // Construct tools array for Google Search grounding
      const tools = params.useGoogleSearch ? [{ googleSearch: {} }] : undefined

      // Generate content using Gemini API
      const rawResponse = await this.genai.models.generateContent({
        model: this.modelName,
        contents: requestContent,
        ...(config && { config }),
        ...(tools && { tools }),
      })

      // Validate response structure with type guard
      if (!isGeminiResponse(rawResponse)) {
        const responseStructure = analyzeResponseStructure(rawResponse)

        const asRecord = rawResponse as Record<string, unknown>
        if (asRecord['error']) {
          const error = asRecord['error'] as Record<string, unknown>
          return Err(
            new GeminiAPIError(`Gemini API Error: ${error['message'] || 'Unknown error'}`, {
              code: error['code'],
              status: error['status'],
              details: error['details'] || responseStructure,
              stage: 'api_error',
            })
          )
        }

        return Err(
          new GeminiAPIError('Invalid response structure from Gemini API', {
            message: 'The API returned an unexpected response format',
            responseStructure: responseStructure,
            stage: 'response_validation',
            suggestion: 'Check if the API endpoint or model configuration is correct',
          })
        )
      }

      // Extract the actual response data (handle wrapped responses)
      const responseData = (rawResponse as Record<string, unknown>)['response']
        ? ((rawResponse as Record<string, unknown>)['response'] as GeminiResponse)
        : (rawResponse as GeminiResponse)

      // Check for prompt feedback (safety blocking)
      const responseAsRecord = responseData as Record<string, unknown>
      if (responseAsRecord['promptFeedback']) {
        const promptFeedback = responseAsRecord['promptFeedback'] as Record<string, unknown>
        if (promptFeedback['blockReason'] === 'SAFETY') {
          return Err(
            new GeminiAPIError('Image generation blocked for safety reasons', {
              stage: 'prompt_analysis',
              blockReason: promptFeedback['blockReason'],
              suggestion: 'Rephrase your prompt to avoid potentially sensitive content',
            })
          )
        }
        if (
          promptFeedback['blockReason'] === 'OTHER' ||
          promptFeedback['blockReason'] === 'PROHIBITED_CONTENT'
        ) {
          return Err(
            new GeminiAPIError('Image generation blocked due to prohibited content', {
              stage: 'prompt_analysis',
              blockReason: promptFeedback['blockReason'],
              suggestion: 'Remove any prohibited content from your prompt and try again',
            })
          )
        }
      }

      // Check for candidates
      if (!responseData.candidates || responseData.candidates.length === 0) {
        return Err(
          new GeminiAPIError('No image generated: Content may have been filtered', {
            stage: 'generation',
            candidatesCount: 0,
            suggestion: 'Try rephrasing your prompt to avoid potentially sensitive content',
          })
        )
      }

      const candidate = responseData.candidates[0]
      if (!candidate || !candidate.content || !candidate.content.parts) {
        return Err(
          new GeminiAPIError('No valid content in response', {
            stage: 'candidate_extraction',
            suggestion: 'The API response was incomplete. Please try again',
          })
        )
      }

      const parts = candidate.content.parts

      // Handle finish reason specific errors before checking parts
      if (candidate.finishReason) {
        const finishReason = candidate.finishReason

        if (finishReason === 'IMAGE_SAFETY') {
          return Err(
            new GeminiAPIError('Image generation stopped for safety reasons', {
              finishReason,
              stage: 'generation_stopped',
              suggestion: 'Modify your prompt to avoid potentially sensitive content',
              safetyRatings: (candidate as Record<string, unknown>)['safetyRatings']
                ? (
                    (candidate as Record<string, unknown>)['safetyRatings'] as Record<
                      string,
                      unknown
                    >[]
                  )
                    ?.map((rating: Record<string, unknown>) => {
                      const category = (rating['category'] as string)
                        .replace('HARM_CATEGORY_', '')
                        .split('_')
                        .map((word: string) => word.charAt(0) + word.slice(1).toLowerCase())
                        .join(' ')
                      return `${category} (${rating['blocked'] ? 'BLOCKED' : 'ALLOWED'})`
                    })
                    .join(', ')
                : undefined,
            })
          )
        }

        if (finishReason === 'MAX_TOKENS') {
          return Err(
            new GeminiAPIError('Maximum token limit reached during generation', {
              finishReason,
              stage: 'generation_stopped',
              suggestion: 'Try using a shorter or simpler prompt',
            })
          )
        }
      }

      if (parts.length === 0) {
        return Err(
          new GeminiAPIError('No content parts in response', {
            stage: 'content_extraction',
            suggestion: 'The generation was incomplete. Please try again',
          })
        )
      }

      // Check if we got an image or text (error message)
      const imagePart = parts.find((part) => part.inlineData?.data)
      const textPart = parts.find((part) => part.text)

      if (!imagePart?.inlineData) {
        const errorMessage = textPart?.text || 'Image generation failed'

        return Err(
          new GeminiAPIError('Image generation failed due to content filtering', {
            reason: errorMessage,
            stage: 'image_extraction',
            suggestion:
              'The prompt was blocked by safety filters. Try rephrasing your prompt to avoid potentially sensitive content.',
          })
        )
      }

      // Convert base64 image data to Buffer
      const imageBuffer = Buffer.from(imagePart.inlineData.data, 'base64')
      const mimeType = imagePart.inlineData.mimeType || 'image/png'

      this.logger.debug('GeminiClient', `[${correlationId}] Image generation successful`, {
        mimeType,
        size: imageBuffer.length,
      })

      // Create result with GenerationResult format
      const result: GenerationResult = {
        imageData: imageBuffer,
        mimeType,
        metadata: {
          model: this.modelName,
          prompt: params.prompt,
          timestamp: new Date(),
          inputImageProvided: !!params.inputImage,
          ...(responseData.modelVersion && { modelVersion: responseData.modelVersion }),
          ...(responseData.responseId && { responseId: responseData.responseId }),
        },
      }

      return Ok(result)
    } catch (error) {
      return this.handleError(error, params.prompt, correlationId)
    }
  }

  /**
   * Validates that inputImage is a valid base64 string
   */
  private validateBase64Image(base64String: string): Result<true, GeminiAPIError> {
    // Check if string is empty
    if (!base64String || base64String.trim().length === 0) {
      return Err(
        new GeminiAPIError(
          'Invalid input image: empty base64 string provided',
          'Provide a non-empty base64-encoded image'
        )
      )
    }

    // Remove data URI prefix if present (e.g., "data:image/png;base64,")
    const base64Data = base64String.includes(',')
      ? (base64String.split(',')[1] ?? base64String)
      : base64String

    // Basic base64 format validation (alphanumeric, +, /, and = padding)
    const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/
    if (!base64Regex.test(base64Data)) {
      return Err(
        new GeminiAPIError(
          'Invalid input image: malformed base64 string',
          'Ensure the image is properly base64-encoded without invalid characters'
        )
      )
    }

    // Check minimum length (a valid image should be at least a few hundred bytes)
    if (base64Data.length < 100) {
      return Err(
        new GeminiAPIError(
          'Invalid input image: base64 data too short to be a valid image',
          'Provide a valid image file encoded as base64'
        )
      )
    }

    return Ok(true)
  }

  /**
   * Detects image MIME type from base64 string header or magic bytes
   */
  private detectImageMimeType(base64String: string): string {
    // Check for data URI prefix
    if (base64String.startsWith('data:')) {
      const match = base64String.match(/^data:(image\/[a-zA-Z+]+);base64,/)
      if (match?.[1]) {
        return match[1]
      }
    }

    // Try to detect from magic bytes in base64
    // PNG: iVBORw (base64 of 0x89 0x50 0x4E 0x47)
    // JPEG: /9j/ (base64 of 0xFF 0xD8 0xFF)
    // GIF: R0lG (base64 of GIF8)
    // WebP: UklG (base64 of RIFF)
    const base64Data = base64String.includes(',')
      ? (base64String.split(',')[1] ?? base64String)
      : base64String

    if (base64Data.startsWith('iVBORw')) {
      return 'image/png'
    }
    if (base64Data.startsWith('/9j/')) {
      return 'image/jpeg'
    }
    if (base64Data.startsWith('R0lG')) {
      return 'image/gif'
    }
    if (base64Data.startsWith('UklG')) {
      return 'image/webp'
    }

    // Default to JPEG if cannot detect
    return 'image/jpeg'
  }

  private handleError(
    error: unknown,
    prompt: string,
    correlationId: string
  ): Result<never, GeminiAPIError | NetworkError> {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'

    this.logger.error('GeminiClient', `[${correlationId}] Image generation error: ${errorMessage}`)

    if (this.isNetworkError(error)) {
      return Err(
        new NetworkError(
          `Network error during image generation: ${errorMessage}`,
          'Check your internet connection and try again',
          error instanceof Error ? error : undefined
        )
      )
    }

    if (this.isAPIError(error)) {
      return Err(
        new GeminiAPIError(
          `Failed to generate image: ${errorMessage}`,
          this.getAPIErrorSuggestion(errorMessage),
          this.extractStatusCode(error)
        )
      )
    }

    return Err(
      new GeminiAPIError(
        `Failed to generate image with prompt "${prompt}": ${errorMessage}`,
        'Check your API key, quota, and prompt validity. Try again with a different prompt'
      )
    )
  }

  private isNetworkError(error: unknown): boolean {
    if (error instanceof Error) {
      const networkErrorCodes = ['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND']
      return networkErrorCodes.some(
        (code) => error.message.includes(code) || (error as ErrorWithCode).code === code
      )
    }
    return false
  }

  private isAPIError(error: unknown): boolean {
    if (error instanceof Error) {
      const apiErrorKeywords = ['quota', 'rate limit', 'unauthorized', 'forbidden', 'api key']
      return apiErrorKeywords.some((keyword) => error.message.toLowerCase().includes(keyword))
    }
    return false
  }

  private getAPIErrorSuggestion(errorMessage: string): string {
    const lowerMessage = errorMessage.toLowerCase()

    if (lowerMessage.includes('quota') || lowerMessage.includes('rate limit')) {
      return 'You have exceeded your API quota or rate limit. Wait before making more requests or upgrade your plan'
    }

    if (lowerMessage.includes('unauthorized') || lowerMessage.includes('api key')) {
      return 'Check that your GEMINI_API_KEY is valid and has the necessary permissions'
    }

    if (lowerMessage.includes('forbidden')) {
      return 'Your API key does not have permission for this operation'
    }

    return 'Check your API configuration and try again'
  }

  private extractStatusCode(error: unknown): number | undefined {
    if (error && typeof error === 'object' && 'status' in error) {
      return typeof error.status === 'number' ? error.status : undefined
    }
    return undefined
  }
}

// Singleton instance holder
// Note: This singleton pattern is safe for Node.js single-threaded runtime.
// The module-level variable ensures only one instance exists per process.
// If concurrent initialization occurs (e.g., Promise.all), the first call
// wins and subsequent calls return the cached instance.
let geminiClientInstance: ImageProvider | null = null

/**
 * Creates a new Gemini API client implementing ImageProvider interface
 *
 * Uses lazy singleton pattern - creates instance on first call.
 *
 * @param config Configuration containing API key and other settings
 * @param logger Optional logger instance
 * @param retryConfig Optional retry configuration
 * @returns Result containing the client or an error
 */
export function createGeminiClient(
  config: Config,
  logger?: Logger,
  retryConfig?: RetryConfig
): Result<ImageProvider, GeminiAPIError> {
  // Return existing instance if available (singleton pattern)
  if (geminiClientInstance) {
    return Ok(geminiClientInstance)
  }

  try {
    const genai = new GoogleGenAI({
      apiKey: config.geminiApiKey,
      ...(config.geminiBaseUrl
        ? {
            httpOptions: {
              baseUrl: config.geminiBaseUrl,
            },
          }
        : {}),
    }) as unknown as GeminiClientInstance

    geminiClientInstance = new GeminiClientImpl(genai, logger, retryConfig)
    return Ok(geminiClientInstance)
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new GeminiAPIError(
        `Failed to initialize Gemini client: ${errorMessage}`,
        'Verify your GEMINI_API_KEY is valid and the @google/genai package is properly installed'
      )
    )
  }
}

/**
 * Resets the singleton instance (for testing purposes)
 */
export function resetGeminiClient(): void {
  geminiClientInstance = null
}

// Re-export types for backwards compatibility
export type { GenerationParams, GenerationResult, ImageProvider }
