# API reference

> Complete reference for mcp-image generation tools

## Available tools

| Tool | Description | Use case |
|------|-------------|----------|
| [`generate_image`](./generate-image.md) | Simple image generation | Quick, automated prompt enhancement |
| [`generate_image_pro`](./generate-image-pro.md) | Full-featured generation | Power users, precise control |
| [`edit_image`](./edit-image.md) | Edit existing images | Modify, enhance, remove/add objects |
| [`convert_image`](./convert-image.md) | Format conversion | No API cost, local Sharp processing |

## Parameter comparison table

### Shared parameters

All parameters are available in both `generate_image` and `generate_image_pro`:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `prompt` | string | *(required)* | Text description (1-4000 chars) |
| `aspectRatio` | enum | `"1:1"` | Output aspect ratio |
| `outputFormat` | enum | `"png"` | png, jpeg, webp, avif |
| `imageSize` | enum | - | 2K or 4K resolution |
| `style` | enum | - | Style preset |
| `quality` | integer | - | 1-100 quality level |
| `compressionPreset` | enum | - | lossless, high, balanced, maximum |
| `fileName` | string | auto | Output filename |
| `stripMetadata` | boolean | `true` | Remove EXIF data |
| `skipPromptEnhancement` | boolean | `false` | Skip auto-enhancement |
| `showEnhancedPrompt` | boolean | `false` | Return enhanced prompt |
| `purpose` | string | - | Intended use hint |
| `maintainCharacterConsistency` | boolean | `false` | Character consistency |
| `blendImages` | boolean | `false` | Multi-image blending |
| `useWorldKnowledge` | boolean | `false` | Real-world context |
| `useGoogleSearch` | boolean | `false` | Google Search grounding |
| `inputImagePath` | string | - | Input image file path |
| `inputImage` | string | - | Base64 input image |
| `inputImageMimeType` | enum | - | Input image MIME type |

### Tool selection guidance

| Your need | Recommended tool | Reason |
|-----------|------------------|--------|
| Simple text-to-image | `generate_image` | Simpler description for basic requests |
| 4K resolution | `generate_image_pro` | Explicitly mentions resolution control |
| Character consistency | `generate_image_pro` | Advanced feature emphasized |
| Image blending | `generate_image_pro` | Advanced feature emphasized |
| Specific compression | `generate_image_pro` | Format control emphasized |
| Quick prototype | `generate_image` | Minimal parameters needed |
| Production asset | `generate_image_pro` | Full control for quality |
| Modify existing image | `edit_image` | Preserves original context |
| Remove background | `edit_image` | AI-powered object removal |
| Add/remove objects | `edit_image` | AI-powered content modification |
| Change image style | `edit_image` | Style transformation with preserveStyle=false |
| Color adjustments | `edit_image` | AI-powered color/lighting changes |
| Format conversion only | `convert_image` | No AI needed, fast processing |
| Resize without AI edits | `convert_image` | No AI needed, fast processing |

### Common mistakes to avoid

| Mistake | Problem | Correct approach |
|---------|---------|------------------|
| Using `generate_image` to modify existing image | Cannot reference existing images effectively | Use `edit_image` with `inputImagePath` |
| Using `edit_image` for new image creation | Requires input image | Use `generate_image` or `generate_image_pro` |
| Using `edit_image` for format conversion | Overkill, slower, uses API credits | Use `convert_image` |
| Using `generate_image_pro` for simple requests | Unnecessary complexity | Use `generate_image` |

## Quick decision flowchart

```mermaid
flowchart TD
    A[Image Request] --> B{Have existing image?}
    B -->|Yes| C{Need AI edits?}
    C -->|Yes| EDIT[edit_image]
    C -->|No| CONV[convert_image]
    B -->|No| D{Need 4K?}
    D -->|Yes| PRO[generate_image_pro]
    D -->|No| E{Need advanced features?}
    E -->|Yes| PRO
    E -->|No| F{Specific format/quality?}
    F -->|Yes| PRO
    F -->|No| STD[generate_image]

    style STD fill:#90EE90
    style PRO fill:#87CEEB
    style EDIT fill:#FFB6C1
    style CONV fill:#DDA0DD
```

## Aspect ratio reference

| Ratio | Dimensions example | Use case |
|-------|-------------------|----------|
| `1:1` | 1024x1024 | Social media, avatars |
| `2:3` | 682x1024 | Portrait photography |
| `3:2` | 1024x682 | Landscape photography |
| `3:4` | 768x1024 | Standard portrait |
| `4:3` | 1024x768 | Standard landscape |
| `4:5` | 819x1024 | Instagram portrait |
| `5:4` | 1024x819 | Print photos |
| `9:16` | 576x1024 | Mobile, stories |
| `16:9` | 1024x576 | Banners, presentations |
| `21:9` | 1024x439 | Ultrawide, cinematic |

## Output format comparison

| Format | Transparency | Compression | Best for |
|--------|--------------|-------------|----------|
| PNG | Yes | Lossless | Graphics, screenshots |
| JPEG | No | Lossy | Photos, small files |
| WebP | Yes | Both | Modern web |
| AVIF | Yes | Both | Next-gen web |

## Style presets

| Style | Description | Example use |
|-------|-------------|-------------|
| `photorealistic` | Photo-realistic imagery | Product photos, portraits |
| `illustration` | Digital illustration | Blog graphics, icons |
| `3d-render` | 3D rendered graphics | Product visualization |
| `anime` | Anime/manga style | Character art |
| `watercolor` | Watercolor painting | Artistic content |
| `oil-painting` | Oil painting style | Classic art |
| `sketch` | Pencil/charcoal | Concept art |
| `pixel-art` | Retro pixel art | Game assets |

## API limits summary

| Resource | Limit |
|----------|-------|
| Prompt length | 4000 characters |
| Rate limit | 10 requests/minute/tool |
| Response timeout (2K) | 30 seconds |
| Response timeout (4K) | 60 seconds |
| Input image size | 10 MB max |

## Response structure

All tools return responses in the MCP format:

```json
{
  "content": [
    { "type": "text", "text": "Status message" },
    { "type": "image", "data": "<base64>", "mimeType": "image/png" },
    { "type": "resource", "resource": { "uri": "file:///path" } }
  ],
  "isError": false
}
```

## Error handling

See [Error Reference](../troubleshooting/errors.md) for:

- Complete error code list
- Common causes and solutions
- Retryable vs non-retryable errors

## Related documentation

| Document | Description |
|----------|-------------|
| [Quick Start](../quick-start.md) | 30-second getting started guide |
| [Architecture](../architecture.md) | System design and patterns |
| [Development Guide](../development-guide.md) | Contributing to the project |

---

*Last verified: 2026-01-10*
