# edit_image API reference

> Edit existing images using natural language instructions with AI

## Overview

`edit_image` is the tool for modifying existing images using natural language. It preserves the original image style by default while applying your requested changes. This tool uses Google Gemini's image editing capabilities.

## Tool description

```
Use this when you need to modify an existing image using natural language.
Preserves original style by default while applying your changes.

Use this when:
- Removing or adding objects in an image
- Changing colors, lighting, or atmosphere
- Modifying backgrounds or foregrounds
- Applying style changes to existing images
- Cropping or adjusting aspect ratio

NOT for:
- Creating new images from scratch (use generate_image)
- Format conversion only (use convert_image)
- Simple resizing without AI edits (use convert_image)

Example: "edit_image inputImagePath='./photo.jpg' editPrompt='remove the background and make it transparent'"
```

## Parameters

### Required parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `editPrompt` | string | Natural language instruction describing the edit (1-4000 characters) |

**Note:** Additionally, one of `inputImagePath` OR `inputImage` is required (but not both).

### Input source parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `inputImagePath` | string | Absolute path to local image file to edit |
| `inputImage` | string | Base64-encoded image data (alternative to inputImagePath) |
| `inputImageMimeType` | enum | MIME type of input image when using base64 |

**Input requirement:** At least one of `inputImagePath` OR `inputImage` must be provided. If both are provided, `inputImagePath` takes priority and `inputImage` is ignored. An error is returned only if neither is provided.

### Optional parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `aspectRatio` | enum | - | Target aspect ratio for edited image |
| `preserveStyle` | boolean | `true` | Preserve original artistic style, colors, and aesthetic |
| `fileName` | string | auto | Custom output filename (without extension) |

## Parameter details

### editPrompt

The natural language instruction describing what changes to make to the image. Be specific and clear.

**Good examples:**
- "Remove the person on the left side"
- "Change the sky to a vibrant sunset"
- "Add a rainbow in the background"
- "Make the image look like a watercolor painting"

**Avoid:**
- Vague instructions like "make it better" or "improve it"
- Multiple unrelated edits in one instruction (break them into separate calls)

### inputImagePath

Local file path to the image you want to edit. Must be an absolute path.

**Supported formats:**
- JPEG (.jpg, .jpeg)
- PNG (.png)
- WebP (.webp)
- GIF (.gif)
- BMP (.bmp)

**Constraints:**
- Maximum file size: 10 MB
- Path traversal (`../`) is blocked for security
- URLs (http://, https://) are not allowed (SSRF prevention)

### inputImage

Base64-encoded image data as an alternative to providing a file path. Useful when the image is already in memory.

When using `inputImage`, you should also provide `inputImageMimeType` for best results.

### inputImageMimeType

MIME type of the input image when using base64 encoding:

| Value | Format |
|-------|--------|
| `image/jpeg` | JPEG images |
| `image/png` | PNG images |
| `image/webp` | WebP images |
| `image/gif` | GIF images |
| `image/bmp` | BMP images |

### aspectRatio

Optional target aspect ratio for the edited image. If not specified, the original aspect ratio is preserved.

| Value | Use case |
|-------|----------|
| `1:1` | Square - social media posts, profile pictures |
| `2:3` | Portrait photography |
| `3:2` | Landscape photography |
| `3:4` | Standard portrait |
| `4:3` | Standard landscape |
| `4:5` | Instagram portrait |
| `5:4` | Print photos |
| `9:16` | Mobile/stories, Instagram stories, TikTok |
| `16:9` | Website banners, presentations, YouTube |
| `21:9` | Ultrawide, cinematic |

### preserveStyle

When `true` (default), the tool adds a modifier to the prompt that instructs the AI to maintain the original artistic style, color palette, and aesthetic while making the requested changes.

Set to `false` when you specifically want to change the style, such as "convert to oil painting" or "make it look like anime".

## Default values

| Parameter | Default value |
|-----------|---------------|
| `preserveStyle` | `true` |
| `aspectRatio` | (original) |
| `fileName` | auto-generated |

## Example usage

### Basic edit - background removal

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImagePath": "/path/to/photo.jpg",
    "editPrompt": "remove the background and make it transparent"
  }
}
```

### Object removal

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImagePath": "/path/to/group-photo.jpg",
    "editPrompt": "remove the person standing on the left"
  }
}
```

### Color adjustments

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImagePath": "/path/to/landscape.png",
    "editPrompt": "make the sky more vibrant blue and enhance the sunset colors"
  }
}
```

### Style modification (preserveStyle disabled)

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImagePath": "/path/to/photo.jpg",
    "editPrompt": "convert to watercolor painting style",
    "preserveStyle": false
  }
}
```

### Aspect ratio change for social media

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImagePath": "/path/to/photo.jpg",
    "editPrompt": "crop and adjust for Instagram story format",
    "aspectRatio": "9:16"
  }
}
```

### Object addition

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImagePath": "/path/to/room.jpg",
    "editPrompt": "add a modern floor lamp in the corner"
  }
}
```

### Using base64 input

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImage": "<base64-encoded-image-data>",
    "inputImageMimeType": "image/jpeg",
    "editPrompt": "enhance the lighting and add warm tones"
  }
}
```

### Custom filename

```json
{
  "tool": "edit_image",
  "arguments": {
    "inputImagePath": "/path/to/product.png",
    "editPrompt": "remove the background",
    "fileName": "product-transparent"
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
      "text": "Image edited successfully: edited-1234567890.png"
    },
    {
      "type": "image",
      "data": "<base64-encoded-image>",
      "mimeType": "image/png"
    },
    {
      "type": "resource",
      "resource": {
        "uri": "file:///path/to/output/edited-1234567890.png"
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
      "text": "{\"error\":\"InputValidationError\",\"message\":\"Edit image failed: no image provided. Provide either inputImagePath or inputImage parameter.\",\"code\":\"INPUT_VALIDATION_ERROR\",\"suggestion\":\"Check the input parameters and try again\",\"retryable\":false,\"correlationId\":\"uuid-here\"}"
    }
  ],
  "isError": true
}
```

## Common errors

| Error code | Description | Resolution |
|------------|-------------|------------|
| `INPUT_VALIDATION_ERROR` | Invalid or missing parameters | Check parameter values and constraints |
| `SECURITY_ERROR` | Path traversal or URL in path | Use valid absolute local paths |
| `FILE_OPERATION_ERROR` | Cannot read input or save output | Check file permissions and paths |
| `GEMINI_API_ERROR` | Gemini API failure | Retry after delay, simplify the edit prompt |

### Error message format

All error messages follow the format: `"{Action} failed: {reason}. {suggestion}"`

Example:
```
Edit image failed: prompt exceeds 4000 character limit. Shorten your prompt.
```

See [Error Reference](../troubleshooting/errors.md) for complete error documentation.

## API limits

| Limit | Value |
|-------|-------|
| Edit prompt max length | 4000 characters |
| Input image max size | 10 MB |
| Rate limit | 10 requests/minute |
| Response timeout | 30 seconds |

## Supported input formats

| Format | Extensions | Notes |
|--------|------------|-------|
| JPEG | .jpg, .jpeg | Most photos |
| PNG | .png | Graphics, transparency |
| WebP | .webp | Modern web format |
| GIF | .gif | First frame used for static edits |
| BMP | .bmp | Bitmap images |

## Tips for best results

1. **Be specific:** Instead of "improve the image", say "increase brightness and add warm tones"
2. **One change at a time:** For complex edits, break them into multiple calls
3. **Use preserveStyle wisely:** Keep it `true` for subtle edits, set to `false` for style transformations
4. **Check file size:** Large images (close to 10 MB) may take longer to process
5. **Provide clear context:** "Remove the red car on the left side" is better than "remove the car"

## Schema reference

Source: [`src/tools/edit-image/schema.ts`](../../src/tools/edit-image/schema.ts)

```typescript
export const editImageSchema = z.object({
  inputImagePath: z.string().min(1).optional(),
  inputImage: z.string().optional(),
  inputImageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp']).optional(),
  editPrompt: z.string().min(1).max(4000),
  aspectRatio: z.enum(['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9']).optional(),
  preserveStyle: z.boolean().default(true),
  fileName: z.string().optional(),
}).refine(
  (data) => data.inputImagePath !== undefined || data.inputImage !== undefined,
  { message: 'Provide either inputImagePath or inputImage' }
)
```

## Parameter aliases

The following parameter aliases are supported for convenience:

| Alias | Canonical |
|-------|-----------|
| `image_path`, `imagePath`, `input_image_path` | `inputImagePath` |
| `edit_prompt`, `instruction`, `prompt` | `editPrompt` |
| `aspect_ratio` | `aspectRatio` |
| `preserve_style` | `preserveStyle` |
| `file_name` | `fileName` |
| `input_image` | `inputImage` |
| `input_image_mime_type` | `inputImageMimeType` |

---

*Last verified: 2026-01-10*
