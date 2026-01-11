/**
 * Response Builder Module - Type Definitions
 *
 * Contains type definitions for MCP response building.
 * Part of Layer 1 (Core) - depends only on shared/ layer.
 */

import type { GenerationResult } from 'src/core/contracts'
import type { BaseError } from 'src/shared/result-types'
import type { McpToolResponse } from 'src/shared/types/mcp'

/**
 * Options for building success response
 */
export interface BuildSuccessOptions {
  includeBase64?: boolean
  processingTimeMs?: number
}

/**
 * MCP Success Response with multiple content types (ADR-005)
 *
 * Content types follow MCP SDK CallToolResultSchema:
 * - text: Simple text content
 * - image: Inline base64 image with mimeType
 * - resource: Embedded resource with uri and either text or blob content
 */
export interface MCPSuccessResponse {
  content: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string }
    | { type: 'resource'; resource: { uri: string; mimeType?: string; blob: string } }
    | { type: 'resource'; resource: { uri: string; mimeType?: string; text: string } }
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
  buildSuccessResponse(generationResult: GenerationResult, filePath: string): McpToolResponse
  buildErrorResponse(error: BaseError | Error): McpToolResponse
}

/**
 * Configuration for ResponseBuilder
 */
export interface ResponseBuilderConfig {
  defaultTimeoutMs?: number
}

/**
 * Constants for response building
 */
export const RESPONSE_BUILDER_CONSTANTS = {
  MAX_INLINE_SIZE: 100 * 1024, // 100KB - maximum size for inline base64
  DEFAULT_TIMEOUT_MS: 30000, // 30 seconds
  MIME_TYPES: {
    PNG: 'image/png',
    JPEG: 'image/jpeg',
    WEBP: 'image/webp',
    AVIF: 'image/avif',
  },
} as const
