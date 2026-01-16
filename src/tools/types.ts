/**
 * Tool Types
 *
 * Type definitions for the tool registry system.
 *
 * @module tools/types
 */

import type { CallToolResult, Tool } from '@modelcontextprotocol/sdk/types.js'

/**
 * Tool category for organization
 */
export type ToolCategory = 'generation' | 'editing' | 'conversion' | 'utility'

/**
 * Tool phase indicating when the tool was introduced
 */
export type ToolPhase = 1 | 2 | 3 | 4

/**
 * Tool metadata for extensibility
 */
export interface ToolMetadata {
  /** Category for grouping tools */
  category: ToolCategory
  /** Phase when the tool was introduced */
  phase: ToolPhase
  /** Whether the tool is experimental */
  experimental: boolean
  /** Version when the tool was added */
  addedInVersion: string
}

/**
 * Tool handler function signature
 */
export type ToolHandler = (args: Record<string, unknown>) => Promise<CallToolResult>

/**
 * Complete tool definition including handler and metadata
 */
export interface ToolDefinition {
  /** Tool definition for MCP (name, description, inputSchema) */
  tool: Tool
  /** Handler function for tool invocation */
  handler: ToolHandler
  /** Tool metadata for organization */
  metadata: ToolMetadata
}

/**
 * Type-safe tool names enum
 */
export const ToolNames = {
  GENERATE_IMAGE: 'generate_image',
  GENERATE_IMAGE_PRO: 'generate_image_pro',
  EDIT_IMAGE: 'edit_image',
  CONVERT_IMAGE: 'convert_image',
  RESIZE_IMAGE: 'resize_image',
  GENERATE_LOGO: 'generate_logo',
  GENERATE_ICON: 'generate_icon',
  GENERATE_PRODUCT: 'generate_product',
  GENERATE_SOCIAL_MEDIA: 'generate_social_media',
  GENERATE_UGC: 'generate_ugc',
  REMOVE_BACKGROUND: 'remove_background',
  ANALYZE_IMAGE: 'analyze_image',
  BLEND_IMAGES: 'blend_images',
  GENERATE_INFOGRAPHIC: 'generate_infographic',
  GENERATE_CHARACTER_SET: 'generate_character_set',
  STYLE_TRANSFER: 'style_transfer',
} as const

/**
 * Union type of all valid tool names
 */
export type ToolName = (typeof ToolNames)[keyof typeof ToolNames]

/**
 * Type guard to check if a string is a valid tool name
 */
export function isValidToolName(name: string): name is ToolName {
  return Object.values(ToolNames).includes(name as ToolName)
}

/**
 * Validates that a tool name contains only allowed characters
 * (alphanumeric and underscore) for security
 */
export function validateToolNameFormat(name: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)
}
