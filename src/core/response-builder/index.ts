/**
 * Response Builder Module - Public Exports
 *
 * Re-exports all public API from the response builder module.
 * Part of Layer 1 (Core) - depends only on shared/ layer.
 *
 * NO LOGIC IN THIS FILE - exports only
 */

// Types (interfaces and type aliases)
export type {
  BuildSuccessOptions,
  MCPSuccessResponse,
  MCPErrorResponse,
  MCPResponse,
  ResponseBuilder,
  ResponseBuilderConfig,
} from './types'

// Constants
export { RESPONSE_BUILDER_CONSTANTS } from './types'

// Factory function
export { createResponseBuilder } from './response-builder'
