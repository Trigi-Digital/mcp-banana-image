# generate_image API reference

> Generate images from simple text prompts with automatic prompt enhancement

## Overview

`generate_image` is the primary tool for text-to-image generation. It provides a streamlined interface with sensible defaults, automatically enhancing prompts to produce professional-quality results.

## Tool description

```
Generate images from simple text prompts with automatic prompt enhancement for professional results.

Use this when:
- User wants a quick image from a simple description
- No advanced parameters are needed
- User is not a prompt engineering expert

NOT for:
- Fine-grained control over image parameters (use generate_image_pro)
- Editing existing images (use edit_image)
- Format conversion only (use convert_image)

Example: "Create a hero image for a coffee shop website"
```

## Parameters

### Required parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `prompt` | string | Text description for image generation (1-4000 characters) |

### Optional parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `aspectRatio` | enum | `"1:1"` | Output aspect ratio |
| `outputFormat` | enum | `"png"` | Output file format |
| `imageSize` | enum | - | Output resolution (`2K` or `4K`) |
| `style` | enum | - | Style preset for generation |
| `quality` | integer | - | Custom quality (1-100) |
| `compressionPreset` | enum | - | Compression level preset |
| `fileName` | string | auto | Custom output filename (without extension) |
| `inputImagePath` | string | - | Path to input image for image-to-image |
| `inputImage` | string | - | Base64-encoded input image data |
| `inputImageMimeType` | enum | - | MIME type of input image |
| `blendImages` | boolean | `false` | Enable multi-image blending |
| `maintainCharacterConsistency` | boolean | `false` | Keep character appearance consistent |
| `useWorldKnowledge` | boolean | `false` | Use real-world context |
| `useGoogleSearch` | boolean | `false` | Enable Google Search grounding |
| `skipPromptEnhancement` | boolean | `false` | Skip automatic prompt improvement |
| `showEnhancedPrompt` | boolean | `false` | Include enhanced prompt in response |
| `stripMetadata` | boolean | `true` | Remove metadata from output |
| `purpose` | string | - | Intended purpose for the image |

## Parameter details

### aspectRatio

Supported aspect ratios:

| Value | Use case |
|-------|----------|
| `1:1` | Social media posts, profile pictures |
| `2:3` | Portrait photography |
| `3:2` | Landscape photography |
| `3:4` | Standard portrait |
| `4:3` | Standard landscape |
| `4:5` | Instagram portrait |
| `5:4` | Print photos |
| `9:16` | Mobile/stories |
| `16:9` | Website banners, presentations |
| `21:9` | Ultrawide/cinematic |

### outputFormat

| Format | Description | Best for |
|--------|-------------|----------|
| `png` | Lossless, supports transparency | Graphics, screenshots |
| `jpeg` | Lossy, smaller size | Photos, web images |
| `webp` | Modern, excellent compression | Web optimization |
| `avif` | Next-gen, best compression | Modern web |

### style

Available style presets:

| Style | Description |
|-------|-------------|
| `photorealistic` | Photo-realistic imagery |
| `illustration` | Digital illustration style |
| `3d-render` | 3D rendered graphics |
| `anime` | Anime/manga style |
| `watercolor` | Watercolor painting effect |
| `oil-painting` | Oil painting style |
| `sketch` | Pencil/charcoal sketch |
| `pixel-art` | Retro pixel art |

### compressionPreset

| Preset | Quality range | File size | Use case |
|--------|---------------|-----------|----------|
| `lossless` | 100% | Largest | Archival, editing |
| `high` | 85-95% | Large | Print, professional |
| `balanced` | 70-85% | Medium | Web, general use |
| `maximum` | 50-70% | Smallest | Thumbnails, previews |

**Note:** `lossless` is not compatible with JPEG format.

### imageSize

| Size | Resolution | Response time | Use case |
|------|------------|---------------|----------|
| `2K` | Up to 2048px | 10-25s | Standard output |
| `4K` | Up to 4096px | 25-60s | Print, high-resolution |

## Default values

| Parameter | Default value |
|-----------|---------------|
| `aspectRatio` | `"1:1"` |
| `outputFormat` | `"png"` |
| `stripMetadata` | `true` |
| `skipPromptEnhancement` | `false` |
| `showEnhancedPrompt` | `false` |
| `blendImages` | `false` |
| `maintainCharacterConsistency` | `false` |
| `useWorldKnowledge` | `false` |
| `useGoogleSearch` | `false` |

## Example usage

### Basic usage

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "a cute cat sitting on a couch"
  }
}
```

### With aspect ratio

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "sunset over mountains with vibrant colors",
    "aspectRatio": "16:9"
  }
}
```

### With style preset

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "portrait of a woman with flowers",
    "style": "watercolor"
  }
}
```

### WebP output with compression

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "modern office interior design",
    "outputFormat": "webp",
    "compressionPreset": "balanced"
  }
}
```

### With custom filename

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "company logo minimalist design",
    "fileName": "company-logo-v1"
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
      "text": "Image generated successfully: output.png"
    },
    {
      "type": "image",
      "data": "<base64-encoded-image>",
      "mimeType": "image/png"
    },
    {
      "type": "resource",
      "resource": {
        "uri": "file:///path/to/output/output.png"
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
      "text": "{\"error\":\"InputValidationError\",\"message\":\"Prompt validation failed: prompt exceeds 4000 character limit.\",\"code\":\"INPUT_VALIDATION_ERROR\",\"suggestion\":\"Shorten your prompt to 4000 characters or less.\",\"retryable\":false,\"correlationId\":\"uuid-here\"}"
    }
  ],
  "isError": true
}
```

## Common errors

| Error code | Description | Resolution |
|------------|-------------|------------|
| `INPUT_VALIDATION_ERROR` | Invalid parameter value | Check parameter constraints |
| `GEMINI_API_ERROR` | Gemini API failure | Retry after delay |
| `SECURITY_ERROR` | Path traversal or URL in path | Use valid local paths |
| `FILE_OPERATION_ERROR` | Cannot save output | Check directory permissions |

See [Error Reference](../troubleshooting/errors.md) for complete error documentation.

## API limits

| Limit | Value |
|-------|-------|
| Prompt max length | 4000 characters |
| Rate limit | 10 requests/minute |
| Response timeout (2K) | 30 seconds |
| Response timeout (4K) | 60 seconds |

## Schema reference

Source: [`src/tools/generate-image/schema.ts`](../../src/tools/generate-image/schema.ts)

```typescript
export const generateImageSchema = z.object({
  prompt: z.string().min(1).max(4000),
  aspectRatio: z.enum(['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']).default('1:1'),
  outputFormat: z.enum(['png', 'jpeg', 'webp', 'avif']).default('png'),
  imageSize: z.enum(['2K', '4K']).optional(),
  style: z.enum(['photorealistic', 'illustration', '3d-render', 'anime', 'watercolor', 'oil-painting', 'sketch', 'pixel-art']).optional(),
  quality: z.number().int().min(1).max(100).optional(),
  compressionPreset: z.enum(['lossless', 'high', 'balanced', 'maximum']).optional(),
  fileName: z.string().optional(),
  inputImagePath: z.string().optional(),
  inputImage: z.string().optional(),
  inputImageMimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']).optional(),
  blendImages: z.boolean().optional(),
  maintainCharacterConsistency: z.boolean().optional(),
  useWorldKnowledge: z.boolean().optional(),
  useGoogleSearch: z.boolean().optional(),
  skipPromptEnhancement: z.boolean().optional(),
  showEnhancedPrompt: z.boolean().optional(),
  stripMetadata: z.boolean().default(true),
  purpose: z.string().optional(),
})
```

---

*Last verified: 2026-01-10*
