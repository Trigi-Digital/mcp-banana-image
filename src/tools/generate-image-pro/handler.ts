/**
 * Generate Image Pro Tool Handler
 *
 * Thin wrapper around generate-image handler providing full parameter access.
 * Implements ADR-002 tool organization pattern.
 *
 * @module tools/generate-image-pro/handler
 */

import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import type { BaseError, Result } from 'src/shared/result-types'
import type { GenerateImageDeps } from 'src/tools/generate-image/handler'
import { handleGenerateImage } from 'src/tools/generate-image/handler'

/**
 * Handles the generate_image_pro tool execution.
 *
 * This handler delegates to the generate_image handler since both tools
 * share the same underlying implementation. The differentiation is in:
 * - Tool description (for AI agent routing)
 * - Default behavior expectations (pro = power users, all params available)
 *
 * @param rawParams - Raw input parameters (before validation)
 * @param deps - Handler dependencies (defaults created if not provided)
 * @returns Result with CallToolResult on success or BaseError on failure
 */
export async function handleGenerateImagePro(
  rawParams: Record<string, unknown>,
  deps?: Partial<GenerateImageDeps>
): Promise<Result<CallToolResult, BaseError>> {
  // Delegate to generate-image handler
  // Both tools use identical logic - differentiation is only in tool description
  return handleGenerateImage(rawParams, deps)
}

// Re-export types for convenience
export type { GenerateImageDeps } from 'src/tools/generate-image/handler'
