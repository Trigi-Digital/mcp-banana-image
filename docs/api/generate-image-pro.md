# generate_image_pro API reference

> Full-featured image generation with complete control over all parameters

## Overview

`generate_image_pro` provides the same powerful image generation capabilities as `generate_image`, but is designed for power users who need explicit access to all available parameters. The tool descriptions are optimized to guide AI agents to route power-user requests here.

## Tool description

```
Generate images with full control over all parameters for power users and precise requirements.

Use this when:
- Need specific aspect ratio, size, or compression settings
- Working with reference images or character consistency
- Precise control over output format and quality is required
- Professional or technical use requiring all available options

NOT for:
- Simple image generation without specific requirements (use generate_image)
- Modifying existing images (use edit_image)

Example: "Generate a 4K product photo in 16:9 aspect ratio with WebP lossless output"
```

## Parameters

All parameters from `generate_image` are available with the same defaults and validation rules.

### Required parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `prompt` | string | Text description for image generation (1-4000 characters) |

### Output control parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `imageSize` | enum | - | Output resolution: `2K` (up to 2048px) or `4K` (up to 4096px) |
| `aspectRatio` | enum | `"1:1"` | Output aspect ratio: 1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9 |
| `outputFormat` | enum | `"png"` | Output format: png, jpeg, webp, avif |
| `quality` | integer | - | Custom quality level (1-100) |
| `compressionPreset` | enum | - | Preset: lossless, high, balanced, maximum |
| `fileName` | string | auto | Custom output filename (without extension) |
| `stripMetadata` | boolean | `true` | Remove EXIF and other metadata |

### Generation control parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `style` | enum | - | Style preset (8 options) |
| `skipPromptEnhancement` | boolean | `false` | Disable automatic prompt optimization |
| `showEnhancedPrompt` | boolean | `false` | Return enhanced prompt in response |
| `purpose` | string | - | Intended use (helps prompt enhancement) |

### Advanced features

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `maintainCharacterConsistency` | boolean | `false` | Keep character appearance consistent across generations |
| `blendImages` | boolean | `false` | Enable multi-image blending mode |
| `useWorldKnowledge` | boolean | `false` | Use contextual real-world knowledge |
| `useGoogleSearch` | boolean | `false` | Enable Google Search grounding for current info |

### Image-to-image parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `inputImagePath` | string | Local file path to input image |
| `inputImage` | string | Base64-encoded input image data |
| `inputImageMimeType` | enum | MIME type: image/jpeg, image/png, image/webp, image/gif, image/bmp |

## When to use generate_image_pro

### Resolution control

When you need 4K output for print or high-resolution displays:

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "professional business team portrait",
    "imageSize": "4K",
    "quality": 95
  }
}
```

### Character consistency

When generating multiple images of the same character:

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "the same woman from previous image, now in a coffee shop",
    "maintainCharacterConsistency": true
  }
}
```

### Image blending

When combining elements from multiple images:

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "blend the landscape background with the portrait subject",
    "blendImages": true,
    "inputImagePath": "/path/to/source.png"
  }
}
```

### Precise format control

When specific output format and compression is required:

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "website hero banner abstract gradient",
    "outputFormat": "webp",
    "compressionPreset": "balanced",
    "aspectRatio": "21:9"
  }
}
```

## Comparison with generate_image

| Feature | generate_image | generate_image_pro |
|---------|----------------|-------------------|
| All parameters | Available | Available |
| AI agent routing | Simple requests | Power-user requests |
| Default use case | Quick generation | Precise control |
| Tool description | Emphasizes simplicity | Emphasizes control |

**Technical note:** Both tools use identical schema and processing logic. The differentiation is in the tool descriptions that guide AI agents to route requests appropriately.

## Example usage

### 4K product photography

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "luxury watch on black velvet surface, studio lighting, product photography",
    "imageSize": "4K",
    "aspectRatio": "4:3",
    "style": "photorealistic",
    "quality": 95
  }
}
```

### Social media campaign

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "vibrant summer sale announcement with confetti",
    "aspectRatio": "1:1",
    "outputFormat": "webp",
    "compressionPreset": "balanced"
  }
}
```

### Website banner

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "tech startup landing page hero with abstract data visualization",
    "aspectRatio": "21:9",
    "imageSize": "4K",
    "outputFormat": "webp"
  }
}
```

### Print material

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "elegant restaurant menu cover with food photography style",
    "imageSize": "4K",
    "compressionPreset": "lossless",
    "outputFormat": "png"
  }
}
```

### With Google Search grounding

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "current Tesla Model S in showroom setting",
    "useGoogleSearch": true,
    "useWorldKnowledge": true,
    "style": "photorealistic"
  }
}
```

## Performance comparison

| Configuration | Typical time | File size | Use case |
|---------------|--------------|-----------|----------|
| 2K + standard | 10-20s | 1-3 MB | Quick previews |
| 2K + high quality | 15-25s | 2-5 MB | Standard output |
| 4K + standard | 25-40s | 4-8 MB | Print-ready |
| 4K + high quality | 40-60s | 6-12 MB | Professional |

## Size and quality trade-offs

```mermaid
flowchart LR
    subgraph Speed
        A[Fast 10-20s]
        B[Medium 20-40s]
        C[Slow 40-60s]
    end

    subgraph Quality
        D[2K Standard]
        E[2K High / 4K Standard]
        F[4K High]
    end

    A --> D
    B --> E
    C --> F
```

### Recommendations by use case

| Use case | Recommended settings |
|----------|---------------------|
| Social media | 2K, balanced compression, webp |
| Website banners | 4K, balanced compression, webp |
| Print materials | 4K, lossless or high, png |
| Email campaigns | 2K, maximum compression, jpeg |
| App screenshots | 2K, high quality, png |

## Response format

Identical to `generate_image`. See [generate_image response format](./generate-image.md#response-format).

## Common errors

Same error codes as `generate_image`. See [Error Reference](../troubleshooting/errors.md).

## API limits

| Limit | Value |
|-------|-------|
| Prompt max length | 4000 characters |
| Rate limit | 10 requests/minute |
| Response timeout (2K) | 30 seconds |
| Response timeout (4K) | 60 seconds |
| Input image max size | 10 MB |

## Schema reference

The schema re-exports from `generate_image`:

Source: [`src/tools/generate-image-pro/schema.ts`](../../src/tools/generate-image-pro/schema.ts)

```typescript
import { generateImageSchema } from 'src/tools/generate-image/schema'

export const generateImageProSchema = generateImageSchema
```

---

*Last verified: 2026-01-10*
