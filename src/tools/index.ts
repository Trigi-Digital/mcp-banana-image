/**
 * Tool Registry
 *
 * Central registry for all MCP tools.
 * Provides tool discovery and handler lookup.
 *
 * @module tools
 */

import type { CallToolResult, Tool } from '@modelcontextprotocol/sdk/types.js'
import { type ToolDescriptionConfig, buildToolDescription } from './shared/description-builder'
import { zodToMcpInputSchema } from './shared/schema-utils'
import {
  type ToolDefinition,
  type ToolHandler,
  type ToolName,
  ToolNames,
  isValidToolName,
  validateToolNameFormat,
} from './types'

import { convertImageSchema } from './convert-image/schema'
import { editImageSchema } from './edit-image/schema'
import { generateImageProSchema } from './generate-image-pro/schema'
// Import schemas
import { generateImageSchema } from './generate-image/schema'

// Tool description configurations following ADR-003
const toolDescriptions: Record<ToolName, ToolDescriptionConfig> = {
  [ToolNames.GENERATE_IMAGE]: {
    useCase:
      'Generate images from simple text prompts with automatic prompt enhancement for professional results.',
    whenToUse: [
      'User wants a quick image from a simple description',
      'No advanced parameters are needed',
      'User is not a prompt engineering expert',
    ],
    notFor: [
      { scenario: 'Fine-grained control over image parameters', alternative: 'generate_image_pro' },
      { scenario: 'Editing existing images', alternative: 'edit_image' },
      { scenario: 'Format conversion only', alternative: 'convert_image' },
    ],
    example: 'Create a hero image for a coffee shop website',
  },
  [ToolNames.GENERATE_IMAGE_PRO]: {
    useCase:
      'Generate images with full control over all parameters for power users and precise requirements.',
    whenToUse: [
      'Need specific aspect ratio, size, or compression settings',
      'Working with reference images or character consistency',
      'Precise control over output format and quality is required',
      'Professional or technical use requiring all available options',
    ],
    notFor: [
      {
        scenario: 'Simple image generation without specific requirements',
        alternative: 'generate_image',
      },
      { scenario: 'Modifying existing images', alternative: 'edit_image' },
    ],
    example: 'Generate a 4K product photo in 16:9 aspect ratio with WebP lossless output',
  },
  [ToolNames.EDIT_IMAGE]: {
    useCase: 'Edit existing images using natural language instructions.',
    whenToUse: [
      'Modifying an existing image',
      'Adding or removing elements from a photo',
      'Changing backgrounds or styles',
      'Enhancing or retouching images',
    ],
    notFor: [
      { scenario: 'Creating new images from scratch', alternative: 'generate_image' },
      { scenario: 'Format conversion without AI changes', alternative: 'convert_image' },
    ],
    example: 'Remove the background from this product photo',
  },
  [ToolNames.CONVERT_IMAGE]: {
    useCase: 'Convert images between formats without AI processing.',
    whenToUse: [
      'Converting image format (PNG to WebP, JPEG to PNG, etc.)',
      'Optimizing file size with compression settings',
      'Batch format standardization',
    ],
    notFor: [
      { scenario: 'AI-powered image generation', alternative: 'generate_image' },
      { scenario: 'Content modification with AI', alternative: 'edit_image' },
    ],
    example: 'Convert photo.png to WebP format with 80% quality',
  },
}

/**
 * Creates a "not implemented" stub handler for tools that are planned but not yet available.
 * Used for edit_image (Story 2.2) and convert_image (Story 3.2).
 *
 * @param toolName - The tool name for the error message
 * @param comingIn - Description of when the tool will be available
 * @returns A handler that returns a structured "not implemented" error
 */
const notImplementedHandler = (toolName: string, comingIn: string): ToolHandler => {
  return async (): Promise<CallToolResult> => ({
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'NotImplementedError',
          message: `Tool ${toolName} is not yet implemented. ${comingIn}`,
          code: 'NOT_IMPLEMENTED',
          suggestion: 'This feature is coming in a future release. Use generate_image for now.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  })
}

/**
 * Placeholder handler for generate_image.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * The placeholder exists to satisfy the registry type requirements.
 * If you see "not initialized" errors, ensure initialize() was called on the MCP server.
 */
const generateImageHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_image_pro.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateImageProHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Stub handler for edit_image - placeholder that gets replaced at runtime.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const editImageHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Stub handler for convert_image - returns "not implemented" response.
 * Full implementation coming in Story 3.2 (Convert Image Tool).
 */
const convertImageHandler: ToolHandler = notImplementedHandler(
  'convert_image',
  'Coming in Story 3.2 (Convert Image Tool).'
)

/**
 * Internal tool registry
 */
const toolRegistry: Map<ToolName, ToolDefinition> = new Map([
  [
    ToolNames.GENERATE_IMAGE,
    {
      tool: {
        name: ToolNames.GENERATE_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_IMAGE]),
        inputSchema: zodToMcpInputSchema(generateImageSchema, 'GenerateImageInput'),
      },
      handler: generateImageHandler,
      metadata: {
        category: 'generation',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_IMAGE_PRO,
    {
      tool: {
        name: ToolNames.GENERATE_IMAGE_PRO,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_IMAGE_PRO]),
        inputSchema: zodToMcpInputSchema(generateImageProSchema, 'GenerateImageProInput'),
      },
      handler: generateImageProHandler,
      metadata: {
        category: 'generation',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
  [
    ToolNames.EDIT_IMAGE,
    {
      tool: {
        name: ToolNames.EDIT_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.EDIT_IMAGE]),
        inputSchema: zodToMcpInputSchema(editImageSchema, 'EditImageInput'),
      },
      handler: editImageHandler,
      metadata: {
        category: 'editing',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
  [
    ToolNames.CONVERT_IMAGE,
    {
      tool: {
        name: ToolNames.CONVERT_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.CONVERT_IMAGE]),
        inputSchema: zodToMcpInputSchema(convertImageSchema, 'ConvertImageInput'),
      },
      handler: convertImageHandler,
      metadata: {
        category: 'conversion',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
])

/**
 * Gets all registered tools for MCP ListToolsResult
 *
 * @returns Array of Tool definitions for MCP
 */
export function getRegisteredTools(): Tool[] {
  return Array.from(toolRegistry.values()).map((def) => def.tool)
}

/**
 * Gets a tool handler by name
 *
 * @param name - The tool name to look up
 * @returns The tool handler or undefined if not found
 */
export function getToolHandler(name: string): ToolHandler | undefined {
  // Security: validate tool name format
  if (!validateToolNameFormat(name)) {
    return undefined
  }

  if (!isValidToolName(name)) {
    return undefined
  }

  const definition = toolRegistry.get(name)
  return definition?.handler
}

/**
 * Gets a complete tool definition by name
 *
 * @param name - The tool name to look up
 * @returns The complete tool definition or undefined
 */
export function getToolDefinition(name: string): ToolDefinition | undefined {
  if (!isValidToolName(name)) {
    return undefined
  }
  return toolRegistry.get(name)
}

/**
 * Gets all tool definitions (for testing/inspection)
 *
 * @returns Array of all tool definitions
 */
export function getAllToolDefinitions(): ToolDefinition[] {
  return Array.from(toolRegistry.values())
}

/**
 * Registers a custom tool handler (for testing or dynamic registration)
 *
 * @param name - Tool name (must be valid and already registered)
 * @param handler - New handler to register
 * @returns true if successful, false if tool not found
 */
export function registerToolHandler(name: ToolName, handler: ToolHandler): boolean {
  const definition = toolRegistry.get(name)
  if (!definition) {
    return false
  }

  toolRegistry.set(name, {
    ...definition,
    handler,
  })
  return true
}

// Re-export types and utilities
export {
  type ToolDefinition,
  type ToolHandler,
  type ToolName,
  type ToolCategory,
  type ToolPhase,
  type ToolMetadata,
  ToolNames,
  isValidToolName,
  validateToolNameFormat,
} from './types'

export { buildToolDescription, type ToolDescriptionConfig } from './shared/description-builder'
export { zodToMcpInputSchema } from './shared/schema-utils'
