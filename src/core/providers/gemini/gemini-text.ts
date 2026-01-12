/**
 * Gemini Text Client for text generation using Gemini 2.0 Flash
 *
 * Pure API client for interacting with Google AI Studio.
 * Handles text generation with retry logic for transient failures.
 */

import { GoogleGenAI } from '@google/genai'
import type { Config } from 'src/shared/config'
import type { Logger } from 'src/shared/logger'
import { createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import { Err, GeminiAPIError, NetworkError, Ok } from 'src/shared/result-types'
import { DEFAULT_RETRY_CONFIG, type RetryConfig, withRetry } from './retry-handler'

/**
 * Options for text generation
 */
export interface GenerationConfig {
  temperature?: number
  maxTokens?: number
  timeout?: number
  systemInstruction?: string
  inputImage?: string // Optional base64-encoded image for multimodal context
  model?: string // Optional model override (default: gemini-3-flash-preview)
}

/**
 * Interface for Gemini Text Client - pure API client
 */
export interface TextProvider {
  /**
   * Generate text using Gemini 2.0 Flash API
   * @param prompt The prompt to send to the API
   * @param config Optional configuration for generation
   * @param correlationId Optional correlation ID for logging
   * @returns Result containing generated text or error
   */
  generateText(
    prompt: string,
    config?: GenerationConfig,
    correlationId?: string
  ): Promise<Result<string, GeminiAPIError | NetworkError>>

  /**
   * Validate connection to Gemini 2.0 Flash API
   * @returns Result indicating if connection is successful
   */
  validateConnection(): Promise<Result<boolean, GeminiAPIError | NetworkError>>
}

/**
 * Default configuration for text generation
 */
const DEFAULT_GENERATION_CONFIG = {
  temperature: 0.7,
  maxTokens: 8192,
  timeout: 15000,
} as const

/**
 * Interface for Gemini AI client instance (@google/genai v1.17.0+)
 */
interface GeminiAIInstance {
  models: {
    generateContent(params: {
      model: string
      contents: string | Array<{ role?: string; parts: Array<{ text?: string }> }>
      systemInstruction?: string
      generationConfig?: {
        temperature?: number
        maxOutputTokens?: number
      }
    }): Promise<{
      text: string
      response?: {
        text?: () => string
        candidates?: Array<{
          content: {
            parts: Array<{ text: string }>
          }
        }>
      }
    }>
  }
}

interface ErrorWithCode extends Error {
  code?: string
}

/**
 * Implementation of Gemini Text Client with retry handler
 */
class GeminiTextImpl implements TextProvider {
  private readonly defaultModelName = 'gemini-3-flash-preview'
  private readonly genai: GeminiAIInstance
  private readonly logger: Logger
  private readonly retryConfig: RetryConfig

  constructor(config: Config, logger?: Logger, retryConfig?: RetryConfig) {
    this.genai = new GoogleGenAI({
      apiKey: config.geminiApiKey,
      ...(config.geminiBaseUrl
        ? {
            httpOptions: {
              baseUrl: config.geminiBaseUrl,
            },
          }
        : {}),
    }) as unknown as GeminiAIInstance

    this.logger = logger ?? createLogger()
    this.retryConfig = retryConfig ?? DEFAULT_RETRY_CONFIG
  }

  async generateText(
    prompt: string,
    config: GenerationConfig = {},
    correlationId?: string
  ): Promise<Result<string, GeminiAPIError | NetworkError>> {
    const corrId = correlationId ?? crypto.randomUUID()

    // Validate input first (no retry needed for validation errors)
    const validationResult = this.validatePromptInput(prompt)
    if (!validationResult.success) {
      return validationResult
    }

    // Use retry wrapper for the actual API call
    return withRetry(
      () => this.executeGenerateText(prompt, config, corrId),
      this.retryConfig,
      corrId,
      this.logger
    )
  }

  private async executeGenerateText(
    prompt: string,
    config: GenerationConfig,
    correlationId: string
  ): Promise<Result<string, GeminiAPIError | NetworkError>> {
    // Merge with default configuration
    const mergedConfig = {
      ...DEFAULT_GENERATION_CONFIG,
      ...config,
    }

    try {
      this.logger.debug('GeminiText', `[${correlationId}] Starting text generation`, {
        hasInputImage: !!config.inputImage,
        temperature: mergedConfig.temperature,
      })

      // Call Gemini API
      const generatedText = await this.callGeminiAPI(prompt, mergedConfig, correlationId)

      this.logger.debug('GeminiText', `[${correlationId}] Text generation successful`, {
        responseLength: generatedText.length,
      })

      return Ok(generatedText)
    } catch (error) {
      return this.handleError(error, 'text generation', correlationId)
    }
  }

  /**
   * Call Gemini API to generate text
   */
  private async callGeminiAPI(
    prompt: string,
    config: GenerationConfig,
    _correlationId: string
  ): Promise<string> {
    try {
      // Generate content with timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('API call timeout')), config.timeout || 15000)
      })

      // Build contents based on whether input image is provided (multimodal support)
      let contents:
        | string
        | Array<{
            role?: string
            parts: Array<{ text?: string; inlineData?: { data: string; mimeType: string } }>
          }>

      if (config.inputImage) {
        // Multimodal request: combine image and text
        // Detect MIME type from base64 data
        const mimeType = this.detectImageMimeType(config.inputImage)
        contents = [
          {
            parts: [
              {
                inlineData: {
                  data: config.inputImage,
                  mimeType,
                },
              },
              {
                text: prompt,
              },
            ],
          },
        ]
      } else {
        // Text-only request
        contents = prompt
      }

      // Use model from config or fall back to default
      const modelToUse = config.model || this.defaultModelName

      // Use the updated API structure for @google/genai v1.17.0+
      const apiCall = this.genai.models.generateContent({
        model: modelToUse,
        contents,
        ...(config.systemInstruction && { systemInstruction: config.systemInstruction }),
        generationConfig: {
          temperature: config.temperature || 0.7,
          maxOutputTokens: config.maxTokens || 8192,
        },
      })

      const response = await Promise.race([apiCall, timeoutPromise])

      // Extract text from response - handling both possible response structures
      let responseText: string
      if (typeof response.text === 'string') {
        responseText = response.text
      } else if (response.response?.text && typeof response.response.text === 'function') {
        responseText = response.response.text()
      } else if (response.response?.candidates?.[0]?.content?.parts?.[0]?.text) {
        responseText = response.response.candidates[0].content.parts[0].text
      } else {
        throw new Error('Unable to extract text from API response')
      }

      if (!responseText || responseText.trim().length === 0) {
        throw new Error('Empty response from Gemini API')
      }

      return responseText.trim()
    } catch (error) {
      // Re-throw with context for proper error handling
      throw new Error(
        `Gemini API call failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      )
    }
  }

  async validateConnection(): Promise<Result<boolean, GeminiAPIError | NetworkError>> {
    try {
      // Validate by checking if the models object exists
      if (!this.genai.models) {
        return Err(
          new GeminiAPIError(
            'Failed to access Gemini models',
            'Check your GEMINI_API_KEY configuration'
          )
        )
      }

      // API key validation happens during actual API calls
      return Ok(true)
    } catch (error) {
      return this.handleError(error, 'connection validation', crypto.randomUUID())
    }
  }

  private handleError(
    error: unknown,
    context: string,
    correlationId: string
  ): Result<never, GeminiAPIError | NetworkError> {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'

    this.logger.error('GeminiText', `[${correlationId}] ${context} error: ${errorMessage}`)

    // Check for network errors
    if (this.isNetworkError(error)) {
      return Err(
        new NetworkError(
          `Network error during ${context}: ${errorMessage}`,
          'Check your internet connection and try again',
          error instanceof Error ? error : undefined
        )
      )
    }

    // Check for API errors
    if (this.isAPIError(error)) {
      return Err(
        new GeminiAPIError(
          `Failed during ${context}: ${errorMessage}`,
          this.getAPIErrorSuggestion(errorMessage)
        )
      )
    }

    // Generic error
    return Err(
      new GeminiAPIError(
        `Failed during ${context}: ${errorMessage}`,
        'Check your API configuration and try again'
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

  /**
   * Validate prompt input before processing
   */
  private validatePromptInput(prompt: string): Result<true, GeminiAPIError> {
    if (!prompt || prompt.trim().length === 0) {
      return Err(
        new GeminiAPIError(
          'Empty prompt provided',
          'Please provide a non-empty prompt for generation'
        )
      )
    }

    if (prompt.length > 100000) {
      return Err(
        new GeminiAPIError(
          'Prompt too long',
          'Please provide a shorter prompt (under 100,000 characters)'
        )
      )
    }

    return Ok(true)
  }
}

// Singleton instance holder
// Note: This singleton pattern is safe for Node.js single-threaded runtime.
// The module-level variable ensures only one instance exists per process.
// If concurrent initialization occurs (e.g., Promise.all), the first call
// wins and subsequent calls return the cached instance.
let textClientInstance: TextProvider | null = null

/**
 * Creates a new Gemini Text Client for text generation
 *
 * Uses lazy singleton pattern - creates instance on first call.
 *
 * @param config Configuration containing API key and settings
 * @param logger Optional logger instance
 * @param retryConfig Optional retry configuration
 * @returns Result containing the client or an error
 */
export function createGeminiTextClient(
  config: Config,
  logger?: Logger,
  retryConfig?: RetryConfig
): Result<TextProvider, GeminiAPIError> {
  // Return existing instance if available (singleton pattern)
  if (textClientInstance) {
    return Ok(textClientInstance)
  }

  try {
    textClientInstance = new GeminiTextImpl(config, logger, retryConfig)
    return Ok(textClientInstance)
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return Err(
      new GeminiAPIError(
        `Failed to initialize Gemini Text client: ${errorMessage}`,
        'Verify your GEMINI_API_KEY is valid and the @google/genai package is properly installed'
      )
    )
  }
}

/**
 * Resets the singleton instance (for testing purposes)
 */
export function resetGeminiTextClient(): void {
  textClientInstance = null
}

// Re-export for backwards compatibility with old import paths
export type { GenerationConfig as GeminiTextConfig }
export type { TextProvider as GeminiTextClient }
