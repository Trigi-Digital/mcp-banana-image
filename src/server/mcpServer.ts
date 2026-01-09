/**
 * MCP Server implementation
 * Simplified architecture with direct Gemini integration
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import {
  CallToolRequestSchema,
  type CallToolResult,
  ListToolsRequestSchema,
  type ListToolsResult,
} from '@modelcontextprotocol/sdk/types.js'

// Types
import type { GenerateImageParams, MCPServerConfig } from '../types/mcp'

import type { FeatureFlags, PromptEnhancer } from 'src/core/prompt-enhancer'
import { createPromptEnhancer } from 'src/core/prompt-enhancer'
import { validateGenerateImageParams } from 'src/core/validation'
// Business logic
import { type FileManager, createFileManager } from '../business/fileManager'
import {
  type ImageProcessingOptions,
  type ImageProcessor,
  createImageProcessor,
} from '../business/imageProcessor'
import { type ResponseBuilder, createResponseBuilder } from '../business/responseBuilder'

// API clients
import { type GeminiClient, createGeminiClient } from '../api/geminiClient'
import { type GeminiTextClient, createGeminiTextClient } from '../api/geminiTextClient'

// Utilities
import { getConfig } from 'src/shared/config'
import { Logger } from 'src/shared/logger'
import { type SecurityManager, createSecurityManager, sanitizePrompt } from 'src/shared/security'
import { ErrorHandler } from './errorHandler'

// Tool Registry
import {
  ToolNames,
  getRegisteredTools,
  getToolHandler,
  registerToolHandler,
  validateToolNameFormat,
} from 'src/tools'

// Deprecation handling
import { checkDeprecations, mapDeprecatedParams } from 'src/tools/shared/deprecation-handler'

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
        return ErrorHandler.handleError(new Error(`Invalid tool name format: ${name}`))
      }

      // Get handler from registry
      const handler = getToolHandler(name)
      if (!handler) {
        this.logger.warn('mcp-server', 'Unknown tool requested', { name })
        return ErrorHandler.handleError(new Error(`Unknown tool: ${name}`))
      }

      // Execute handler with args
      return await handler(args as Record<string, unknown>)
    } catch (error) {
      this.logger.error('mcp-server', 'Tool execution failed', error as Error)
      return ErrorHandler.handleError(error as Error)
    }
  }

  /**
   * Initialize Gemini clients lazily
   */
  private async initializeClients(): Promise<void> {
    if (this.promptEnhancer && this.geminiClient) return

    const configResult = getConfig()
    if (!configResult.success) {
      throw configResult.error
    }

    // Initialize Gemini Text Client for prompt generation
    if (!this.geminiTextClient) {
      const textClientResult = createGeminiTextClient(configResult.data)
      if (!textClientResult.success) {
        throw textClientResult.error
      }
      this.geminiTextClient = textClientResult.data
    }

    // Initialize Prompt Enhancer
    if (!this.promptEnhancer) {
      this.promptEnhancer = createPromptEnhancer(this.geminiTextClient)
    }

    // Initialize Gemini Client for image generation
    if (!this.geminiClient) {
      const clientResult = createGeminiClient(configResult.data)
      if (!clientResult.success) {
        throw clientResult.error
      }
      this.geminiClient = clientResult.data
    }

    this.logger.info('mcp-server', 'Gemini clients initialized')
  }

  /**
   * Normalize parameter aliases to canonical names
   * Handles common variations that AI clients might send
   */
  private normalizeParams(params: Record<string, unknown>): GenerateImageParams {
    const normalized: Record<string, unknown> = { ...params }

    // Map common aliases to canonical parameter names
    const aliases: Record<string, string> = {
      format: 'outputFormat',
      output_format: 'outputFormat',
      aspect_ratio: 'aspectRatio',
      image_size: 'imageSize',
      file_name: 'fileName',
      input_image_path: 'inputImagePath',
      input_image: 'inputImage',
      input_image_mime_type: 'inputImageMimeType',
      blend_images: 'blendImages',
      maintain_character_consistency: 'maintainCharacterConsistency',
      use_world_knowledge: 'useWorldKnowledge',
      use_google_search: 'useGoogleSearch',
      compression_preset: 'compressionPreset',
      strip_metadata: 'stripMetadata',
    }

    for (const [alias, canonical] of Object.entries(aliases)) {
      if (alias in normalized && !(canonical in normalized)) {
        normalized[canonical] = normalized[alias]
        delete normalized[alias]
      }
    }

    return normalized as unknown as GenerateImageParams
  }

  /**
   * Simplified image generation handler
   */
  private async handleGenerateImage(rawParams: GenerateImageParams) {
    const result = await ErrorHandler.wrapWithResultType(async () => {
      // Check for deprecated parameters (AC6: logs aggregated warning)
      checkDeprecations('generate_image', rawParams as unknown as Record<string, unknown>)

      // Map deprecated parameters to new names for backward compatibility
      const mappedParams = mapDeprecatedParams('generate_image', { ...rawParams } as Record<
        string,
        unknown
      >)

      // Normalize parameter aliases (e.g., format -> outputFormat)
      const params = this.normalizeParams(mappedParams)

      // Validate input
      const validationResult = validateGenerateImageParams(params)
      if (!validationResult.success) {
        throw validationResult.error
      }

      // Sanitize prompt for security (remove injection patterns)
      const sanitizedPrompt = sanitizePrompt(params.prompt)

      // Get configuration
      const configResult = getConfig()
      if (!configResult.success) {
        throw configResult.error
      }

      // Initialize clients
      await this.initializeClients()

      // Handle input image if provided
      let inputImageData: string | undefined
      if (params.inputImagePath) {
        const imageBuffer = await fs.readFile(params.inputImagePath)
        inputImageData = imageBuffer.toString('base64')
      }

      // Generate enhanced prompt using PromptEnhancer (unless skipped)
      let structuredPrompt = sanitizedPrompt
      if (!configResult.data.skipPromptEnhancement && this.promptEnhancer) {
        const features: FeatureFlags = {}
        if (params.maintainCharacterConsistency !== undefined) {
          features.maintainCharacterConsistency = params.maintainCharacterConsistency
        }
        if (params.blendImages !== undefined) {
          features.blendImages = params.blendImages
        }
        if (params.useWorldKnowledge !== undefined) {
          features.useWorldKnowledge = params.useWorldKnowledge
        }
        if (params.useGoogleSearch !== undefined) {
          features.useGoogleSearch = params.useGoogleSearch
        }

        const promptResult = await this.promptEnhancer.enhance(sanitizedPrompt, {
          features,
          ...(inputImageData !== undefined && { inputImageData }),
          ...(params.purpose !== undefined && { purpose: params.purpose }),
        })

        if (promptResult.success) {
          structuredPrompt = promptResult.data.enhancedPrompt

          this.logger.info('mcp-server', 'Prompt enhanced', {
            originalLength: sanitizedPrompt.length,
            enhancedLength: structuredPrompt.length,
            selectedPractices: promptResult.data.selectedPractices,
            ...(promptResult.data.detectedPlatform && {
              detectedPlatform: promptResult.data.detectedPlatform,
              suggestedAspectRatio: promptResult.data.suggestedAspectRatio,
            }),
          })
        } else {
          this.logger.warn('mcp-server', 'Using original prompt', {
            error: promptResult.error.message,
          })
        }
      } else if (configResult.data.skipPromptEnhancement) {
        this.logger.info('mcp-server', 'Prompt enhancement skipped (SKIP_PROMPT_ENHANCEMENT=true)')
      }

      // Generate image using Gemini 2.5 Flash Image Preview
      if (!this.geminiClient) {
        throw new Error('Gemini client not initialized')
      }

      const generationResult = await this.geminiClient.generateImage({
        prompt: structuredPrompt,
        ...(inputImageData && { inputImage: inputImageData }),
        ...(params.aspectRatio && { aspectRatio: params.aspectRatio }),
        ...(params.imageSize && { imageSize: params.imageSize }),
        ...(params.useGoogleSearch !== undefined && { useGoogleSearch: params.useGoogleSearch }),
      })

      if (!generationResult.success) {
        throw generationResult.error
      }

      // Process image format conversion if needed
      const outputFormat = params.outputFormat || 'png'
      const compressionPreset = params.compressionPreset || 'balanced'
      const stripMetadata = params.stripMetadata !== false // default true

      let finalImageBuffer = generationResult.data.imageData
      let finalExtension = '.png'
      const startTime = Date.now()

      // F3: Also process when stripMetadata is explicitly false (to preserve metadata)
      // or when stripMetadata is true (default) to ensure metadata is stripped
      const needsProcessing =
        outputFormat !== 'png' ||
        compressionPreset !== 'balanced' ||
        params.quality !== undefined ||
        params.stripMetadata !== undefined // F3: Explicit stripMetadata requires processing

      if (needsProcessing) {
        if (!this.imageProcessor) {
          throw new Error('Image processor not initialized')
        }

        const processingOptions: ImageProcessingOptions = {
          outputFormat,
          compressionPreset,
          stripMetadata,
          ...(params.quality !== undefined && { quality: params.quality }),
        }

        const processResult = await this.imageProcessor.processImage(
          generationResult.data.imageData,
          processingOptions
        )

        if (!processResult.success) {
          throw processResult.error
        }

        finalImageBuffer = processResult.data.buffer
        finalExtension = processResult.data.extension

        this.logger.info('mcp-server', 'Image processed', {
          processingTimeMs: Date.now() - startTime,
          originalSize: processResult.data.originalSize,
          processedSize: processResult.data.processedSize,
          compressionRatio: `${processResult.data.compressionRatio}%`,
          format: outputFormat,
        })
      }

      // F9: Extract basename from fileName to prevent directory traversal
      // F11: Increase random range from 1000 to 1000000 for better uniqueness
      const sanitizedFileName = params.fileName
        ? path
            .basename(params.fileName)
            .replace(/\.[^.]+$/, '') // Remove path and extension
        : `image-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
      const fileName = `${sanitizedFileName}${finalExtension}`

      const outputPath = path.join(configResult.data.imageOutputDir, fileName)

      const sanitizedPath = this.securityManager.sanitizeFilePath(outputPath)
      if (!sanitizedPath.success) {
        throw sanitizedPath.error
      }

      const saveResult = await this.fileManager.saveImage(finalImageBuffer, {
        outputPath: sanitizedPath.data,
      })
      if (!saveResult.success) {
        throw saveResult.error
      }

      // Build response using legacy method for compatibility
      // TODO: Migrate to buildSuccess() when MCP SDK types are updated to support resource content
      return this.responseBuilder.buildSuccessResponse(
        generationResult.data,
        saveResult.data.filePath
      )
    }, 'image-generation')

    if (result.ok) {
      return result.value
    }

    return this.responseBuilder.buildErrorResponse(result.error)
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
    // Register generate_image handler
    registerToolHandler(ToolNames.GENERATE_IMAGE, async (args) => {
      return this.handleGenerateImage(args as GenerateImageParams)
    })

    // Register generate_image_pro handler (same as generate_image for now)
    registerToolHandler(ToolNames.GENERATE_IMAGE_PRO, async (args) => {
      return this.handleGenerateImage(args as GenerateImageParams)
    })

    this.logger.info('mcp-server', 'Tool handlers registered', {
      tools: [ToolNames.GENERATE_IMAGE, ToolNames.GENERATE_IMAGE_PRO],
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
