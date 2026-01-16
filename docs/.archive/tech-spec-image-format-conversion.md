---
title: 'Image Format Conversion & Compression'
slug: 'image-format-conversion'
created: '2026-01-05'
status: 'ready-for-dev'
stepsCompleted: [1, 2, 3, 4]
tech_stack:
  - sharp@^0.34.5
  - libvips@8.17.3 (bundled)
files_to_modify:
  - src/types/mcp.ts
  - src/business/imageProcessor.ts (NEW)
  - src/business/inputValidator.ts
  - src/business/fileManager.ts
  - src/business/responseBuilder.ts
  - src/server/mcpServer.ts
  - src/utils/security.ts
  - package.json
code_patterns:
  - Result type pattern (Ok/Err)
  - Factory functions (createXxx)
  - Interface-first design
test_patterns:
  - Vitest with coverage
  - Unit tests in __tests__ folders
---

# Tech-Spec: Image Format Conversion & Compression

**Created:** 2026-01-05

## Overview

### Problem Statement

The Gemini API (`gemini-2.5-flash-preview-05-20` model) returns generated images **only in PNG format** (`image/png`). The current implementation saves these images directly to disk without any post-processing.

**Current Flow:**
```
Gemini API Response → PNG Buffer → fileManager.saveImage() → .png file
```

**Business Impact:**
- PNG files are 3-5x larger than WebP/AVIF equivalents
- Users requiring web-optimized images must perform manual conversion
- No compression control for balancing quality vs file size

### Solution

Integrate the Sharp library (v0.34.5) for high-performance image post-processing:
- Format conversion: PNG → JPEG, WebP, AVIF
- Compression presets: lossless, high, balanced, maximum
- Custom quality control (1-100)
- Metadata stripping for smaller files

**New Flow:**
```
Gemini API → PNG Buffer → ImageProcessor (Sharp) → FileManager → Output File
                              ↓
                    PNG | JPEG | WebP | AVIF
```

### Scope

**In Scope:**
- Format conversion to PNG, JPEG, WebP, AVIF
- Compression presets (lossless, high, balanced, maximum)
- Custom quality parameter (1-100)
- Metadata stripping option
- Input validation for new parameters
- File extension handling based on output format
- Security validation for .avif extension

**Out of Scope:**
- Image resizing, cropping, or other manipulation
- Animated image support (GIF, animated WebP)
- Batch processing multiple images
- Format auto-detection from content

## Context for Development

### Codebase Patterns

1. **Result Type Pattern:** All operations return `Result<T, E>` with `Ok()` and `Err()` helpers
2. **Factory Functions:** Use `createXxx()` functions to instantiate modules (e.g., `createFileManager()`)
3. **Interface-First:** Define interface before implementation
4. **Error Classes:** Custom error classes extend `BaseError` with `code` and `suggestion`
5. **Lazy Initialization:** Clients initialized on first use in `MCPServerImpl`

### Files to Reference

| File | Purpose |
| ---- | ------- |
| `src/types/mcp.ts` | Type definitions for MCP and image generation |
| `src/types/result.ts` | Result type pattern implementation |
| `src/business/fileManager.ts` | File saving operations |
| `src/business/inputValidator.ts` | Input validation functions |
| `src/business/responseBuilder.ts` | MCP response building |
| `src/server/mcpServer.ts` | Main MCP server implementation |
| `src/utils/security.ts` | Security validation for file paths |
| `src/utils/errors.ts` | Error class definitions |

### Technical Decisions

1. **Library:** Sharp v0.34.5 (latest, includes libvips 8.17.3 with all CVE fixes)
2. **Processing:** Buffer-to-buffer (no temp files)
3. **Default Format:** PNG (backward compatible)
4. **Default Preset:** balanced (good quality/size ratio)
5. **Default stripMetadata:** true (smaller files, privacy)

## Implementation Plan

### Tasks

#### Task 1: Add Sharp Dependency
**File:** `package.json`
**Action:** Add dependency

```json
"sharp": "^0.34.5"
```

Add after line 62 in dependencies section.

---

#### Task 2: Add Type Definitions
**File:** `src/types/mcp.ts`
**Action:** Add new types after line 28 (after `ImageSize` type)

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

**Action:** Add new properties to `GenerateImageParams` interface (add at line 57, before closing brace)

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

#### Task 3: Create ImageProcessor Module
**File:** `src/business/imageProcessor.ts` (NEW FILE)
**Action:** Create new file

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
 * Maximum input buffer size (50MB) - prevents memory issues with huge images
 */
const MAX_INPUT_SIZE_BYTES = 50 * 1024 * 1024

/**
 * Supported input formats for validation
 */
const SUPPORTED_INPUT_FORMATS = ['png', 'jpeg', 'webp', 'gif'] as const

/**
 * AVIF encoding effort (higher = slower but better compression)
 * Capped at 6 for performance - effort 9 can take 5+ seconds
 */
const AVIF_EFFORT: Record<CompressionPreset, number> = {
  lossless: 6,  // Capped from 9 for performance
  high: 5,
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

        // Validate input buffer size
        if (originalSize > MAX_INPUT_SIZE_BYTES) {
          return Err(
            new FileOperationError(
              `Input image too large: ${Math.round(originalSize / 1024 / 1024)}MB exceeds ${MAX_INPUT_SIZE_BYTES / 1024 / 1024}MB limit`
            )
          )
        }

        // Validate input is a valid image format
        const metadata = await sharp(inputBuffer).metadata()
        if (!metadata.format || !SUPPORTED_INPUT_FORMATS.includes(metadata.format as typeof SUPPORTED_INPUT_FORMATS[number])) {
          return Err(
            new FileOperationError(
              `Invalid or unsupported input image format: ${metadata.format || 'unknown'}`
            )
          )
        }

        // Determine effective quality
        const effectiveQuality = quality ?? QUALITY_PRESETS[compressionPreset][outputFormat]

        // Initialize sharp pipeline
        let pipeline = sharp(inputBuffer)

        // Handle metadata: Sharp strips by default, only call withMetadata() to KEEP it
        if (!stripMetadata) {
          pipeline = pipeline.withMetadata()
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

#### Task 4: Update Input Validator
**File:** `src/business/inputValidator.ts`

**Action 4.1:** Add imports at top (after line 8)
```typescript
import type { AspectRatio, CompressionPreset, GenerateImageParams, OutputFormat } from '../types/mcp'
```
(Replace existing import line 8)

**Action 4.2:** Add constants after line 29 (after `SUPPORTED_ASPECT_RATIOS`)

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

**Action 4.3:** Add validation functions after `validateImagePath` (after line 158)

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

**Action 4.4:** Add validations in `validateGenerateImageParams` before line 229 (before `return Ok(params)`)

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

#### Task 5: Update FileManager
**File:** `src/business/fileManager.ts`

**Action 5.1:** Add import at top (after line 10)
```typescript
import { FORMAT_EXTENSIONS, type OutputFormat } from './imageProcessor'
```

**Action 5.2:** Remove DEFAULT_EXTENSION constant (line 14 ONLY, keep RANDOM_RANGE on line 15)
```typescript
// REMOVE this line:
const DEFAULT_EXTENSION = '.png' as const
```

**Action 5.3:** Update `generateFileName` function signature (replace lines 56-64)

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

**Action 5.4:** Update `FileManager` interface (replace line 34)
```typescript
generateFileName(format?: OutputFormat): string
```

---

#### Task 6: Update ResponseBuilder
**File:** `src/business/responseBuilder.ts`

**Action 6.1:** Add AVIF to MIME_TYPES constant (replace lines 20-24)

```typescript
const MIME_TYPES = {
  PNG: 'image/png',
  JPEG: 'image/jpeg',
  WEBP: 'image/webp',
  AVIF: 'image/avif',
} as const
```

**Action 6.2:** Add AVIF to FILE_EXTENSIONS constant (replace lines 26-30)

```typescript
const FILE_EXTENSIONS = {
  PNG: ['.png'],
  JPEG: ['.jpg', '.jpeg'],
  WEBP: ['.webp'],
  AVIF: ['.avif'],
} as const
```

**Action 6.3:** Add AVIF handling in `getMimeTypeFromPath` (add after line 60, before `return DEFAULT_MIME_TYPE`)

```typescript
if (FILE_EXTENSIONS.AVIF.includes(ext as '.avif')) {
  return MIME_TYPES.AVIF
}
```

---

#### Task 7: Update Security Manager
**File:** `src/utils/security.ts`

**Action:** Update allowed extensions (replace line 58)

```typescript
const allowedExtensions = ['.png', '.jpg', '.jpeg', '.webp', '.avif']
```

---

#### Task 8: Update MCP Server
**File:** `src/server/mcpServer.ts`

This task is broken into 5 subtasks for clarity:

**Action 8.1:** Add imports (after line 22)

```typescript
import {
  type ImageProcessor,
  type ImageProcessingOptions,
  createImageProcessor,
  FORMAT_EXTENSIONS,
} from '../business/imageProcessor'
```

**Action 8.2:** Add property to class (after line 60)

```typescript
private imageProcessor: ImageProcessor | null = null
```

**Action 8.3:** Initialize in constructor (add after line 67)

```typescript
this.imageProcessor = createImageProcessor()
```

**Action 8.4:** Add tool schema properties in `getToolsList()` (add after line 142, after `purpose`)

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

**Action 8.5:** Update `handleGenerateImage` method - replace image saving section (lines 288-306)

```typescript
// Process image format conversion if needed
const outputFormat = params.outputFormat || 'png'
const compressionPreset = params.compressionPreset || 'balanced'
const stripMetadata = params.stripMetadata !== false // default true

let finalImageBuffer = generationResult.data.imageData
let finalExtension = '.png'
const startTime = Date.now()

// Only process if format change or compression requested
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
    processingTimeMs: Date.now() - startTime,
    originalSize: processResult.data.originalSize,
    processedSize: processResult.data.processedSize,
    compressionRatio: `${processResult.data.compressionRatio}%`,
    format: outputFormat,
  })
}

// Generate filename with correct extension
const baseFileName = params.fileName
  ? params.fileName.replace(/\.[^.]+$/, '') // Remove existing extension
  : `image-${Date.now()}-${Math.floor(Math.random() * 1000)}`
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
if (!saveResult.success) {
  throw saveResult.error
}

// Build response
return this.responseBuilder.buildSuccessResponse(generationResult.data, saveResult.data)
```

---

### Acceptance Criteria

1. **Given** a user calls `generate_image` with `outputFormat: 'webp'`
   **When** the image is generated
   **Then** the output file has `.webp` extension and correct MIME type

2. **Given** a user calls `generate_image` with `outputFormat: 'avif'` and `compressionPreset: 'maximum'`
   **When** the image is generated
   **Then** the file size is significantly smaller than PNG equivalent (typically 40-80% depending on image content)

3. **Given** a user calls `generate_image` with `quality: 50`
   **When** the image is generated
   **Then** the quality setting overrides the preset default

4. **Given** a user calls `generate_image` with `quality: 50` and `compressionPreset: 'lossless'`
   **When** validation runs
   **Then** an error is returned indicating the conflict

5. **Given** a user calls `generate_image` without new parameters
   **When** the image is generated
   **Then** the output is PNG (backward compatible)

6. **Given** any output format is used
   **When** the file is saved
   **Then** the structured response contains correct MIME type

7. **Given** `stripMetadata: true` (default)
   **When** the image is processed
   **Then** EXIF and other metadata are removed

8. **Given** Sharp processing fails mid-stream (e.g., corrupted buffer, out of memory)
   **When** the error is caught
   **Then** a descriptive error is returned and no partial file is written to disk

9. **Given** concurrent image processing requests
   **When** multiple images are processed simultaneously
   **Then** each request completes independently without interference

## Additional Context

### Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| sharp | ^0.34.5 | Image processing (includes libvips 8.17.3) |

**CVE Status:** All known vulnerabilities patched in v0.34.5
- libvips 8.17.3 includes CVE-2025-29935 fix
- libwebp patched for CVE-2023-4863

### Testing Strategy

**Unit Tests:** `src/business/__tests__/imageProcessor.test.ts`
1. PNG → PNG passthrough with compression
2. PNG → JPEG conversion with quality settings
3. PNG → WebP conversion with all presets
4. PNG → AVIF conversion with all presets
5. Invalid format handling
6. Quality parameter validation (1-100 range)
7. Compression ratio calculation accuracy
8. Metadata stripping verification
9. **Input buffer size validation (reject >50MB)**
10. **Invalid input format rejection (non-image buffer)**
11. **Metadata preservation when stripMetadata=false**
12. **Concurrent processing - multiple images processed simultaneously**
13. **Error handling - corrupted input buffer returns descriptive error**

**Integration Tests:** `src/server/__tests__/mcpServer.test.ts`
1. `generate_image` with `outputFormat: 'webp'`
2. `generate_image` with `outputFormat: 'avif'` + `compressionPreset: 'maximum'`
3. `generate_image` with custom `quality: 50`
4. Verify correct file extension in output path
5. Verify correct MIME type in structured response

### Notes

1. **AVIF Performance:** AVIF encoding effort capped at 6 (was 9) for lossless preset - prevents 5+ second processing times while maintaining good compression.
2. **Memory:** Sharp is memory-efficient with streaming, but large images may still consume significant RAM. Max input size limited to 50MB.
3. **Windows ARM64:** AVIF is experimental on Windows ARM64 per Sharp docs. Document this limitation.
4. **Backward Compatibility:** All new parameters are optional, existing API calls unchanged.
5. **Cold Start:** First image request may have slight delay as Sharp initializes. ImageProcessor is created in constructor to pre-warm.

### Risk Mitigations (from Pre-mortem Analysis)

| Risk | Mitigation |
|------|------------|
| Memory crash with large images | MAX_INPUT_SIZE_BYTES = 50MB limit enforced before processing |
| Invalid input buffer | Validate with Sharp metadata() before processing |
| AVIF encoding too slow | Capped effort at 6 (max was 9), added processingTimeMs logging |
| Metadata logic bug | Fixed: Only call withMetadata() when stripMetadata=false |
| Windows ARM64 AVIF issues | Documented as known limitation |
| Partial file write on error | Buffer-to-buffer processing ensures no partial writes; file only saved after successful processing |
| Concurrent processing interference | Each processImage() call is stateless with isolated Sharp pipeline |

### Security Considerations (from Security Audit)

1. **Input Validation:**
   - Buffer size check before processing (50MB limit)
   - Image format validation via Sharp metadata()
   - Existing path sanitization in security.ts handles path traversal

2. **GDPR/Privacy:**
   - stripMetadata defaults to true - EXIF location data removed by default
   - Users can opt-out with stripMetadata: false if needed
