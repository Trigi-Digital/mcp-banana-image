/**
 * Result types and error handling
 *
 * Provides type-safe error handling with discriminated unions.
 * This is the foundation for all error handling in the application.
 */

/**
 * Structured error format for consistent error reporting
 */
export interface StructuredError {
  code: string
  message: string
  suggestion: string
  timestamp: string
  retryable: boolean
  context?: Record<string, unknown>
}

/**
 * Result type that represents either success with data or failure with error
 * Uses discriminated union for type-safe access
 */
export type Result<T, E extends Error> = { success: true; data: T } | { success: false; error: E }

/**
 * Utility type for extracting success result
 */
export type SuccessResult<T> = { success: true; data: T }

/**
 * Utility type for extracting error result
 */
export type ErrorResult<E extends Error> = { success: false; error: E }

/**
 * Helper function to create a successful Result
 * @param data The data to wrap in a successful Result
 * @returns A successful Result containing the data
 */
export function Ok<T>(data: T): Result<T, never> {
  return {
    success: true,
    data,
  }
}

/**
 * Helper function to create an error Result
 * @param error The error to wrap in a failed Result
 * @returns A failed Result containing the error
 */
export function Err<E extends Error>(error: E): Result<never, E> {
  return {
    success: false,
    error,
  }
}

/**
 * Type guard to check if a Result is successful
 */
export function isOk<T, E extends Error>(result: Result<T, E>): result is SuccessResult<T> {
  return result.success === true
}

/**
 * Type guard to check if a Result is an error
 */
export function isErr<T, E extends Error>(result: Result<T, E>): result is ErrorResult<E> {
  return result.success === false
}

// ========================================
// Error Classes
// ========================================

/**
 * Base class for all application errors with structured error support
 */
export abstract class BaseError extends Error {
  abstract readonly code: string
  abstract readonly suggestion: string
  readonly timestamp: string
  readonly context: Record<string, unknown> | undefined
  readonly retryable: boolean

  constructor(message: string, context?: Record<string, unknown>, retryable = false) {
    super(message)
    this.name = this.constructor.name
    this.timestamp = new Date().toISOString()
    this.context = context
    this.retryable = retryable
  }

  toStructuredError(): StructuredError {
    return {
      code: this.code,
      message: this.message,
      suggestion: this.suggestion,
      timestamp: this.timestamp,
      retryable: this.retryable,
      ...(this.context && { context: this.context }),
    }
  }
}

/**
 * Error for configuration failures
 */
export class ConfigError extends BaseError {
  readonly code = 'CONFIG_ERROR'

  constructor(
    message: string,
    public readonly suggestion: string,
    context?: Record<string, unknown>,
    retryable = false
  ) {
    super(message, context, retryable)
  }
}

/**
 * Error for security violations and attacks with intelligent suggestion system
 */
export class SecurityError extends BaseError {
  readonly code = 'SECURITY_ERROR'

  constructor(message: string, context?: Record<string, unknown>, retryable = false) {
    super(message, context, retryable)
  }

  get suggestion(): string {
    const message = this.message.toLowerCase()

    if (message.includes('null byte')) {
      return 'Ensure your request meets security requirements'
    }
    if (message.includes('url') || message.includes('http://') || message.includes('https://')) {
      return 'Use a local file path instead of URL'
    }
    if (message.includes('path') || message.includes('traversal') || message.includes('..')) {
      return 'Use valid file paths within allowed directories only'
    }
    if (
      message.includes('extension') ||
      message.includes('filetype') ||
      message.includes('format')
    ) {
      return 'Use supported file extensions: .png, .jpg, .jpeg, .webp'
    }
    if (message.includes('size') || message.includes('large') || message.includes('limit')) {
      return 'Ensure file size is within allowed limits (max 10MB)'
    }
    if (message.includes('malicious') || message.includes('suspicious')) {
      return 'The request contains potentially harmful content. Please review and try again'
    }

    return 'Ensure your request meets security requirements'
  }
}

/**
 * Error for input validation failures
 */
export class InputValidationError extends BaseError {
  readonly code = 'INPUT_VALIDATION_ERROR'

  constructor(
    message: string,
    public readonly suggestion: string,
    context?: Record<string, unknown>,
    retryable = false
  ) {
    super(message, context, retryable)
  }
}

/**
 * Error for file operation failures with intelligent suggestion system
 */
export class FileOperationError extends BaseError {
  readonly code = 'FILE_OPERATION_ERROR'

  constructor(message: string, context?: Record<string, unknown>, retryable = false) {
    super(message, context, retryable)
  }

  get suggestion(): string {
    const message = this.message.toLowerCase()

    if (
      message.includes('permission') ||
      message.includes('eacces') ||
      message.includes('access denied')
    ) {
      return 'Check file and directory permissions for the output path'
    }
    if (message.includes('space') || message.includes('enospc') || message.includes('disk full')) {
      return 'Free up disk space or choose a different output directory'
    }
    if (
      message.includes('enoent') ||
      message.includes('no such file') ||
      message.includes('not found')
    ) {
      return 'Ensure the output directory exists and is accessible'
    }
    if (
      message.includes('emfile') ||
      message.includes('too many') ||
      message.includes('file descriptor')
    ) {
      return 'Close unused files or restart the application to free file handles'
    }
    if (message.includes('readonly') || message.includes('read-only')) {
      return 'Choose a writable directory for file output'
    }

    return 'Check file system permissions and available disk space'
  }
}

/**
 * Error for Gemini API failures with intelligent suggestion system
 */
export class GeminiAPIError extends BaseError {
  readonly code = 'GEMINI_API_ERROR'
  private customSuggestion?: string

  constructor(
    message: string,
    suggestionOrContext?: string | Record<string, unknown>,
    statusCodeOrContext?: number | Record<string, unknown>,
    retryable = false
  ) {
    let context: Record<string, unknown> | undefined
    let statusCode: number | undefined

    if (typeof suggestionOrContext === 'string') {
      statusCode = typeof statusCodeOrContext === 'number' ? statusCodeOrContext : undefined
    } else {
      context = suggestionOrContext
      statusCode = typeof statusCodeOrContext === 'number' ? statusCodeOrContext : undefined
    }

    super(message, context, retryable)

    if (typeof suggestionOrContext === 'string') {
      this.customSuggestion = suggestionOrContext
    }

    Object.defineProperty(this, 'statusCode', { value: statusCode, writable: false })
  }

  get suggestion(): string {
    if (this.customSuggestion) {
      return this.customSuggestion
    }

    if (
      this.context &&
      'suggestion' in this.context &&
      typeof this.context['suggestion'] === 'string'
    ) {
      return this.context['suggestion']
    }

    const message = this.message.toLowerCase()

    if (message.includes('authentication') || message.includes('unauthorized')) {
      return 'Check GEMINI_API_KEY environment variable and ensure it has proper permissions'
    }
    if (message.includes('rate limit') || message.includes('quota') || message.includes('429')) {
      return 'Wait before retrying or upgrade API quota limits'
    }
    if (message.includes('model') || message.includes('access') || message.includes('permission')) {
      return 'Ensure you have access to gemini-3-pro-image-preview-preview model'
    }
    if (message.includes('timeout') || message.includes('503') || message.includes('502')) {
      return 'The service is temporarily unavailable. Please retry after a few moments'
    }
    if (message.includes('payload') || message.includes('request') || message.includes('400')) {
      return 'Check request format and parameters according to API specification'
    }

    return 'Check API configuration and retry the request'
  }
}

/**
 * Error for network-related failures with intelligent suggestion system
 */
export class NetworkError extends BaseError {
  readonly code = 'NETWORK_ERROR'
  private customSuggestion?: string

  constructor(
    message: string,
    suggestionOrContext?: string | Record<string, unknown>,
    causeOrContext?: Error | Record<string, unknown>,
    retryable = true
  ) {
    let context: Record<string, unknown> | undefined
    let cause: Error | undefined

    if (typeof suggestionOrContext === 'string') {
      cause = causeOrContext instanceof Error ? causeOrContext : undefined
    } else {
      context = suggestionOrContext
      cause = causeOrContext instanceof Error ? causeOrContext : undefined
    }

    super(message, context, retryable)

    if (typeof suggestionOrContext === 'string') {
      this.customSuggestion = suggestionOrContext
    }

    Object.defineProperty(this, 'cause', { value: cause, writable: false })
  }

  get suggestion(): string {
    if (this.customSuggestion) {
      return this.customSuggestion
    }

    const message = this.message.toLowerCase()
    const stack = this.stack?.toLowerCase() || ''

    if (message.includes('timeout') || message.includes('etimedout')) {
      return 'Check network connection stability and retry with higher timeout'
    }
    if (message.includes('dns') || message.includes('enotfound') || stack.includes('getaddrinfo')) {
      return 'Check internet connection and DNS settings'
    }
    if (message.includes('econnrefused') || message.includes('connection refused')) {
      return 'Service may be temporarily unavailable, please retry later'
    }
    if (message.includes('econnreset') || message.includes('connection reset')) {
      return 'Network connection was interrupted, please retry'
    }
    if (message.includes('proxy') || message.includes('tunnel')) {
      return 'Check proxy settings and firewall configuration'
    }

    return 'Check network connectivity and firewall settings'
  }
}

/**
 * Error codes for HTTP transport errors
 */
export type HttpTransportErrorCode =
  | 'SESSION_NOT_FOUND'
  | 'SESSION_LIMIT_EXCEEDED'
  | 'AUTHENTICATION_FAILED'
  | 'PORT_IN_USE'
  | 'HTTP_TRANSPORT_ERROR'

/**
 * Error for HTTP transport layer failures with intelligent suggestion system
 */
export class HttpTransportError extends BaseError {
  readonly code: HttpTransportErrorCode

  constructor(
    message: string,
    code: HttpTransportErrorCode = 'HTTP_TRANSPORT_ERROR',
    context?: Record<string, unknown>,
    retryable = false
  ) {
    super(message, context, retryable)
    this.code = code
  }

  get suggestion(): string {
    switch (this.code) {
      case 'SESSION_NOT_FOUND':
        return 'Start a new session by sending an initialize request without Mcp-Session-Id header'
      case 'SESSION_LIMIT_EXCEEDED':
        return 'Maximum concurrent sessions reached. Wait for existing sessions to expire or terminate unused sessions'
      case 'AUTHENTICATION_FAILED':
        return 'Provide a valid API key in the X-API-Key header matching MCP_API_KEY environment variable'
      case 'PORT_IN_USE':
        return 'Change the port using MCP_HTTP_PORT environment variable or stop the process using the port'
      default: {
        const message = this.message.toLowerCase()

        if (message.includes('timeout')) {
          return 'Increase MCP_HTTP_TIMEOUT environment variable for longer requests'
        }
        if (message.includes('cors')) {
          return 'Configure MCP_CORS_ORIGIN to allow requests from your client origin'
        }
        if (message.includes('session')) {
          return 'Check session management and ensure proper Mcp-Session-Id header handling'
        }

        return 'Check HTTP transport configuration and server logs'
      }
    }
  }
}
