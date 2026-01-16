# convert_image API reference

> Convert images between formats without AI processing (local Sharp-based conversion)

## Overview

`convert_image` is a tool for converting images between formats using local Sharp processing. Unlike the other tools, this does not use the Gemini API and has no API cost. It's ideal for format conversion, compression, and metadata stripping.

## Tool description

```
Use this for format conversion without AI processing.
Local Sharp-based conversion with no API cost.

Use this when:
- Converting between image formats (PNG, JPEG, WebP, AVIF)
- Compressing images to reduce file size
- Stripping metadata for privacy
- Preparing images for web (WebP/AVIF conversion)

NOT for:
- Generating new images (use generate_image)
- AI-powered edits (use edit_image)
- Resizing with content awareness (use edit_image)

Example: "convert_image inputPath='./photo.png' outputFormat='webp' compressionPreset='maximum'"
```

## Parameters

### Required parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `inputPath` | string | Absolute path to the input image file |
| `outputFormat` | enum | Target format: `png`, `jpeg`, `webp`, `avif` |

### Optional parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `compressionPreset` | enum | `balanced` | Compression level preset |
| `quality` | number | - | Custom quality (1-100), overrides preset |
| `fileName` | string | auto | Output filename (without extension) |
| `stripMetadata` | boolean | `true` | Remove EXIF and other metadata |

## Parameter details

### inputPath

Absolute path to the image file you want to convert.

**Supported input formats:**
- JPEG (.jpg, .jpeg)
- PNG (.png)
- WebP (.webp)
- GIF (.gif)
- BMP (.bmp)

**Constraints:**
- Path must be absolute
- Path traversal (`../`) is blocked for security
- URLs (http://, https://) are not allowed (SSRF prevention)
- File must exist and be readable

### outputFormat

Target format for the converted image.

| Value | Description | Best for |
|-------|-------------|----------|
| `png` | Lossless, supports transparency | Graphics, screenshots |
| `jpeg` | Lossy, smaller files | Photos, web images |
| `webp` | Modern format, excellent compression | Web optimization |
| `avif` | Best compression, limited browser support | Modern web apps |

### compressionPreset

Predefined quality/size tradeoffs for easy configuration.

| Preset | Description | Use case |
|--------|-------------|----------|
| `lossless` | No quality loss | Archival, source files |
| `high` | Minimal quality loss | Professional output |
| `balanced` | Good quality/size ratio | General use (default) |
| `maximum` | Smallest file size | Web optimization |

**Note:** `lossless` is not compatible with JPEG format.

### quality

Custom quality value between 1 and 100. Higher values mean better quality but larger files.

- Overrides `compressionPreset` when specified
- Cannot be used with `lossless` preset
- Recommended ranges:
  - Photos: 75-90
  - Graphics: 85-100
  - Web optimization: 60-80

### stripMetadata

When `true` (default), removes EXIF data, GPS coordinates, camera info, and other metadata from the output image. Recommended for privacy.

Set to `false` only if you need to preserve metadata (e.g., for archival purposes).

## Default values

| Parameter | Default value |
|-----------|---------------|
| `compressionPreset` | `balanced` |
| `quality` | (from preset) |
| `stripMetadata` | `true` |
| `fileName` | (input filename) |

## Example usage

### Basic format conversion

```json
{
  "tool": "convert_image",
  "arguments": {
    "inputPath": "/path/to/image.png",
    "outputFormat": "webp"
  }
}
```

### Maximum compression for web

```json
{
  "tool": "convert_image",
  "arguments": {
    "inputPath": "/path/to/large-photo.jpg",
    "outputFormat": "webp",
    "compressionPreset": "maximum"
  }
}
```

### Custom quality JPEG

```json
{
  "tool": "convert_image",
  "arguments": {
    "inputPath": "/path/to/image.png",
    "outputFormat": "jpeg",
    "quality": 85
  }
}
```

### Lossless PNG conversion

```json
{
  "tool": "convert_image",
  "arguments": {
    "inputPath": "/path/to/image.jpg",
    "outputFormat": "png",
    "compressionPreset": "lossless"
  }
}
```

### AVIF for modern browsers

```json
{
  "tool": "convert_image",
  "arguments": {
    "inputPath": "/path/to/photo.jpg",
    "outputFormat": "avif",
    "compressionPreset": "balanced"
  }
}
```

### Custom filename

```json
{
  "tool": "convert_image",
  "arguments": {
    "inputPath": "/path/to/raw-photo.png",
    "outputFormat": "jpeg",
    "fileName": "optimized-photo",
    "compressionPreset": "high"
  }
}
```

### Preserve metadata

```json
{
  "tool": "convert_image",
  "arguments": {
    "inputPath": "/path/to/photo.jpg",
    "outputFormat": "png",
    "stripMetadata": false
  }
}
```

## Response format

### Success response

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\"status\":\"success\",\"filePath\":\"/output/image.webp\",\"format\":\"webp\",\"processingTimeMs\":45}"
    },
    {
      "type": "image",
      "data": "<base64-encoded-image>",
      "mimeType": "image/webp"
    },
    {
      "type": "resource",
      "resource": {
        "uri": "file:///output/image.webp"
      }
    }
  ],
  "isError": false
}
```

### Error response

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\"error\":\"InputValidationError\",\"message\":\"Format conversion failed: input file not found at '/path/to/missing.png'. Verify the file exists and path is correct.\",\"code\":\"FILE_NOT_FOUND\",\"suggestion\":\"Check that the file exists at the specified path\",\"retryable\":false,\"correlationId\":\"uuid-here\"}"
    }
  ],
  "isError": true
}
```

## Common errors

| Error code | Description | Resolution |
|------------|-------------|------------|
| `FILE_NOT_FOUND` | Input file does not exist | Verify the file path |
| `INPUT_VALIDATION_ERROR` | Invalid parameters | Check parameter values |
| `SECURITY_ERROR` | Path traversal or URL in path | Use valid absolute local paths |
| `FILE_OPERATION_ERROR` | Cannot read input or save output | Check file permissions |

### Error message format

All error messages follow the format: `"{Action} failed: {reason}. {suggestion}"`

Example:
```
Format conversion failed: input file not found at '/path/to/image.png'. Verify the file exists and path is correct.
```

See [Error Reference](../troubleshooting/errors.md) for complete error documentation.

## Constraints

| Constraint | Value |
|------------|-------|
| JPEG + lossless | Not supported |
| quality + lossless | Not supported |
| Input file size | No limit (local processing) |
| Response timeout | 10 seconds |

## Format comparison

| Format | Compression | Transparency | Browser support | Best for |
|--------|-------------|--------------|-----------------|----------|
| PNG | Lossless | Yes | Universal | Graphics, screenshots |
| JPEG | Lossy | No | Universal | Photos |
| WebP | Both | Yes | Modern browsers | Web optimization |
| AVIF | Best | Yes | Newest browsers | Cutting-edge web |

## Tips for best results

1. **Choose format wisely:**
   - Photos → JPEG or WebP
   - Graphics/logos → PNG or WebP
   - Maximum compression → AVIF

2. **Use presets for simplicity:**
   - `balanced` covers most use cases
   - `maximum` for web where size matters
   - `lossless` for archival

3. **Strip metadata by default:**
   - Protects privacy (removes GPS, camera info)
   - Reduces file size slightly

4. **Consider browser support:**
   - AVIF has best compression but limited support
   - WebP is widely supported in modern browsers
   - JPEG/PNG are universally supported

## Schema reference

Source: [`src/tools/convert-image/schema.ts`](../../src/tools/convert-image/schema.ts)

```typescript
export const convertImageSchema = z.object({
  inputPath: z.string().min(1),
  outputFormat: z.enum(['png', 'jpeg', 'webp', 'avif']),
  compressionPreset: z.enum(['lossless', 'high', 'balanced', 'maximum']).optional(),
  quality: z.number().int().min(1).max(100).optional(),
  fileName: z.string().optional(),
  stripMetadata: z.boolean().default(true),
}).refine(
  (data) => !(data.quality !== undefined && data.compressionPreset === 'lossless'),
  { message: 'Cannot specify quality with lossless compression' }
).refine(
  (data) => !(data.outputFormat === 'jpeg' && data.compressionPreset === 'lossless'),
  { message: 'JPEG does not support lossless compression' }
)
```

## Parameter aliases

The following parameter aliases are supported for convenience:

| Alias | Canonical |
|-------|-----------|
| `input_path` | `inputPath` |
| `output_format` | `outputFormat` |
| `compression_preset` | `compressionPreset` |
| `file_name` | `fileName` |
| `strip_metadata` | `stripMetadata` |

---

*Last verified: 2026-01-10*
