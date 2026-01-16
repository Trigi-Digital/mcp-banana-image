/**
 * Config module types
 */

/**
 * Application configuration interface
 */
export interface Config {
  geminiApiKey: string
  geminiBaseUrl?: string
  imageOutputDir: string
  apiTimeout: number
  skipPromptEnhancement: boolean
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
