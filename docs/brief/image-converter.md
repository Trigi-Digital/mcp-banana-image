# Product Brief: Image Format Conversion & Compression Feature

**Document Version:** 1.0
**Date:** January 2026
**Author:** Business Analyst
**Status:** Ready for Implementation

---

## Executive Summary

This brief defines the implementation plan for adding image format conversion (WebP, AVIF) and compression capabilities to the mcp-image MCP server. The Gemini API outputs images exclusively in PNG format (`image/png`), requiring post-processing to support modern web-optimized formats. This feature will be implemented using the Sharp library for Node.js.

---

## Problem Statement

### Current Limitation

The Gemini API (`gemini-3-pro-image-preview` model) returns generated images **only in PNG format**. The current implementation saves these images directly to disk without any post-processing:

**Current Flow:**
```
Gemini API Response → PNG Buffer → fileManager.saveImage() → .png file
```

**Evidence from codebase:**
- `src/api/geminiClient.ts:393` - Receives `image/png` mimeType from API
- `src/business/fileManager.ts:14` - Hardcoded `DEFAULT_EXTENSION = '.png'`
- `src/business/fileManager.ts:63` - Always generates `.png` filename

### Business Impact

| Metric | PNG (Current) | WebP | AVIF |
|--------|---------------|------|------|
| Typical File Size | 100% (baseline) | 25-35% | 20-30% |
| Browser Support | 100% | 97%+ | 93%+ |
| Use Case | Lossless editing | Web deployment | Maximum compression |

Users requiring web-optimized images must currently perform manual conversion outside the tool.

---

## Solution Architecture

### Technology Selection: Sharp Library

**Library:** [sharp](https://www.npmjs.com/package/sharp) v0.33.x
**Rationale:**
- Native bindings to libvips (10x faster than ImageMagick)
- Full WebP and AVIF encoding support
- Buffer-to-Buffer processing (no temp files needed)
- Active maintenance with 50M+ weekly downloads
- MIT licensed

### New Architecture Flow

```
┌─────────────┐     ┌─────────────┐     ┌──────────────────┐     ┌─────────────┐     ┌──────────┐
│ Gemini API  │ ──▶ │ PNG Buffer  │ ──▶ │ ImageProcessor   │ ──▶ │ FileManager │ ──▶ │ Output   │
│ Response    │     │             │     │ (Sharp)          │     │             │     │ File     │
└─────────────┘     └─────────────┘     └──────────────────┘     └─────────────┘     └──────────┘
                                               │
                                    ┌──────────┼──────────┬──────────┐
                                    ▼          ▼          ▼          ▼
                                   PNG       JPEG       WebP       AVIF
```

---

## Detailed Implementation Specification

### 1. New Type Definitions

**File:** `src/types/mcp.ts`

Add the following type definitions after line 28 (after `ImageSize` type):

```typescript
/**
 * Supported output image formats
 */
export type OutputFormat = 'png' | 'jpeg' | 'webp' | 'avif'

/**
 * Image compression/quality presets
 */
export type CompressionPreset = 'lossless' | 'high' | 'balanced' | 'maximum'
```

Update `GenerateImageParams` interface (add after line 57, before closing brace):

```typescript
/** Output image format (default: "png") */
outputFormat?: OutputFormat
/** Compression preset for lossy formats (default: "balanced") */
compressionPreset?: CompressionPreset
/** Custom quality value 1-100, overrides compressionPreset (applies to jpeg, webp, avif) */
quality?: number
/** Strip metadata from output image for smaller file size (default: true) */
stripMetadata?: boolean
```

---

### 2. New ImageProcessor Module

**File:** `src/business/imageProcessor.ts` (NEW FILE)

```typescript
/**
 * Image Processing module for format conversion and compression
 * Uses Sharp library for high-performance image manipulation
 */

import sharp from 'sharp'
import type { CompressionPreset, OutputFormat } from '../types/mcp'
import type { Result } from '../types/result'
import { Err, Ok } from '../types/result'
import { FileOperationError } from '../utils/errors'

/**
 * Quality mappings for compression presets
 */
const QUALITY_PRESETS: Record<CompressionPreset, Record<OutputFormat, number>> = {
  lossless: { png: 100, jpeg: 100, webp: 100, avif: 100 },
  high: { png: 100, jpeg: 92, webp: 90, avif: 80 },
  balanced: { png: 100, jpeg: 85, webp: 80, avif: 60 },
  maximum: { png: 100, jpeg: 70, webp: 60, avif: 40 },
} as const

/**
 * AVIF encoding effort (higher = slower but better compression)
 */
const AVIF_EFFORT: Record<CompressionPreset, number> = {
  lossless: 9,
  high: 6,
  balanced: 4,
  maximum: 2,
} as const

/**
 * WebP encoding effort
 */
const WEBP_EFFORT: Record<CompressionPreset, number> = {
  lossless: 6,
  high: 5,
  balanced: 4,
  maximum: 3,
} as const

/**
 * File extension mapping
 */
export const FORMAT_EXTENSIONS: Record<OutputFormat, string> = {
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
  avif: '.avif',
} as const

/**
 * MIME type mapping
 */
export const FORMAT_MIME_TYPES: Record<OutputFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
} as const

/**
 * Processing options for image conversion
 */
export interface ImageProcessingOptions {
  outputFormat: OutputFormat
  compressionPreset: CompressionPreset
  quality?: number
  stripMetadata: boolean
}

/**
 * Result of image processing
 */
export interface ProcessedImageResult {
  buffer: Buffer
  format: OutputFormat
  mimeType: string
  extension: string
  originalSize: number
  processedSize: number
  compressionRatio: number
}

/**
 * Image processor interface
 */
export interface ImageProcessor {
  processImage(
    inputBuffer: Buffer,
    options: ImageProcessingOptions
  ): Promise<Result<ProcessedImageResult, FileOperationError>>
}

/**
 * Creates an image processor instance
 */
export function createImageProcessor(): ImageProcessor {
  return {
    async processImage(
      inputBuffer: Buffer,
      options: ImageProcessingOptions
    ): Promise<Result<ProcessedImageResult, FileOperationError>> {
      try {
        const originalSize = inputBuffer.length
        const { outputFormat, compressionPreset, quality, stripMetadata } = options

        // Determine effective quality
        const effectiveQuality = quality ?? QUALITY_PRESETS[compressionPreset][outputFormat]

        // Initialize sharp pipeline
        let pipeline = sharp(inputBuffer)

        // Strip metadata if requested
        if (stripMetadata) {
          pipeline = pipeline.withMetadata({ orientation: undefined })
        }

        // Apply format-specific encoding
        let outputBuffer: Buffer

        switch (outputFormat) {
          case 'png':
            outputBuffer = await pipeline
              .png({
                compressionLevel: 9,
                palette: compressionPreset === 'maximum',
              })
              .toBuffer()
            break

          case 'jpeg':
            outputBuffer = await pipeline
              .jpeg({
                quality: effectiveQuality,
                progressive: true,
                mozjpeg: true,
              })
              .toBuffer()
            break

          case 'webp':
            outputBuffer = await pipeline
              .webp({
                quality: effectiveQuality,
                lossless: compressionPreset === 'lossless',
                effort: WEBP_EFFORT[compressionPreset],
              })
              .toBuffer()
            break

          case 'avif':
            outputBuffer = await pipeline
              .avif({
                quality: effectiveQuality,
                lossless: compressionPreset === 'lossless',
                effort: AVIF_EFFORT[compressionPreset],
              })
              .toBuffer()
            break

          default:
            return Err(
              new FileOperationError(`Unsupported output format: ${outputFormat}`)
            )
        }

        const processedSize = outputBuffer.length
        const compressionRatio = originalSize > 0
          ? Math.round((1 - processedSize / originalSize) * 100)
          : 0

        return Ok({
          buffer: outputBuffer,
          format: outputFormat,
          mimeType: FORMAT_MIME_TYPES[outputFormat],
          extension: FORMAT_EXTENSIONS[outputFormat],
          originalSize,
          processedSize,
          compressionRatio,
        })
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error'
        return Err(
          new FileOperationError(`Image processing failed: ${message}`)
        )
      }
    },
  }
}
```

---

### 3. Update Input Validator

**File:** `src/business/inputValidator.ts`

Add new constants after line 29:

```typescript
const SUPPORTED_OUTPUT_FORMATS: readonly OutputFormat[] = [
  'png',
  'jpeg',
  'webp',
  'avif',
] as const

const SUPPORTED_COMPRESSION_PRESETS: readonly CompressionPreset[] = [
  'lossless',
  'high',
  'balanced',
  'maximum',
] as const

const QUALITY_MIN = 1
const QUALITY_MAX = 100
```

Add new validation function after `validateImagePath` function (after line 158):

```typescript
/**
 * Validates output format parameter
 */
export function validateOutputFormat(
  format?: OutputFormat
): Result<OutputFormat | undefined, InputValidationError> {
  if (!format) {
    return Ok(undefined)
  }

  if (!SUPPORTED_OUTPUT_FORMATS.includes(format)) {
    return Err(
      new InputValidationError(
        `Invalid output format: ${format}. Supported formats: ${SUPPORTED_OUTPUT_FORMATS.join(', ')}`,
        `Use one of: ${SUPPORTED_OUTPUT_FORMATS.join(', ')}`
      )
    )
  }

  return Ok(format)
}

/**
 * Validates compression preset parameter
 */
export function validateCompressionPreset(
  preset?: CompressionPreset
): Result<CompressionPreset | undefined, InputValidationError> {
  if (!preset) {
    return Ok(undefined)
  }

  if (!SUPPORTED_COMPRESSION_PRESETS.includes(preset)) {
    return Err(
      new InputValidationError(
        `Invalid compression preset: ${preset}. Supported presets: ${SUPPORTED_COMPRESSION_PRESETS.join(', ')}`,
        `Use one of: ${SUPPORTED_COMPRESSION_PRESETS.join(', ')}`
      )
    )
  }

  return Ok(preset)
}

/**
 * Validates quality parameter
 */
export function validateQuality(
  quality?: number
): Result<number | undefined, InputValidationError> {
  if (quality === undefined) {
    return Ok(undefined)
  }

  if (typeof quality !== 'number' || !Number.isInteger(quality)) {
    return Err(
      new InputValidationError(
        'Quality must be an integer',
        `Provide an integer value between ${QUALITY_MIN} and ${QUALITY_MAX}`
      )
    )
  }

  if (quality < QUALITY_MIN || quality > QUALITY_MAX) {
    return Err(
      new InputValidationError(
        `Quality must be between ${QUALITY_MIN} and ${QUALITY_MAX}. Provided: ${quality}`,
        `Use a value between ${QUALITY_MIN} (maximum compression) and ${QUALITY_MAX} (best quality)`
      )
    )
  }

  return Ok(quality)
}
```

Update `validateGenerateImageParams` function to include new validations (add before line 229):

```typescript
// Validate outputFormat parameter
const formatResult = validateOutputFormat(params.outputFormat)
if (!formatResult.success) {
  return Err(formatResult.error)
}

// Validate compressionPreset parameter
const presetResult = validateCompressionPreset(params.compressionPreset)
if (!presetResult.success) {
  return Err(presetResult.error)
}

// Validate quality parameter
const qualityResult = validateQuality(params.quality)
if (!qualityResult.success) {
  return Err(qualityResult.error)
}

// Validate quality + lossless conflict
if (params.quality !== undefined && params.compressionPreset === 'lossless') {
  return Err(
    new InputValidationError(
      'Cannot specify custom quality with lossless compression preset',
      'Remove quality parameter when using lossless preset, or use a different preset'
    )
  )
}
```

---

### 4. Update FileManager

**File:** `src/business/fileManager.ts`

Remove hardcoded extension (line 14-15):

```typescript
// REMOVE:
const DEFAULT_EXTENSION = '.png' as const

// REPLACE WITH:
import { FORMAT_EXTENSIONS, type OutputFormat } from './imageProcessor'
```

Update `generateFileName` function to accept format parameter:

```typescript
/**
 * Generates a unique filename based on timestamp and format
 * @param format Output format (default: 'png')
 * @returns Generated filename with appropriate extension
 */
function generateFileName(format: OutputFormat = 'png'): string {
  const timestamp = Date.now()
  const random = Math.floor(Math.random() * RANDOM_RANGE)
  const extension = FORMAT_EXTENSIONS[format]
  return `${FILE_NAME_PREFIX}-${timestamp}-${random}${extension}`
}
```

Update `FileManager` interface:

```typescript
export interface FileManager {
  saveImage(
    imageData: Buffer,
    outputPath: string,
    format?: string
  ): Promise<Result<string, FileOperationError>>
  ensureDirectoryExists(dirPath: string): Result<void, FileOperationError>
  generateFileName(format?: OutputFormat): string
}
```

---

### 5. Update ResponseBuilder

**File:** `src/business/responseBuilder.ts`

Add AVIF MIME type to constants (update lines 20-24):

```typescript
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
```

Update `getMimeTypeFromPath` function (add AVIF handling after line 60):

```typescript
if (FILE_EXTENSIONS.AVIF.includes(ext as '.avif')) {
  return MIME_TYPES.AVIF
}
```

---

### 6. Update MCP Server

**File:** `src/server/mcpServer.ts`

Import the new ImageProcessor:

```typescript
import {
  type ImageProcessor,
  type ImageProcessingOptions,
  createImageProcessor,
  FORMAT_EXTENSIONS,
} from '../business/imageProcessor'
```

Add new property to class (after line 58):

```typescript
private imageProcessor: ImageProcessor | null = null
```

Initialize in constructor (add to line 67):

```typescript
this.imageProcessor = createImageProcessor()
```

Update tool schema in `getToolsList()` method - add new properties after `purpose` (line 142):

```typescript
outputFormat: {
  type: 'string' as const,
  description:
    'Output image format. PNG for lossless, JPEG for photos, WebP for web (good balance), AVIF for maximum compression',
  enum: ['png', 'jpeg', 'webp', 'avif'],
},
compressionPreset: {
  type: 'string' as const,
  description:
    'Compression preset: lossless (no quality loss), high (minimal loss), balanced (good quality/size ratio), maximum (smallest file)',
  enum: ['lossless', 'high', 'balanced', 'maximum'],
},
quality: {
  type: 'number' as const,
  description:
    'Custom quality value 1-100. Overrides compressionPreset. Only applies to jpeg, webp, avif formats',
  minimum: 1,
  maximum: 100,
},
stripMetadata: {
  type: 'boolean' as const,
  description:
    'Remove EXIF and other metadata from output image for smaller file size and privacy (default: true)',
},
```

Update `handleGenerateImage` method to include image processing (modify lines 288-306):

```typescript
// Process image format conversion if needed
const outputFormat = params.outputFormat || 'png'
const compressionPreset = params.compressionPreset || 'balanced'
const stripMetadata = params.stripMetadata !== false // default true

let finalImageBuffer = generationResult.data.imageData
let finalExtension = '.png'

if (outputFormat !== 'png' || compressionPreset !== 'balanced' || params.quality !== undefined) {
  if (!this.imageProcessor) {
    throw new Error('Image processor not initialized')
  }

  const processingOptions: ImageProcessingOptions = {
    outputFormat,
    compressionPreset,
    quality: params.quality,
    stripMetadata,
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
    originalSize: processResult.data.originalSize,
    processedSize: processResult.data.processedSize,
    compressionRatio: `${processResult.data.compressionRatio}%`,
    format: outputFormat,
  })
}

// Generate filename with correct extension
const baseFileName = params.fileName
  ? params.fileName.replace(/\.[^.]+$/, '') // Remove existing extension
  : `${FILE_NAME_PREFIX}-${Date.now()}-${Math.floor(Math.random() * 1000)}`
const fileName = `${baseFileName}${finalExtension}`

const outputPath = path.join(configResult.data.imageOutputDir, fileName)

const sanitizedPath = this.securityManager.sanitizeFilePath(outputPath)
if (!sanitizedPath.success) {
  throw sanitizedPath.error
}

const saveResult = await this.fileManager.saveImage(
  finalImageBuffer,
  sanitizedPath.data
)
```

---

### 7. Add Sharp Dependency

**File:** `package.json`

Add to dependencies (after line 62):

```json
"sharp": "^0.33.5"
```

---

### 8. Update Security Manager

**File:** `src/utils/security.ts`

Add `.avif` to allowed extensions in the security validation (if applicable).

---

## Test Plan

### Unit Tests

**File:** `src/business/__tests__/imageProcessor.test.ts` (NEW FILE)

Test cases:
1. PNG to PNG (passthrough with compression)
2. PNG to JPEG conversion with quality settings
3. PNG to WebP conversion with all presets
4. PNG to AVIF conversion with all presets
5. Invalid format handling
6. Quality parameter validation
7. Compression ratio calculation accuracy
8. Metadata stripping verification

### Integration Tests

**File:** `src/server/__tests__/mcpServer.test.ts`

Add test cases:
1. `generate_image` with `outputFormat: 'webp'`
2. `generate_image` with `outputFormat: 'avif'` and `compressionPreset: 'maximum'`
3. `generate_image` with custom `quality: 50`
4. Verify correct file extension in output path
5. Verify correct MIME type in structured response

---

## File Modification Summary

| File | Action | Lines Affected |
|------|--------|----------------|
| `src/types/mcp.ts` | MODIFY | Add types at lines 29-31, 57-60 |
| `src/business/imageProcessor.ts` | CREATE | New file (~180 lines) |
| `src/business/inputValidator.ts` | MODIFY | Add validations (~60 lines) |
| `src/business/fileManager.ts` | MODIFY | Update function signature, remove hardcode |
| `src/business/responseBuilder.ts` | MODIFY | Add AVIF MIME type |
| `src/server/mcpServer.ts` | MODIFY | Add tool params, processing logic |
| `package.json` | MODIFY | Add sharp dependency |
| `src/business/__tests__/imageProcessor.test.ts` | CREATE | New test file |

---

## Environment Variables

No new environment variables required. All configuration is handled through tool parameters.

---

## Migration Notes

- **Backward Compatibility:** Existing API calls without new parameters will continue to work (defaults to PNG with balanced compression)
- **No Breaking Changes:** All new parameters are optional
- **Performance Impact:** AVIF encoding is slower (~2-5 seconds for 4K images). WebP and JPEG are fast (<500ms)

---

## Acceptance Criteria

1. Tool `generate_image` accepts `outputFormat` parameter with values: `png`, `jpeg`, `webp`, `avif`
2. Tool `generate_image` accepts `compressionPreset` parameter with values: `lossless`, `high`, `balanced`, `maximum`
3. Tool `generate_image` accepts optional `quality` parameter (1-100)
4. Tool `generate_image` accepts optional `stripMetadata` parameter (default: true)
5. Generated files have correct file extension matching the output format
6. Structured response contains correct MIME type for the output format
7. WebP files are 60-75% smaller than equivalent PNG
8. AVIF files are 70-80% smaller than equivalent PNG
9. All existing tests continue to pass
10. New unit tests achieve 100% coverage for `imageProcessor.ts`

---

## References

- [Sharp Documentation](https://sharp.pixelplumbing.com/)
- [Sharp npm Package](https://www.npmjs.com/package/sharp)
- [WebP Compression Study](https://developers.google.com/speed/webp/docs/webp_study)
- [AVIF Format Specification](https://aomediacodec.github.io/av1-avif/)
- [Gemini API Image Generation](https://ai.google.dev/api/imagen)
