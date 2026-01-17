import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MCPServerImpl, createMCPServer } from '../mcpServer'

// Mock the core providers module (source of truth)
vi.mock('src/core/providers', () => {
  return {
    createGeminiClient: vi.fn().mockImplementation(() => {
      const mockClient = {
        generateImage: vi.fn().mockResolvedValue({
          success: true,
          data: {
            imageData: Buffer.from('mock-image-data', 'utf-8'),
            mimeType: 'image/png',
            metadata: {
              model: 'gemini-3-pro-image-preview-preview',
              prompt: 'test prompt',
              timestamp: new Date(),
              inputImageProvided: false,
            },
          },
        }),
      }
      return { success: true, data: mockClient }
    }),
    resetGeminiClient: vi.fn(),
    createGeminiTextClient: vi.fn().mockImplementation(() => {
      const mockTextClient = {
        generateText: vi.fn().mockResolvedValue({
          success: true,
          data: 'Enhanced prompt for image generation',
        }),
        validateConnection: vi.fn().mockResolvedValue({ success: true }),
      }
      return { success: true, data: mockTextClient }
    }),
    resetGeminiTextClient: vi.fn(),
  }
})

// Mock the FileManager for unit tests
vi.mock('src/core/file-manager', () => {
  return {
    createFileManager: vi.fn().mockImplementation(() => {
      return {
        saveImage: vi.fn().mockResolvedValue({
          success: true,
          data: './test-output/test-image.png',
        }),
        ensureDirectoryExists: vi.fn().mockReturnValue({
          success: true,
          data: undefined,
        }),
        generateFileName: vi.fn().mockReturnValue('test-image.png'),
      }
    }),
  }
})

// Mock the ImageProcessor for unit tests
vi.mock('src/core/image-processor', () => {
  return {
    createImageProcessor: vi.fn().mockImplementation(() => {
      return {
        convert: vi.fn().mockResolvedValue({
          success: true,
          data: {
            buffer: Buffer.from('processed-image-data', 'utf-8'),
            format: 'png',
            size: 1024,
          },
        }),
        processImage: vi.fn().mockResolvedValue({
          success: true,
          data: {
            buffer: Buffer.from('processed-image-data', 'utf-8'),
            format: 'png',
            mimeType: 'image/png',
            extension: '.png',
            originalSize: 2048,
            processedSize: 1024,
            compressionRatio: 50,
          },
        }),
      }
    }),
    // Export constants required by schema files
    OUTPUT_FORMATS: ['png', 'jpeg', 'webp', 'avif'] as const,
    COMPRESSION_PRESETS: ['lossless', 'high', 'balanced', 'maximum'] as const,
    RESIZE_FIT_MODES: ['cover', 'contain', 'fill', 'inside', 'outside'] as const,
    FORMAT_EXTENSIONS: { png: '.png', jpeg: '.jpg', webp: '.webp', avif: '.avif' },
    FORMAT_MIME_TYPES: {
      png: 'image/png',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      avif: 'image/avif',
    },
  }
})

// Mock the ResponseBuilder for unit tests
vi.mock('src/core/response-builder', () => {
  return {
    createResponseBuilder: vi.fn().mockImplementation(() => {
      return {
        buildSuccessResponse: vi.fn().mockReturnValue({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                type: 'resource',
                resource: {
                  uri: 'file://./test-output/test-image.png',
                  name: 'test-image.png',
                  mimeType: 'image/png',
                },
                metadata: {
                  model: 'gemini-3-pro-image-preview-preview',
                  prompt: 'test prompt',
                  mimeType: 'image/png',
                  timestamp: new Date().toISOString(),
                  inputImageProvided: false,
                  processingTime: 1500,
                },
              }),
            },
          ],
          isError: false,
        }),
        buildErrorResponse: vi.fn().mockImplementation((error) => {
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  error: {
                    code: error.code || 'INPUT_VALIDATION_ERROR',
                    message:
                      error.message ||
                      'Prompt must be between 1 and 4000 characters. Current length: 0',
                    suggestion:
                      error.suggestion ||
                      'Please provide a descriptive prompt for image generation.',
                  },
                }),
              },
            ],
            isError: true,
          }
        }),
      }
    }),
  }
})

// Mock the InputValidator for unit tests
vi.mock('src/core/validation', async () => {
  const originalModule = await vi.importActual('src/core/validation')
  const { Err, Ok, InputValidationError } = await vi.importActual('src/shared/result-types')

  return {
    ...originalModule,
    validateGenerateImageParams: vi.fn().mockImplementation((args) => {
      if (!args.prompt || args.prompt === '') {
        return Err(
          new InputValidationError(
            'Prompt must be between 1 and 4000 characters. Current length: 0',
            'Please provide a descriptive prompt for image generation.'
          )
        )
      }
      return Ok({
        prompt: args.prompt,
        fileName: args.fileName,
        inputImagePath: args.inputImagePath,
        blendImages: args.blendImages,
        maintainCharacterConsistency: args.maintainCharacterConsistency,
        useWorldKnowledge: args.useWorldKnowledge,
      })
    }),
  }
})

// Basic tests for MCP server startup and tool registration
describe('MCP Server', () => {
  let originalApiKey: string | undefined

  beforeEach(() => {
    // Set up environment for testing
    originalApiKey = process.env.GEMINI_API_KEY
    process.env.GEMINI_API_KEY = 'test-api-key-unit-tests'
    process.env.IMAGE_OUTPUT_DIR = './test-output'
  })

  // Restore environment after tests
  afterEach(() => {
    if (originalApiKey !== undefined) {
      process.env.GEMINI_API_KEY = originalApiKey
    } else {
      process.env.GEMINI_API_KEY = undefined
    }
  })
  it('should create MCP server instance', async () => {
    // Arrange & Act
    const mcpServer = createMCPServer()

    // Assert: Verify that server is created successfully
    expect(mcpServer).toBeInstanceOf(MCPServerImpl)
    expect(mcpServer).toBeDefined()

    // Verify that server info is set correctly
    const serverInfo = mcpServer.getServerInfo()
    expect(serverInfo.name).toBe('mcp-banana-image-server')
    expect(serverInfo.version).toBe('0.1.0')
  })

  it('should register all Phase 1, Phase 2 and Phase 3 tools', async () => {
    // Arrange
    const mcpServer = createMCPServer()

    // Act: Get tool list
    const toolsList = mcpServer.getToolsList()

    // Assert: Verify that all tools are registered
    expect(toolsList.tools).toHaveLength(16)

    const toolNames = toolsList.tools.map((t) => t.name)
    expect(toolNames).toContain('generate_image')
    expect(toolNames).toContain('generate_image_pro')
    expect(toolNames).toContain('edit_image')
    expect(toolNames).toContain('convert_image')
    expect(toolNames).toContain('resize_image')
    expect(toolNames).toContain('generate_logo')
    expect(toolNames).toContain('generate_icon')
    expect(toolNames).toContain('generate_product')
    expect(toolNames).toContain('generate_social_media')
    expect(toolNames).toContain('generate_ugc')
    expect(toolNames).toContain('remove_background')
    expect(toolNames).toContain('analyze_image')
    expect(toolNames).toContain('blend_images')
    expect(toolNames).toContain('generate_infographic')
    expect(toolNames).toContain('generate_character_set')
    expect(toolNames).toContain('style_transfer')

    // Verify generate_image tool has ADR-003 compliant description
    const generateImageTool = toolsList.tools.find((t) => t.name === 'generate_image')
    expect(generateImageTool).toBeDefined()
    expect(generateImageTool?.description).toContain('Use this when:')
    expect(generateImageTool?.description).toContain('NOT for:')
    expect(generateImageTool?.description).toContain('Example:')
    expect(generateImageTool?.inputSchema).toBeDefined()

    // Verify basic schema structure
    const schema = generateImageTool?.inputSchema
    expect(schema?.type).toBe('object')
    expect(schema?.properties).toHaveProperty('prompt')
    expect(schema?.required).toContain('prompt')
  })

  it('should return file URI when no fileName is specified', async () => {
    // Arrange
    const mcpServer = createMCPServer()
    mcpServer.initialize() // Register handlers to registry

    // Act: Execute basic tool request without fileName
    const result = await mcpServer.callTool('generate_image', {
      prompt: 'test prompt',
    })

    // Assert: Verify that file URI is returned in structured format
    expect(result).toBeDefined()
    expect(result.content).toBeDefined()
    expect(result.content).toHaveLength(1)
    expect(result.content[0].type).toBe('text')

    // Should be structured JSON response
    const responseData = JSON.parse(result.content[0].text)
    expect(responseData).toHaveProperty('type', 'resource')
    expect(responseData).toHaveProperty('resource')
    expect(responseData.resource.uri).toMatch(/^file:\/\//)
    expect(responseData.resource.name).toBe('test-image.png')
    expect(responseData.resource.mimeType).toBe('image/png')
    expect(responseData).toHaveProperty('metadata')
    expect(responseData.metadata.model).toBe('gemini-3-pro-image-preview-preview')
  })

  it('should save to file when fileName is specified', async () => {
    // Arrange
    const mcpServer = createMCPServer()
    mcpServer.initialize() // Register handlers to registry
    const testFileName = 'test-image.png'

    // Act: Execute tool request with fileName
    const result = await mcpServer.callTool('generate_image', {
      prompt: 'test prompt',
      fileName: testFileName,
    })

    // Assert: Verify that file URI is returned
    expect(result).toBeDefined()
    expect(result.content).toBeDefined()
    expect(result.content).toHaveLength(1)
    expect(result.content[0].type).toBe('text')

    // Verify response structure (should be JSON with file URI)
    const responseData = JSON.parse(result.content[0].text)
    expect(responseData).toHaveProperty('type', 'resource')
    expect(responseData).toHaveProperty('resource')
    expect(responseData.resource.uri).toBe('file://./test-output/test-image.png')
    expect(responseData.resource.name).toBe('test-image.png')
    expect(responseData.resource.mimeType).toBe('image/png')
    expect(responseData).toHaveProperty('metadata')
    expect(responseData.metadata.model).toBe('gemini-3-pro-image-preview-preview')
  })

  it('should handle invalid tool request', async () => {
    // Arrange
    const mcpServer = createMCPServer()

    // Act: Execute request with invalid tool name
    const result = await mcpServer.callTool('invalid_tool', {})

    // Assert: Verify that structured error is returned
    expect(result).toBeDefined()
    expect(result.isError).toBe(true)
    expect(result.content).toHaveLength(1)
    expect(result.content[0].type).toBe('text')

    // Verify error structure
    const responseData = JSON.parse(result.content[0].text)
    expect(responseData).toHaveProperty('error')
    expect(responseData.error.code).toBe('INTERNAL_ERROR')
    expect(responseData.error.message).toContain('Unknown tool: invalid_tool')
    expect(responseData.error.suggestion).toBe('Contact system administrator')
  })

  it('should validate prompt parameter', async () => {
    // Arrange
    const mcpServer = createMCPServer()
    mcpServer.initialize() // Register handlers to registry

    // Act: Execute tool with empty prompt
    const result = await mcpServer.callTool('generate_image', {
      prompt: '',
    })

    // Assert: Verify that structured validation error is returned
    expect(result).toBeDefined()
    expect(result.isError).toBe(true)
    expect(result.content).toHaveLength(1)
    expect(result.content[0].type).toBe('text')

    // Verify error structure
    const responseData = JSON.parse(result.content[0].text)
    expect(responseData).toHaveProperty('error')
    expect(responseData.error.code).toBe('INPUT_VALIDATION_ERROR')
    expect(responseData.error.message).toContain('1 and 4000 characters')
    expect(responseData.error.suggestion).toContain('descriptive prompt')
  })
})

// Test suite for aspectRatio parameter in generate_image tool schema
describe('MCPServer tool schema - aspectRatio', () => {
  it('should include aspectRatio in generate_image schema', () => {
    // Arrange
    const mcpServer = createMCPServer()

    // Act
    const toolsList = mcpServer.getToolsList()
    const generateImageTool = toolsList.tools.find((t) => t.name === 'generate_image')

    // Assert
    expect(generateImageTool).toBeDefined()
    expect(generateImageTool?.inputSchema.properties).toHaveProperty('aspectRatio')
    expect(generateImageTool?.inputSchema.properties?.aspectRatio.type).toBe('string')
  })

  it('should define enum with 10 supported aspect ratios in schema', () => {
    // Arrange
    const mcpServer = createMCPServer()

    // Act
    const toolsList = mcpServer.getToolsList()
    const generateImageTool = toolsList.tools.find((t) => t.name === 'generate_image')
    const aspectRatioEnum = generateImageTool?.inputSchema.properties?.aspectRatio.enum

    // Assert
    expect(aspectRatioEnum).toHaveLength(10)
    expect(aspectRatioEnum).toContain('1:1')
    expect(aspectRatioEnum).toContain('16:9')
    expect(aspectRatioEnum).toContain('21:9')
  })

  it('should mark aspectRatio with default value in schema', () => {
    // Arrange
    const mcpServer = createMCPServer()

    // Act
    const toolsList = mcpServer.getToolsList()
    const generateImageTool = toolsList.tools.find((t) => t.name === 'generate_image')

    // Assert: prompt should be required
    expect(generateImageTool?.inputSchema.required).toContain('prompt')
    // aspectRatio has a default value, so it's treated as optional in practice
    // but Zod v4 may include fields with defaults in required array
    // The important thing is that aspectRatio property exists with proper enum
    expect(generateImageTool?.inputSchema.properties?.aspectRatio).toBeDefined()
    expect(generateImageTool?.inputSchema.properties?.aspectRatio.default).toBe('1:1')
  })
})
