# MCP Image Generator - API Reference

> Complete API documentation for mcp-image MCP server

## MCP Tools

### `generate_image`

Generate an image using AI with optional parameters for customization.

#### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `prompt` | string | **Yes** | - | The prompt for image generation (English recommended) |
| `fileName` | string | No | auto-generated | Custom filename for output image |
| `inputImagePath` | string | No | - | Absolute path to source image for image-to-image |
| `blendImages` | boolean | No | false | Enable multi-image blending |
| `maintainCharacterConsistency` | boolean | No | false | Maintain character appearance across generations |
| `useWorldKnowledge` | boolean | No | false | Use real-world knowledge for accuracy |
| `useGoogleSearch` | boolean | No | false | Enable Google Search grounding for real-time info |
| `aspectRatio` | string | No | "1:1" | Image aspect ratio |
| `imageSize` | string | No | standard | Resolution: "2K" or "4K" |
| `purpose` | string | No | - | Intended use (e.g., "cookbook cover") |

#### Aspect Ratio Options

| Value | Description |
|-------|-------------|
| `1:1` | Square (default) |
| `2:3` | Portrait |
| `3:2` | Landscape |
| `3:4` | Portrait |
| `4:3` | Landscape |
| `4:5` | Portrait |
| `5:4` | Landscape |
| `9:16` | Vertical (social media) |
| `16:9` | Horizontal (cinematic) |
| `21:9` | Ultra-wide |

#### Response Format

**Success Response:**
```json
{
  "content": [{
    "type": "text",
    "text": "{\"type\":\"resource\",\"resource\":{\"uri\":\"file:///path/to/image.png\",\"name\":\"image.png\",\"mimeType\":\"image/png\"},\"metadata\":{\"model\":\"gemini-3-pro-image-preview\",\"processingTime\":0,\"contextMethod\":\"structured_prompt\",\"timestamp\":\"2026-01-05T00:00:00.000Z\"}}"
  }],
  "isError": false
}
```

**Error Response:**
```json
{
  "content": [{
    "type": "text",
    "text": "{\"error\":{\"code\":\"INPUT_VALIDATION_ERROR\",\"message\":\"Prompt must be between 1 and 4000 characters\",\"suggestion\":\"Please provide a descriptive prompt\",\"timestamp\":\"2026-01-05T00:00:00.000Z\"}}"
  }],
  "isError": true
}
```

---

### `edit_image`

Edit an existing image using natural language instructions. Preserves original style by default.

#### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `editPrompt` | string | **Yes** | - | Natural language edit instruction (1-4000 chars) |
| `inputImagePath` | string | **Conditional** | - | Path to local image file to edit |
| `inputImage` | string | **Conditional** | - | Base64-encoded image data (alternative to inputImagePath) |
| `inputImageMimeType` | string | No | - | MIME type of input image (image/jpeg, image/png, etc.) |
| `aspectRatio` | string | No | (original) | Target aspect ratio for edited image |
| `preserveStyle` | boolean | No | true | Preserve original artistic style |
| `fileName` | string | No | auto-generated | Custom filename for output |

**Note:** At least one of `inputImagePath` OR `inputImage` is required. If both are provided, `inputImagePath` takes priority.

#### Response Format

**Success Response:**
```json
{
  "content": [
    { "type": "text", "text": "Image edited successfully: edited-1234567890.png" },
    { "type": "image", "data": "<base64>", "mimeType": "image/png" },
    { "type": "resource", "resource": { "uri": "file:///path/to/output/edited-1234567890.png" } }
  ],
  "isError": false
}
```

**Error Response:**
```json
{
  "content": [{
    "type": "text",
    "text": "{\"error\":\"InputValidationError\",\"message\":\"Edit image failed: no image provided.\",\"code\":\"INPUT_VALIDATION_ERROR\",\"suggestion\":\"Provide either inputImagePath or inputImage parameter.\",\"retryable\":false}"
  }],
  "isError": true
}
```

For detailed documentation, see [edit_image API reference](./api/edit-image.md).

---

## Tool Selection Guide

| Scenario | Recommended Tool | Why |
|----------|------------------|-----|
| Create new image from text | `generate_image` | Simple text-to-image, auto prompt enhancement |
| Create with specific settings | `generate_image_pro` | Full control over resolution, format, quality |
| Modify existing image | `edit_image` | Preserves original context, AI-powered edits |
| Remove/add objects | `edit_image` | Natural language object manipulation |
| Format conversion only | `convert_image` | No AI needed, fast local processing |

---

## Public TypeScript API

### Exports from `mcp-image`

```typescript
// Classes & Factory Functions
export { createMCPServer, MCPServerImpl } from './server/mcpServer'

// Types
export type { GenerateImageParams, MCPServerConfig } from './types/mcp'
export type { GeneratedImageResult } from './api/geminiClient'
```

### `createMCPServer(config?)`

Factory function to create an MCP server instance.

```typescript
import { createMCPServer } from 'mcp-image'

const server = createMCPServer({
  name: 'my-image-server',
  version: '1.0.0',
  defaultOutputDir: './images'
})
```

#### MCPServerConfig

```typescript
interface MCPServerConfig {
  name: string           // Server name (default: 'mcp-image-server')
  version: string        // Version (default: '0.1.0')
  defaultOutputDir: string // Output directory (default: './output')
}
```

### `GenerateImageParams`

```typescript
interface GenerateImageParams {
  prompt: string
  fileName?: string
  inputImagePath?: string
  inputImage?: string           // Base64 encoded
  inputImageMimeType?: string
  blendImages?: boolean
  maintainCharacterConsistency?: boolean
  useWorldKnowledge?: boolean
  useGoogleSearch?: boolean
  aspectRatio?: AspectRatio
  imageSize?: ImageSize
  purpose?: string
}

type AspectRatio = '1:1' | '2:3' | '3:2' | '3:4' | '4:3' | '4:5' | '5:4' | '9:16' | '16:9' | '21:9'
type ImageSize = '2K' | '4K'
```

### `GeneratedImageResult`

```typescript
interface GeneratedImageResult {
  imageData: Buffer
  metadata: {
    model: string
    prompt: string
    mimeType: string
    timestamp: Date
    inputImageProvided: boolean
    modelVersion?: string
    responseId?: string
  }
}
```

---

## Error Types

| Error Class | Code | Description |
|-------------|------|-------------|
| `InputValidationError` | `INPUT_VALIDATION_ERROR` | Invalid input parameters |
| `FileOperationError` | `FILE_OPERATION_ERROR` | File I/O failures |
| `GeminiAPIError` | `GEMINI_API_ERROR` | Gemini API failures |
| `NetworkError` | `NETWORK_ERROR` | Network connectivity issues |
| `ConfigError` | `CONFIG_ERROR` | Configuration problems |
| `SecurityError` | `SECURITY_ERROR` | Security violations |

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GEMINI_API_KEY` | **Yes** | - | Google Gemini API key |
| `IMAGE_OUTPUT_DIR` | No | `./output` | Directory for saved images |
| `SKIP_PROMPT_ENHANCEMENT` | No | `false` | Disable AI prompt optimization |

---

## Usage Examples

### Basic Image Generation

```typescript
// MCP client sends:
{
  "method": "tools/call",
  "params": {
    "name": "generate_image",
    "arguments": {
      "prompt": "A serene mountain landscape at sunset"
    }
  }
}
```

### Image-to-Image Editing

```typescript
{
  "method": "tools/call",
  "params": {
    "name": "generate_image",
    "arguments": {
      "prompt": "Add a rainbow in the sky",
      "inputImagePath": "/path/to/source.jpg"
    }
  }
}
```

### High-Resolution with Specific Aspect Ratio

```typescript
{
  "method": "tools/call",
  "params": {
    "name": "generate_image",
    "arguments": {
      "prompt": "Professional headshot portrait",
      "aspectRatio": "3:4",
      "imageSize": "4K",
      "purpose": "LinkedIn profile photo"
    }
  }
}
```

### Character Consistency

```typescript
{
  "method": "tools/call",
  "params": {
    "name": "generate_image",
    "arguments": {
      "prompt": "A warrior princess in a castle",
      "maintainCharacterConsistency": true
    }
  }
}
```

### Edit Existing Image

```typescript
{
  "method": "tools/call",
  "params": {
    "name": "edit_image",
    "arguments": {
      "inputImagePath": "/path/to/photo.jpg",
      "editPrompt": "remove the background and make it transparent"
    }
  }
}
```

### Edit with Style Change

```typescript
{
  "method": "tools/call",
  "params": {
    "name": "edit_image",
    "arguments": {
      "inputImagePath": "/path/to/landscape.jpg",
      "editPrompt": "convert to watercolor painting style",
      "preserveStyle": false
    }
  }
}
```
