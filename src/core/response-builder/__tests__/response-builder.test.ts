/**
 * Test suite for ResponseBuilder
 * Tests structured content response generation following ADR-005 and ADR-006
 */

import { promises as fs } from 'node:fs'
import * as path from 'node:path'
import type { GenerationResult } from 'src/core/contracts'
import {
  RESPONSE_BUILDER_CONSTANTS,
  type ResponseBuilder,
  createResponseBuilder,
} from 'src/core/response-builder'
import {
  FileOperationError,
  GeminiAPIError,
  InputValidationError,
  NetworkError,
  SecurityError,
} from 'src/shared/result-types'

describe('ResponseBuilder', () => {
  let responseBuilder: ResponseBuilder
  const testOutputDir = path.join(process.cwd(), 'tmp', 'test-response-builder')

  beforeEach(async () => {
    vi.resetAllMocks()
    responseBuilder = createResponseBuilder()
    // Create test directory
    await fs.mkdir(testOutputDir, { recursive: true })
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    // Clean up test files
    try {
      await fs.rm(testOutputDir, { recursive: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('buildSuccess (ADR-005)', () => {
    it('should build MCP success response with all content types', async () => {
      const buffer = Buffer.from('fake-image-data')
      const filePath = path.join(testOutputDir, 'test.png')

      // Create actual file for verification
      await fs.writeFile(filePath, buffer)

      const response = await responseBuilder.buildSuccess(buffer, filePath)

      expect(response.isError).toBe(false)
      expect(response.content.length).toBeGreaterThanOrEqual(2) // text + resource, maybe image
      expect(response.content[0].type).toBe('text')
    })

    it('should include base64 encoded image data for small images', async () => {
      const buffer = Buffer.from('small-image-data')
      const filePath = path.join(testOutputDir, 'small.png')

      await fs.writeFile(filePath, buffer)

      const response = await responseBuilder.buildSuccess(buffer, filePath)

      expect(response.isError).toBe(false)

      const imageContent = response.content.find((c) => c.type === 'image')
      expect(imageContent).toBeDefined()
      if (imageContent && imageContent.type === 'image') {
        expect(imageContent.data).toBe(buffer.toString('base64'))
        expect(imageContent.mimeType).toBe('image/png')
      }
    })

    it('should include correct file:// URI in resource content with blob data', async () => {
      const buffer = Buffer.from('test-data')
      const filePath = path.join(testOutputDir, 'test-uri.png')

      await fs.writeFile(filePath, buffer)

      const response = await responseBuilder.buildSuccess(buffer, filePath)

      expect(response.isError).toBe(false)

      const resourceContent = response.content.find((c) => c.type === 'resource')
      expect(resourceContent).toBeDefined()
      if (resourceContent && resourceContent.type === 'resource') {
        expect(resourceContent.resource.uri).toMatch(/^file:\/\//)
        expect(resourceContent.resource.uri).toContain('test-uri.png')
        expect(resourceContent.resource.mimeType).toBe('image/png')
        // MCP SDK requires blob (base64 data) for binary resources
        expect((resourceContent.resource as { blob?: string }).blob).toBe(buffer.toString('base64'))
      }
    })

    it('should skip base64 for large images by default', async () => {
      const largeBuffer = Buffer.alloc(200 * 1024) // 200KB > MAX_INLINE_SIZE
      const filePath = path.join(testOutputDir, 'large.png')

      await fs.writeFile(filePath, largeBuffer)

      const response = await responseBuilder.buildSuccess(largeBuffer, filePath)

      expect(response.isError).toBe(false)

      const imageContent = response.content.find((c) => c.type === 'image')
      expect(imageContent).toBeUndefined() // No base64 for large images
    })

    it('should include base64 for large images if explicitly requested', async () => {
      const largeBuffer = Buffer.alloc(200 * 1024) // 200KB
      const filePath = path.join(testOutputDir, 'large-forced.png')

      await fs.writeFile(filePath, largeBuffer)

      const response = await responseBuilder.buildSuccess(largeBuffer, filePath, {
        includeBase64: true,
      })

      expect(response.isError).toBe(false)

      const imageContent = response.content.find((c) => c.type === 'image')
      expect(imageContent).toBeDefined()
    })

    it('should detect correct MIME type for different extensions', async () => {
      const buffer = Buffer.from('test')

      const extensions = [
        { ext: 'png', mime: 'image/png' },
        { ext: 'jpg', mime: 'image/jpeg' },
        { ext: 'jpeg', mime: 'image/jpeg' },
        { ext: 'webp', mime: 'image/webp' },
        { ext: 'avif', mime: 'image/avif' },
      ]

      for (const { ext, mime } of extensions) {
        const filePath = path.join(testOutputDir, `test.${ext}`)
        await fs.writeFile(filePath, buffer)

        const response = await responseBuilder.buildSuccess(buffer, filePath)
        expect(response.isError).toBe(false)

        const resourceContent = response.content.find((c) => c.type === 'resource')
        if (resourceContent && resourceContent.type === 'resource') {
          expect(resourceContent.resource.mimeType).toBe(mime)
        }
      }
    })

    it('should return error response if file does not exist', async () => {
      const buffer = Buffer.from('test')
      const nonExistentPath = path.join(testOutputDir, 'non-existent.png')

      const response = await responseBuilder.buildSuccess(buffer, nonExistentPath)

      expect(response.isError).toBe(true)
      expect(response.content[0].type).toBe('text')

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.code).toBe('FILE_OPERATION_ERROR')
      expect(parsed.message).toContain('file not found')
    })

    it('should return error response if file is empty', async () => {
      const buffer = Buffer.from('test')
      const emptyFilePath = path.join(testOutputDir, 'empty.png')

      // Create empty file
      await fs.writeFile(emptyFilePath, '')

      const response = await responseBuilder.buildSuccess(buffer, emptyFilePath)

      expect(response.isError).toBe(true)

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.code).toBe('FILE_OPERATION_ERROR')
      expect(parsed.message).toContain('empty')
    })
  })

  describe('buildError (ADR-006)', () => {
    it('should build MCP error response with structured JSON', () => {
      const error = new FileOperationError('Save failed: disk full. Free up space.')

      const response = responseBuilder.buildError(error, 'correlation-123')

      expect(response.isError).toBe(true)
      expect(response.content).toHaveLength(1)

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.error).toBe('FileOperationError')
      expect(parsed.code).toBe('FILE_OPERATION_ERROR')
      expect(parsed.message).toContain('disk full')
      expect(parsed.correlationId).toBe('correlation-123')
      expect(parsed.retryable).toBeDefined()
      expect(parsed.timestamp).toBeDefined()
    })

    it('should include suggestion in error response', () => {
      const error = new InputValidationError(
        'Invalid prompt provided',
        'Please provide a non-empty prompt'
      )

      const response = responseBuilder.buildError(error)

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.suggestion).toBe('Please provide a non-empty prompt')
    })

    it('should handle SecurityError correctly', () => {
      const error = new SecurityError('Path traversal detected')

      const response = responseBuilder.buildError(error)

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.error).toBe('SecurityError')
      expect(parsed.code).toBe('SECURITY_ERROR')
    })

    it('should handle GeminiAPIError correctly', () => {
      const error = new GeminiAPIError(
        'API quota exceeded',
        'Please try again later or upgrade your API quota'
      )

      const response = responseBuilder.buildError(error)

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.error).toBe('GeminiAPIError')
      expect(parsed.code).toBe('GEMINI_API_ERROR')
    })

    it('should handle NetworkError correctly', () => {
      const error = new NetworkError(
        'Connection timeout',
        'Check your internet connection and try again'
      )

      const response = responseBuilder.buildError(error)

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.error).toBe('NetworkError')
      expect(parsed.code).toBe('NETWORK_ERROR')
      expect(parsed.retryable).toBe(true) // NetworkError is retryable by default
    })

    it('should handle unknown errors gracefully', () => {
      const error = new Error('Unknown error occurred')

      const response = responseBuilder.buildError(error)

      const parsed = JSON.parse(response.content[0].text)
      expect(parsed.error).toBe('UnknownError')
      expect(parsed.code).toBe('UNKNOWN_ERROR')
      expect(parsed.retryable).toBe(false)
    })
  })

  describe('buildTextOnly', () => {
    it('should build text-only response', () => {
      const message = 'Operation completed successfully'

      const response = responseBuilder.buildTextOnly(message)

      expect(response.isError).toBe(false)
      expect(response.content).toHaveLength(1)
      expect(response.content[0].type).toBe('text')
      expect(response.content[0].text).toBe(message)
    })
  })

  describe('Legacy methods (backward compatibility)', () => {
    describe('buildSuccessResponse', () => {
      it('should create file URI structured content response', () => {
        const testImageData = Buffer.from('fake-image-data')
        const generationResult: GenerationResult = {
          imageData: testImageData,
          metadata: {
            model: 'gemini-3-pro-image-preview-preview',
            prompt: 'test prompt',
            mimeType: 'image/png',
            timestamp: new Date('2025-08-28T12:00:00Z'),
            inputImageProvided: false,
          },
        }
        const testFilePath = '/path/to/generated-image.png'

        const response = responseBuilder.buildSuccessResponse(generationResult, testFilePath)

        expect(response.isError).toBe(false)
        expect(response.content).toHaveLength(1)
        expect(response.content[0].type).toBe('text')

        const contentData = JSON.parse(response.content[0].text)
        expect(contentData.type).toBe('resource')
        expect(contentData.resource.uri).toBe('file:///path/to/generated-image.png')
        expect(contentData.resource.name).toBe('generated-image.png')
        expect(contentData.resource.mimeType).toBe('image/png')
        expect(contentData.metadata).toEqual({
          model: generationResult.metadata.model,
          processingTime: 0,
          contextMethod: 'structured_prompt',
          timestamp: generationResult.metadata.timestamp.toISOString(),
        })
      })

      it('should handle different file extensions for MIME type detection', () => {
        const testImageData = Buffer.from('fake-image-data')
        const generationResult: GenerationResult = {
          imageData: testImageData,
          metadata: {
            model: 'gemini-3-pro-image-preview-preview',
            prompt: 'test prompt',
            mimeType: 'image/png',
            timestamp: new Date('2025-08-28T12:00:00Z'),
            inputImageProvided: false,
          },
        }

        // Test JPEG file
        let response = responseBuilder.buildSuccessResponse(generationResult, '/path/to/image.jpg')
        let contentData = JSON.parse(response.content[0].text)
        expect(contentData.resource.mimeType).toBe('image/jpeg')
        expect(contentData.resource.uri).toBe('file:///path/to/image.jpg')

        // Test WEBP file
        response = responseBuilder.buildSuccessResponse(generationResult, '/path/to/image.webp')
        contentData = JSON.parse(response.content[0].text)
        expect(contentData.resource.mimeType).toBe('image/webp')
        expect(contentData.resource.uri).toBe('file:///path/to/image.webp')

        // Test unknown extension (defaults to PNG)
        response = responseBuilder.buildSuccessResponse(generationResult, '/path/to/image.unknown')
        contentData = JSON.parse(response.content[0].text)
        expect(contentData.resource.mimeType).toBe('image/png')
        expect(contentData.resource.uri).toBe('file:///path/to/image.unknown')
      })
    })

    describe('buildErrorResponse', () => {
      it('should create error response for InputValidationError', () => {
        const error = new InputValidationError(
          'Invalid prompt provided',
          'Please provide a non-empty prompt'
        )

        const response = responseBuilder.buildErrorResponse(error)

        expect(response.isError).toBe(true)
        expect(response.content).toHaveLength(1)
        expect(response.content[0].type).toBe('text')

        const errorData = JSON.parse(response.content[0].text)
        expect(errorData.error.code).toBe('INPUT_VALIDATION_ERROR')
        expect(errorData.error.message).toBe('Invalid prompt provided')
        expect(errorData.error.suggestion).toBe('Please provide a non-empty prompt')
      })

      it('should create error response for FileOperationError', () => {
        const error = new FileOperationError('Failed to save image file')

        const response = responseBuilder.buildErrorResponse(error)

        expect(response.isError).toBe(true)
        const errorData = JSON.parse(response.content[0].text)
        expect(errorData.error.code).toBe('FILE_OPERATION_ERROR')
        expect(errorData.error.message).toBe('Failed to save image file')
        expect(errorData.error.suggestion).toBe(
          'Check file system permissions and available disk space'
        )
      })

      it('should create error response for GeminiAPIError', () => {
        const error = new GeminiAPIError(
          'API quota exceeded',
          'Please try again later or upgrade your API quota'
        )

        const response = responseBuilder.buildErrorResponse(error)

        expect(response.isError).toBe(true)
        const errorData = JSON.parse(response.content[0].text)
        expect(errorData.error.code).toBe('GEMINI_API_ERROR')
        expect(errorData.error.message).toBe('API quota exceeded')
        expect(errorData.error.suggestion).toBe('Please try again later or upgrade your API quota')
      })

      it('should create error response for NetworkError', () => {
        const error = new NetworkError(
          'Network connection failed',
          'Please check your internet connection and try again'
        )

        const response = responseBuilder.buildErrorResponse(error)

        expect(response.isError).toBe(true)
        const errorData = JSON.parse(response.content[0].text)
        expect(errorData.error.code).toBe('NETWORK_ERROR')
        expect(errorData.error.message).toBe('Network connection failed')
        expect(errorData.error.suggestion).toBe(
          'Please check your internet connection and try again'
        )
      })

      it('should handle unknown errors gracefully', () => {
        const error = new Error('Unknown error') as any

        const response = responseBuilder.buildErrorResponse(error)

        expect(response.isError).toBe(true)
        const errorData = JSON.parse(response.content[0].text)
        expect(errorData.error.code).toBe('UNKNOWN_ERROR')
        expect(errorData.error.message).toContain('Unknown error')
      })
    })
  })

  describe('RESPONSE_BUILDER_CONSTANTS', () => {
    it('should have correct MAX_INLINE_SIZE value', () => {
      expect(RESPONSE_BUILDER_CONSTANTS.MAX_INLINE_SIZE).toBe(100 * 1024)
    })

    it('should have correct DEFAULT_TIMEOUT_MS value', () => {
      expect(RESPONSE_BUILDER_CONSTANTS.DEFAULT_TIMEOUT_MS).toBe(30000)
    })

    it('should have MIME_TYPES defined', () => {
      expect(RESPONSE_BUILDER_CONSTANTS.MIME_TYPES.PNG).toBe('image/png')
      expect(RESPONSE_BUILDER_CONSTANTS.MIME_TYPES.JPEG).toBe('image/jpeg')
      expect(RESPONSE_BUILDER_CONSTANTS.MIME_TYPES.WEBP).toBe('image/webp')
      expect(RESPONSE_BUILDER_CONSTANTS.MIME_TYPES.AVIF).toBe('image/avif')
    })
  })
})
