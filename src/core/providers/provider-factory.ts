/**
 * Provider Factory Module
 *
 * Creates and configures provider instances with proper validation.
 * Supports custom endpoints and environment-aware URL validation.
 */

import type { ImageProvider } from 'src/core/contracts'
import type { Config } from 'src/shared/config'
import type { Logger } from 'src/shared/logger'
import { createLogger } from 'src/shared/logger'
import type { Result } from 'src/shared/result-types'
import { Err, GeminiAPIError, Ok } from 'src/shared/result-types'
import { type RetryConfig, createGeminiClient, resetGeminiClient } from './gemini'
import {
  type TextProvider,
  createGeminiTextClient,
  resetGeminiTextClient,
} from './gemini/gemini-text'

/**
 * Validation error for provider initialization
 */
export class ProviderValidationError extends GeminiAPIError {
  constructor(message: string, suggestion: string) {
    super(message, suggestion)
    this.name = 'ProviderValidationError'
  }
}

/**
 * Result of endpoint validation
 */
interface EndpointValidationResult {
  valid: boolean
  error?: string
}

/**
 * Validates a custom endpoint URL based on environment
 *
 * Production (NODE_ENV=production): HTTPS only, no localhost
 * Development: HTTP/localhost allowed
 * Always: Valid URL format (parseable URL)
 *
 * @param endpoint The endpoint URL to validate
 * @returns Validation result
 */
export function validateEndpointUrl(endpoint: string): EndpointValidationResult {
  // Check if URL is parseable
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return {
      valid: false,
      error: `Invalid URL format: "${endpoint}" is not a valid URL`,
    }
  }

  // Check protocol
  const protocol = url.protocol.toLowerCase()
  if (protocol !== 'http:' && protocol !== 'https:') {
    return {
      valid: false,
      error: `Invalid protocol: only HTTP and HTTPS are supported, got "${protocol}"`,
    }
  }

  // Production environment checks
  const isProduction = process.env['NODE_ENV'] === 'production'
  const hostname = url.hostname.toLowerCase()
  // Handle IPv6 localhost - URL parses [::1] as just ::1 in hostname
  const isLocalhost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]'

  if (isProduction) {
    // HTTPS required in production
    if (protocol !== 'https:') {
      return {
        valid: false,
        error: 'HTTPS is required in production environment',
      }
    }

    // No localhost in production
    if (isLocalhost) {
      return {
        valid: false,
        error: 'Localhost endpoints are not allowed in production environment',
      }
    }
  }

  return { valid: true }
}

/**
 * Creates an ImageProvider instance with proper validation
 *
 * @param config Configuration containing API key and optional custom endpoint
 * @param logger Optional logger instance
 * @param retryConfig Optional retry configuration
 * @returns Result containing the ImageProvider or an error
 */
export function createImageProvider(
  config: Config,
  logger?: Logger,
  retryConfig?: RetryConfig
): Result<ImageProvider, GeminiAPIError | ProviderValidationError> {
  const log = logger ?? createLogger({ component: 'ProviderFactory' })

  // Validate custom endpoint if provided
  if (config.geminiBaseUrl) {
    const validationResult = validateEndpointUrl(config.geminiBaseUrl)
    if (!validationResult.valid) {
      log.error('ProviderFactory', `Endpoint validation failed: ${validationResult.error}`)
      return Err(
        new ProviderValidationError(
          `Invalid custom endpoint: ${validationResult.error}`,
          'Provide a valid HTTPS URL for GEMINI_BASE_URL in production, or use HTTP/localhost only in development'
        )
      )
    }

    log.debug('ProviderFactory', 'Custom endpoint validated successfully', {
      endpoint: config.geminiBaseUrl.replace(/\/+$/, ''), // Log without trailing slashes
    })
  }

  // Create the Gemini client
  return createGeminiClient(config, logger, retryConfig)
}

/**
 * Creates a TextProvider instance with proper validation
 *
 * @param config Configuration containing API key and optional custom endpoint
 * @param logger Optional logger instance
 * @param retryConfig Optional retry configuration
 * @returns Result containing the TextProvider or an error
 */
export function createTextProvider(
  config: Config,
  logger?: Logger,
  retryConfig?: RetryConfig
): Result<TextProvider, GeminiAPIError | ProviderValidationError> {
  const log = logger ?? createLogger({ component: 'ProviderFactory' })

  // Validate custom endpoint if provided
  if (config.geminiBaseUrl) {
    const validationResult = validateEndpointUrl(config.geminiBaseUrl)
    if (!validationResult.valid) {
      log.error('ProviderFactory', `Endpoint validation failed: ${validationResult.error}`)
      return Err(
        new ProviderValidationError(
          `Invalid custom endpoint: ${validationResult.error}`,
          'Provide a valid HTTPS URL for GEMINI_BASE_URL in production, or use HTTP/localhost only in development'
        )
      )
    }

    log.debug('ProviderFactory', 'Custom endpoint validated successfully', {
      endpoint: config.geminiBaseUrl.replace(/\/+$/, ''),
    })
  }

  // Create the Gemini text client
  return createGeminiTextClient(config, logger, retryConfig)
}

/**
 * Resets all provider singleton instances (for testing purposes)
 */
export function resetAllProviders(): void {
  resetGeminiClient()
  resetGeminiTextClient()
}
