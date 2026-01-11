/**
 * Shared Layer (Layer 0) - Public Exports
 *
 * This layer contains cross-cutting concerns with NO internal dependencies.
 * Only import from external packages - never from core/, server/, or tools/.
 *
 * @module shared
 */

// Result types and error handling
export { Result, Ok, Err, isOk, isErr } from './result-types'
export type { ErrorResult, SuccessResult } from './result-types'

// Error classes
export {
  BaseError,
  ConfigError,
  SecurityError,
  InputValidationError,
  FileOperationError,
  GeminiAPIError,
  NetworkError,
  HttpTransportError,
} from './result-types'
export type { StructuredError, HttpTransportErrorCode } from './result-types'

// Shared types
export type { Branded, JsonValue, Metadata } from './types'
export { isDefined } from './types'

// Config module
export { getConfig, getTransportConfig, validateConfig } from './config'
export type { Config, TransportConfig, TransportMode } from './config'

// Logger module
export { Logger, createLogger, sanitizeString, sanitizeMetadata, isSensitiveKey } from './logger'
export type { LogLevel, StructuredLogEntry } from './logger'

// Security module
export { SecurityManager, createSecurityManager, sanitizePrompt } from './security'
export type { SecurityConfig, PathValidationResult } from './security'

// MCP types
export * from './types'
