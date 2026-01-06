/**
 * Configuration management for MCP server
 * Handles environment variables and configuration validation
 */

import type { Result } from '../types/result'
import { Err, Ok } from '../types/result'
import { ConfigError } from './errors'

/**
 * Configuration interface
 */
export interface Config {
  geminiApiKey: string
  geminiBaseUrl?: string // Custom API endpoint URL (optional)
  imageOutputDir: string
  apiTimeout: number
  skipPromptEnhancement: boolean // Skip prompt enhancement for direct control
}

/**
 * Transport mode type
 */
export type TransportMode = 'stdio' | 'http'

/**
 * Transport configuration interface for HTTP mode
 */
export interface TransportConfig {
  mode: TransportMode
  httpPort: number
  httpHost: string
  corsOrigin: string
  httpTimeout: number
  mcpApiKey: string
}

/**
 * Default configuration values
 */
const DEFAULT_CONFIG = {
  imageOutputDir: './output',
  apiTimeout: 30000, // 30 seconds
} as const

/**
 * Validates the configuration
 * @param config The configuration to validate
 * @returns Result containing validated config or ConfigError
 */
export function validateConfig(config: Config): Result<Config, ConfigError> {
  // Validate GEMINI_API_KEY
  if (!config.geminiApiKey || config.geminiApiKey.trim().length === 0) {
    return Err(
      new ConfigError(
        'GEMINI_API_KEY is required but not provided',
        'Set GEMINI_API_KEY environment variable with your Google AI API key'
      )
    )
  }

  if (config.geminiApiKey.length < 10) {
    return Err(
      new ConfigError(
        'GEMINI_API_KEY appears to be invalid - must be at least 10 characters',
        'Set the GEMINI_API_KEY environment variable to your valid Google AI API key'
      )
    )
  }

  // Validate apiTimeout
  if (config.apiTimeout <= 0) {
    return Err(
      new ConfigError(
        'API timeout must be a positive number',
        'Set a positive timeout value in milliseconds (e.g., 30000 for 30 seconds)'
      )
    )
  }

  // Validate imageOutputDir (basic check - non-empty string)
  if (!config.imageOutputDir || config.imageOutputDir.trim().length === 0) {
    return Err(
      new ConfigError(
        'IMAGE_OUTPUT_DIR cannot be empty',
        'Set IMAGE_OUTPUT_DIR to a valid directory path'
      )
    )
  }

  return Ok(config)
}

/**
 * Loads configuration from environment variables
 * @returns Result containing config or ConfigError
 */
export function getConfig(): Result<Config, ConfigError> {
  const baseUrl = process.env['GEMINI_BASE_URL']

  const config: Config = {
    geminiApiKey: process.env['GEMINI_API_KEY'] || '',
    ...(baseUrl ? { geminiBaseUrl: baseUrl } : {}),
    imageOutputDir: process.env['IMAGE_OUTPUT_DIR'] || DEFAULT_CONFIG.imageOutputDir,
    apiTimeout: DEFAULT_CONFIG.apiTimeout,
    skipPromptEnhancement: process.env['SKIP_PROMPT_ENHANCEMENT'] === 'true',
  }

  return validateConfig(config)
}

/**
 * Default transport configuration values
 */
const DEFAULT_TRANSPORT_CONFIG = {
  httpPort: 3000,
  httpHost: '0.0.0.0',
  corsOrigin: '*',
  httpTimeout: 300000, // 5 minutes for image generation
} as const

/**
 * Loads transport configuration from environment variables
 * @returns Result containing TransportConfig or ConfigError
 */
export function getTransportConfig(): Result<TransportConfig, ConfigError> {
  const modeEnv = process.env['MCP_TRANSPORT']
  const mode: TransportMode = modeEnv === 'http' ? 'http' : 'stdio'

  const portEnv = process.env['MCP_HTTP_PORT']
  const httpPort = portEnv ? Number.parseInt(portEnv, 10) : DEFAULT_TRANSPORT_CONFIG.httpPort

  if (Number.isNaN(httpPort) || httpPort <= 0 || httpPort > 65535) {
    return Err(
      new ConfigError(
        'MCP_HTTP_PORT must be a valid port number (1-65535)',
        'Set MCP_HTTP_PORT to a valid port number, e.g., 3000'
      )
    )
  }

  const httpHost = process.env['MCP_HTTP_HOST'] || DEFAULT_TRANSPORT_CONFIG.httpHost
  const corsOrigin = process.env['MCP_CORS_ORIGIN'] || DEFAULT_TRANSPORT_CONFIG.corsOrigin

  const timeoutEnv = process.env['MCP_HTTP_TIMEOUT']
  const httpTimeout = timeoutEnv
    ? Number.parseInt(timeoutEnv, 10)
    : DEFAULT_TRANSPORT_CONFIG.httpTimeout

  if (Number.isNaN(httpTimeout) || httpTimeout <= 0) {
    return Err(
      new ConfigError(
        'MCP_HTTP_TIMEOUT must be a positive number (milliseconds)',
        'Set MCP_HTTP_TIMEOUT to a positive number, e.g., 300000 for 5 minutes'
      )
    )
  }

  // MCP_API_KEY is required for HTTP mode
  const mcpApiKey = process.env['MCP_API_KEY'] || ''

  if (mode === 'http' && (!mcpApiKey || mcpApiKey.trim().length === 0)) {
    return Err(
      new ConfigError(
        'MCP_API_KEY is required for HTTP transport mode',
        'Set MCP_API_KEY environment variable for API authentication'
      )
    )
  }

  return Ok({
    mode,
    httpPort,
    httpHost,
    corsOrigin,
    httpTimeout,
    mcpApiKey,
  })
}
