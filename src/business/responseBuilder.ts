/**
 * Response Builder for MCP structured content responses
 * Converts generation results and errors into MCP-compatible response format
 * Follows ADR-005 (Enhanced Response Format) and ADR-006 (Extended Error Response)
 */

import { promises as fs } from 'node:fs'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { type Logger, createLogger } from 'src/shared/logger/index'
import {
  type BaseError,
  ConfigError,
  FileOperationError,
  GeminiAPIError,
  InputValidationError,
  NetworkError,
  SecurityError,
} from 'src/shared/result-types'
import type { GeneratedImageResult } from '../api/geminiClient'
import type { McpToolResponse } from '../types/mcp'

// Constants for MIME types
const MIME_TYPES = {
  PNG: 'image/png',
  JPEG: 'image/jpeg',
  WEBP: 'image/webp',
  AVIF: 'image/avif',
} as const

const FILE_EXTENSIONS = {
  PNG: ['.png'],
  JPEG: ['.jpg', '.jpeg'],
  WEBP: ['.webp'],
  AVIF: ['.avif'],
} as const

const DEFAULT_MIME_TYPE = MIME_TYPES.PNG
const UNKNOWN_ERROR_CODE = 'UNKNOWN_ERROR'
const DEFAULT_ERROR_SUGGESTION = 'Please try again or contact support if the problem persists'

// Maximum size for inline base64 (100KB)
const MAX_INLINE_SIZE = 100 * 1024

// Default timeout for file operations (30 seconds)
const DEFAULT_TIMEOUT_MS = 30000

/**
 * Options for building success response
 */
export interface BuildSuccessOptions {
  includeBase64?: boolean
  processingTimeMs?: number
}

/**
 * MCP Success Response with multiple content types (ADR-005)
 */
export interface MCPSuccessResponse {
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string }
    | { type: 'resource'; resource: { uri: string; name?: string; mimeType?: string } }
  >
  isError: false
}

/**
 * MCP Error Response with structured JSON (ADR-006)
 */
export interface MCPErrorResponse {
  content: [{ type: 'text'; text: string }]
  isError: true
}

/**
 * Unified MCP Response type
 */
export type MCPResponse = MCPSuccessResponse | MCPErrorResponse

/**
 * Interface for response builder functionality
 */
export interface ResponseBuilder {
  buildSuccess(
    imageBuffer: Buffer,
    filePath: string,
    options?: BuildSuccessOptions
  ): Promise<MCPResponse>
  buildError(error: BaseError | Error, correlationId?: string): MCPErrorResponse
  buildTextOnly(message: string): McpToolResponse
  // Legacy method for backward compatibility
  buildSuccessResponse(generationResult: GeneratedImageResult, filePath: string): McpToolResponse
  buildErrorResponse(error: BaseError | Error): McpToolResponse
}

/**
 * Determines MIME type based on file extension
 */
function getMimeTypeFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()

  if (FILE_EXTENSIONS.PNG.includes(ext as '.png')) {
    return MIME_TYPES.PNG
  }
  if (FILE_EXTENSIONS.JPEG.includes(ext as '.jpg' | '.jpeg')) {
    return MIME_TYPES.JPEG
  }
  if (FILE_EXTENSIONS.WEBP.includes(ext as '.webp')) {
    return MIME_TYPES.WEBP
  }
  if (FILE_EXTENSIONS.AVIF.includes(ext as '.avif')) {
    return MIME_TYPES.AVIF
  }

  return DEFAULT_MIME_TYPE
}

/**
 * Builds file:// URI from absolute file path
 */
function buildFileUri(filePath: string): string {
  const absolutePath = path.resolve(filePath)
  return pathToFileURL(absolutePath).href
}

/**
 * Determines if a buffer should be inlined as base64
 */
function shouldInlineBase64(buffer: Buffer): boolean {
  return buffer.length <= MAX_INLINE_SIZE
}

/**
 * Wraps an operation with a timeout
 */
async function withTimeout<T>(
  operation: Promise<T>,
  timeoutMs: number,
  operationName: string
): Promise<T> {
  let timeoutId: NodeJS.Timeout | undefined

  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${operationName} timed out after ${timeoutMs}ms`))
    }, timeoutMs)
  })

  try {
    const result = await Promise.race([operation, timeout])
    if (timeoutId) clearTimeout(timeoutId)
    return result
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId)
    throw error
  }
}

/**
 * Converts various error types to structured error format (ADR-006)
 */
function convertErrorToStructured(
  error: BaseError | Error,
  correlationId?: string
): {
  error: string
  code: string
  message: string
  suggestion: string
  timestamp: string
  retryable: boolean
  correlationId?: string
} {
  const baseError: {
    timestamp: string
    correlationId?: string
  } = {
    timestamp: new Date().toISOString(),
  }

  // Only add correlationId if provided
  if (correlationId !== undefined) {
    baseError.correlationId = correlationId
  }

  if (
    error instanceof InputValidationError ||
    error instanceof FileOperationError ||
    error instanceof GeminiAPIError ||
    error instanceof NetworkError ||
    error instanceof ConfigError ||
    error instanceof SecurityError
  ) {
    return {
      ...baseError,
      error: error.constructor.name,
      code: error.code,
      message: error.message,
      suggestion: error.suggestion,
      retryable: error.retryable,
    }
  }

  // Handle unknown errors
  return {
    ...baseError,
    error: 'UnknownError',
    code: UNKNOWN_ERROR_CODE,
    message: error.message || 'An unknown error occurred',
    suggestion: DEFAULT_ERROR_SUGGESTION,
    retryable: false,
  }
}

/**
 * ResponseBuilder implementation following ADR-005 and ADR-006
 */
class ResponseBuilderImpl implements ResponseBuilder {
  private readonly defaultTimeoutMs: number
  private readonly logger: Logger

  private constructor(config: { defaultTimeoutMs?: number } = {}) {
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS
    this.logger = createLogger()
  }

  /**
   * Factory method to create a new ResponseBuilder instance
   */
  static create(config?: { defaultTimeoutMs?: number }): ResponseBuilder {
    return new ResponseBuilderImpl(config)
  }

  /**
   * Builds a successful structured content response (ADR-005)
   * Includes text, image (base64 if small), and resource (file:// URI)
   */
  async buildSuccess(
    imageBuffer: Buffer,
    filePath: string,
    options?: BuildSuccessOptions
  ): Promise<MCPResponse> {
    const mimeType = getMimeTypeFromPath(filePath)
    const fileName = path.basename(filePath)
    const fileUri = buildFileUri(filePath)

    this.logger.debug('ResponseBuilder', 'Building success response', {
      filePath,
      bufferSize: imageBuffer.length,
      mimeType,
    })

    // Verify file exists before building success response
    try {
      const checkOperation = fs.stat(filePath)
      const stats = await withTimeout(checkOperation, this.defaultTimeoutMs, 'File verification')

      if (stats.size === 0) {
        this.logger.warn('ResponseBuilder', 'File exists but is empty', { filePath })
        return this.buildError(
          new FileOperationError('Response build failed: saved file is empty. Retry the operation.')
        )
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        this.logger.error(
          'ResponseBuilder',
          'File not found for success response',
          error as Error,
          { filePath }
        )
        return this.buildError(
          new FileOperationError(
            `Response build failed: file not found at ${filePath}. Verify file was saved correctly.`
          )
        )
      }
      // For timeout or other errors, log warning but continue
      // The file might exist but we couldn't verify in time
      this.logger.warn('ResponseBuilder', 'File verification failed, continuing', {
        error: (error as Error).message,
        filePath,
      })
    }

    const content: MCPSuccessResponse['content'] = []

    // Text content with success message
    content.push({
      type: 'text',
      text: `Image saved successfully: ${fileName}`,
    })

    // Image content with base64 data (if small enough or explicitly requested)
    const includeBase64 = options?.includeBase64 ?? shouldInlineBase64(imageBuffer)
    if (includeBase64) {
      content.push({
        type: 'image',
        data: imageBuffer.toString('base64'),
        mimeType,
      })
    }

    // Resource content with file:// URI
    content.push({
      type: 'resource',
      resource: {
        uri: fileUri,
        name: fileName,
        mimeType,
      },
    })

    return {
      content,
      isError: false,
    }
  }

  /**
   * Builds an error response with structured JSON (ADR-006)
   */
  buildError(error: BaseError | Error, correlationId?: string): MCPErrorResponse {
    const structuredError = convertErrorToStructured(error, correlationId)

    this.logger.error('ResponseBuilder', 'Building error response', error, {
      code: structuredError.code,
      correlationId,
    })

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(structuredError),
        },
      ],
      isError: true,
    }
  }

  /**
   * Builds a text-only response for non-image operations
   */
  buildTextOnly(message: string): McpToolResponse {
    return {
      content: [
        {
          type: 'text',
          text: message,
        },
      ],
      isError: false,
    }
  }

  // ========================================
  // Legacy methods for backward compatibility
  // ========================================

  /**
   * Legacy method: Builds a successful structured content response with file path
   * @deprecated Use buildSuccess instead
   */
  buildSuccessResponse(generationResult: GeneratedImageResult, filePath: string): McpToolResponse {
    const mimeType = getMimeTypeFromPath(filePath)
    const fileName = path.basename(filePath)

    const structuredContent = {
      type: 'resource',
      resource: {
        uri: `file://${filePath}`,
        name: fileName,
        mimeType,
      },
      metadata: {
        model: generationResult.metadata.model,
        processingTime: 0,
        contextMethod: 'structured_prompt',
        timestamp: generationResult.metadata.timestamp.toISOString(),
      },
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(structuredContent),
        },
      ],
      isError: false,
    }
  }

  /**
   * Legacy method: Builds an error response in structured content format
   * @deprecated Use buildError instead
   */
  buildErrorResponse(error: BaseError | Error): McpToolResponse {
    const structuredError = {
      error: convertErrorToStructured(error),
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(structuredError),
        },
      ],
      isError: true,
    }
  }
}

/**
 * Factory function to create a new ResponseBuilder instance
 */
export function createResponseBuilder(config?: { defaultTimeoutMs?: number }): ResponseBuilder {
  return ResponseBuilderImpl.create(config)
}

// Export constants for testing
export const RESPONSE_BUILDER_CONSTANTS = {
  MAX_INLINE_SIZE,
  DEFAULT_TIMEOUT_MS,
  MIME_TYPES,
}
