/**
 * MCP Server implementation
 * Simplified architecture with direct Gemini integration
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import {
  CallToolRequestSchema,
  type CallToolResult,
  ListToolsRequestSchema,
  type ListToolsResult,
} from '@modelcontextprotocol/sdk/types.js'

// Types
import type { MCPServerConfig } from 'src/shared/types/mcp'

// Business logic
import { type FileManager, createFileManager } from 'src/core/file-manager'
import { type ImageProcessor, createImageProcessor } from 'src/core/image-processor'
import type { PromptEnhancer } from 'src/core/prompt-enhancer'
import { type ResponseBuilder, createResponseBuilder } from 'src/core/response-builder'

// API clients (use core provider types)
import type { ImageProvider as GeminiClient } from 'src/core/providers'
import type { GeminiTextClient } from 'src/core/providers/gemini'

// Utilities
import { Logger } from 'src/shared/logger'
import { type SecurityManager, createSecurityManager } from 'src/shared/security'
import { ErrorHandler } from './errorHandler'

// Tool Registry
import {
  ToolNames,
  getRegisteredTools,
  getToolHandler,
  registerToolHandler,
  validateToolNameFormat,
} from 'src/tools'

import { handleAnalyzeImage } from 'src/tools/analyze-image'
import { handleBlendImages } from 'src/tools/blend-images'
import { handleConvertImage } from 'src/tools/convert-image'
import { handleEditImage } from 'src/tools/edit-image'
import { handleGenerateCharacterSet } from 'src/tools/generate-character-set'
import { handleGenerateIcon } from 'src/tools/generate-icon'
// Import handler from generate-image tool module
import { handleGenerateImage } from 'src/tools/generate-image'
import { handleGenerateImagePro } from 'src/tools/generate-image-pro'
import { handleGenerateInfographic } from 'src/tools/generate-infographic'
import { handleGenerateLogo } from 'src/tools/generate-logo'
import { handleGenerateProduct } from 'src/tools/generate-product'
import { handleGenerateSocialMedia } from 'src/tools/generate-social-media'
import { handleGenerateUgc } from 'src/tools/generate-ugc'
import { handleRemoveBackground } from 'src/tools/remove-background'
import { handleResizeImage } from 'src/tools/resize-image'
import { handleStyleTransfer } from 'src/tools/style-transfer'

/**
 * Default MCP server configuration
 */
const DEFAULT_CONFIG: MCPServerConfig = {
  name: 'mcp-banana-image-server',
  version: '0.1.0',
  defaultOutputDir: './output',
}

/**
 * Simplified MCP server
 */
export class MCPServerImpl {
  private config: MCPServerConfig
  private server: Server | null = null
  private logger: Logger
  private fileManager: FileManager
  private responseBuilder: ResponseBuilder
  private securityManager: SecurityManager
  private promptEnhancer: PromptEnhancer | null = null
  private geminiTextClient: GeminiTextClient | null = null
  private geminiClient: GeminiClient | null = null
  private imageProcessor: ImageProcessor | null = null

  constructor(config: Partial<MCPServerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config }
    this.logger = new Logger()
    this.fileManager = createFileManager()
    this.responseBuilder = createResponseBuilder()
    this.securityManager = createSecurityManager()
    this.imageProcessor = createImageProcessor()
  }

  /**
   * Get server info
   */
  public getServerInfo() {
    return {
      name: this.config.name,
      version: this.config.version,
    }
  }

  /**
   * Get list of registered tools from the tool registry
   */
  public getToolsList(): ListToolsResult {
    return {
      tools: getRegisteredTools(),
    }
  }

  /**
   * Tool execution via registry lookup
   * Validates tool name format for security before handler lookup
   */
  public async callTool(name: string, args: unknown): Promise<CallToolResult> {
    try {
      // Security: Validate tool name format (alphanumeric + underscore only)
      if (!validateToolNameFormat(name)) {
        this.logger.warn('mcp-server', 'Invalid tool name format rejected', { name })
        return ErrorHandler.handleError(
          new Error(`Invalid tool name format: ${name}`)
        ) as CallToolResult
      }

      // Get handler from registry
      const handler = getToolHandler(name)
      if (!handler) {
        this.logger.warn('mcp-server', 'Unknown tool requested', { name })
        return ErrorHandler.handleError(new Error(`Unknown tool: ${name}`)) as CallToolResult
      }

      // Execute handler with args
      return await handler(args as Record<string, unknown>)
    } catch (error) {
      this.logger.error('mcp-server', 'Tool execution failed', error as Error)
      return ErrorHandler.handleError(error as Error) as CallToolResult
    }
  }

  /**
   * Initialize MCP server with tool handlers
   */
  public initialize(): Server {
    this.server = new Server(
      {
        name: this.config.name,
        version: this.config.version,
      },
      {
        capabilities: {
          tools: {},
        },
      }
    )

    // Register tool handlers to the tool registry
    this.registerToolHandlers()

    // Setup MCP protocol handlers
    this.setupHandlers()

    return this.server
  }

  /**
   * Register tool handlers to the tool registry
   * This connects the server's internal handlers with the registry
   */
  private registerToolHandlers(): void {
    // Create shared dependencies for handlers
    // Only include properties that are defined to satisfy exactOptionalPropertyTypes
    const deps: Record<string, unknown> = {
      logger: this.logger,
      fileManager: this.fileManager,
      responseBuilder: this.responseBuilder,
      securityManager: this.securityManager,
      imageProcessor: this.imageProcessor!,
    }

    // Only add optional dependencies if they exist
    if (this.promptEnhancer) {
      deps['promptEnhancer'] = this.promptEnhancer
    }
    if (this.geminiClient) {
      deps['geminiClient'] = this.geminiClient
    }
    if (this.geminiTextClient) {
      deps['geminiTextClient'] = this.geminiTextClient
    }

    // Register generate_image handler using the new handler module
    registerToolHandler(ToolNames.GENERATE_IMAGE, async (args) => {
      const result = await handleGenerateImage(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_image_pro handler using the handler module
    registerToolHandler(ToolNames.GENERATE_IMAGE_PRO, async (args) => {
      const result = await handleGenerateImagePro(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register edit_image handler using the handler module
    registerToolHandler(ToolNames.EDIT_IMAGE, async (args) => {
      const result = await handleEditImage(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register convert_image handler using the handler module
    registerToolHandler(ToolNames.CONVERT_IMAGE, async (args) => {
      const result = await handleConvertImage(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register resize_image handler using the handler module
    registerToolHandler(ToolNames.RESIZE_IMAGE, async (args) => {
      const result = await handleResizeImage(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_logo handler using the handler module
    registerToolHandler(ToolNames.GENERATE_LOGO, async (args) => {
      const result = await handleGenerateLogo(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_icon handler using the handler module
    registerToolHandler(ToolNames.GENERATE_ICON, async (args) => {
      const result = await handleGenerateIcon(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_product handler using the handler module
    registerToolHandler(ToolNames.GENERATE_PRODUCT, async (args) => {
      const result = await handleGenerateProduct(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_social_media handler using the handler module
    registerToolHandler(ToolNames.GENERATE_SOCIAL_MEDIA, async (args) => {
      const result = await handleGenerateSocialMedia(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_ugc handler using the handler module
    registerToolHandler(ToolNames.GENERATE_UGC, async (args) => {
      const result = await handleGenerateUgc(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register remove_background handler using the handler module
    registerToolHandler(ToolNames.REMOVE_BACKGROUND, async (args) => {
      const result = await handleRemoveBackground(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register analyze_image handler using the handler module
    registerToolHandler(ToolNames.ANALYZE_IMAGE, async (args) => {
      const result = await handleAnalyzeImage(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register blend_images handler using the handler module
    registerToolHandler(ToolNames.BLEND_IMAGES, async (args) => {
      const result = await handleBlendImages(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_infographic handler using the handler module
    registerToolHandler(ToolNames.GENERATE_INFOGRAPHIC, async (args) => {
      const result = await handleGenerateInfographic(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register generate_character_set handler using the handler module
    registerToolHandler(ToolNames.GENERATE_CHARACTER_SET, async (args) => {
      const result = await handleGenerateCharacterSet(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    // Register style_transfer handler using the handler module
    registerToolHandler(ToolNames.STYLE_TRANSFER, async (args) => {
      const result = await handleStyleTransfer(args as Record<string, unknown>, deps)
      if (result.success) {
        return result.data
      }
      return this.responseBuilder.buildErrorResponse(result.error) as CallToolResult
    })

    this.logger.info('mcp-server', 'Tool handlers registered', {
      tools: [
        ToolNames.GENERATE_IMAGE,
        ToolNames.GENERATE_IMAGE_PRO,
        ToolNames.EDIT_IMAGE,
        ToolNames.CONVERT_IMAGE,
        ToolNames.RESIZE_IMAGE,
        ToolNames.GENERATE_LOGO,
        ToolNames.GENERATE_ICON,
        ToolNames.GENERATE_PRODUCT,
        ToolNames.GENERATE_SOCIAL_MEDIA,
        ToolNames.GENERATE_UGC,
        ToolNames.REMOVE_BACKGROUND,
        ToolNames.ANALYZE_IMAGE,
        ToolNames.BLEND_IMAGES,
        ToolNames.GENERATE_INFOGRAPHIC,
        ToolNames.GENERATE_CHARACTER_SET,
        ToolNames.STYLE_TRANSFER,
      ],
    })
  }

  /**
   * Setup MCP protocol handlers
   */
  private setupHandlers(): void {
    if (!this.server) {
      throw new Error('Server not initialized')
    }

    // Register tool list handler
    this.server.setRequestHandler(ListToolsRequestSchema, async (): Promise<ListToolsResult> => {
      return this.getToolsList()
    })

    // Register tool call handler
    this.server.setRequestHandler(
      CallToolRequestSchema,
      async (request): Promise<CallToolResult> => {
        const { name, arguments: args } = request.params
        const result = await this.callTool(name, args)
        const response: CallToolResult = {
          content: result.content,
        }
        if (result.structuredContent) {
          response.structuredContent = result.structuredContent as { [x: string]: unknown }
        }
        return response
      }
    )
  }
}

/**
 * Factory function to create MCP server
 */
export function createMCPServer(config: Partial<MCPServerConfig> = {}) {
  return new MCPServerImpl(config)
}
