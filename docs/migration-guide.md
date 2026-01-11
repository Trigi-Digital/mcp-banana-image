# Migration Guide: v1 → v2.0.0

This guide helps you migrate your MCP Image integration from v1 to v2. It covers breaking changes, parameter renames, behavior changes, and new features.

**Version:** v1.x → v2.0.0
**Date:** 2026-01-10

---

## Table of Contents

- [Quick Start](#quick-start)
- [Breaking Changes](#breaking-changes)
  - [Response Format (ADR-005)](#1-response-format-adr-005)
  - [Error Response Format (ADR-006)](#2-error-response-format-adr-006)
  - [Default Behavior Changes](#3-default-behavior-changes)
- [Deprecations](#deprecations)
  - [snake_case Parameters](#1-snake_case-parameters)
- [New Features](#new-features)
  - [convert_image Tool](#1-convert_image-tool)
  - [Prompt Enhancement](#2-prompt-enhancement)
  - [Compression Presets](#3-compression-presets)
- [Tool-Specific Changes](#tool-specific-changes)
  - [generate_image](#generate_image)
  - [generate_image_pro](#generate_image_pro)
  - [edit_image](#edit_image)
  - [convert_image (NEW)](#convert_image-new)
- [Parameter Migration Tables](#parameter-migration-tables)
- [Migration Checklist](#migration-checklist)
- [Troubleshooting](#troubleshooting)

---

## Quick Start

For most integrations, the migration requires minimal changes:

1. **Update parameter names** from snake_case to camelCase (v1 names still work but are deprecated)
2. **Update error handling** to parse the new structured JSON error format
3. **Update response parsing** to handle multi-content responses

**Minimal migration example:**

```typescript
// v1 (still works, but deprecated)
{
  prompt: "A sunset over mountains",
  aspect_ratio: "16:9",
  output_format: "jpeg"
}

// v2 (preferred)
{
  prompt: "A sunset over mountains",
  aspectRatio: "16:9",
  outputFormat: "jpeg"
}
```

---

## Breaking Changes

### 1. Response Format (ADR-005)

**Severity:** BREAKING
**Impact:** All response parsing code must be updated

#### What Changed

v2 responses now include multiple content types, including a file URI for the generated image.

#### Before (v1)

```typescript
// v1: Single content response
{
  content: [{
    type: "text",
    text: "Image generated successfully"
  }],
  isError: false
}
```

#### After (v2)

```typescript
// v2: Multi-content response with image data and file URI
{
  content: [
    {
      type: "text",
      text: JSON.stringify({
        status: "success",
        filePath: "/path/to/output/image.png",
        format: "png",
        // Additional metadata...
      })
    },
    {
      type: "image",
      data: "{base64-encoded-image}",
      mimeType: "image/png"
    },
    {
      type: "resource",
      resource: {
        uri: "file:///path/to/output/image.png"
      }
    }
  ],
  isError: false
}
```

#### Migration Steps

1. Update response parsing to handle multiple content blocks
2. Use `content[0]` for the text status message
3. Use `content[1]` for the image data (base64)
4. Use `content[2]` for the file URI resource

```typescript
// v2 response parsing example
function parseResponse(result: CallToolResult) {
  if (result.isError) {
    // Handle error (see Error Response Format below)
    return;
  }

  // Parse text status (first content block)
  const textContent = result.content[0];
  if (textContent?.type === "text") {
    const status = JSON.parse(textContent.text);
    console.log("File saved to:", status.filePath);
  }

  // Access image data (second content block)
  const imageContent = result.content[1];
  if (imageContent?.type === "image") {
    const base64Data = imageContent.data;
    const mimeType = imageContent.mimeType;
    // Use image data...
  }

  // Access file URI (third content block)
  const resourceContent = result.content[2];
  if (resourceContent?.type === "resource") {
    const fileUri = resourceContent.resource.uri;
    console.log("File URI:", fileUri);
  }
}
```

---

### 2. Error Response Format (ADR-006)

**Severity:** BREAKING
**Impact:** All error handling code must be updated

#### What Changed

v2 errors now include structured JSON with error details, suggestions, and retry information.

#### Before (v1)

```typescript
// v1: Simple error message
{
  content: [{
    type: "text",
    text: "Failed to generate image: prompt too long"
  }],
  isError: true
}
```

#### After (v2)

```typescript
// v2: Structured error with actionable details
{
  content: [{
    type: "text",
    text: JSON.stringify({
      error: "ValidationError",
      message: "Prompt exceeds 4000 character limit",
      code: "PROMPT_TOO_LONG",
      suggestion: "Shorten the prompt to 4000 characters or less",
      retryable: false,
      correlationId: "abc-123-def-456"
    })
  }],
  isError: true
}
```

#### Migration Steps

1. Parse the error text as JSON
2. Access structured fields for error handling
3. Use `suggestion` field to provide user guidance
4. Use `retryable` field to determine retry logic

```typescript
// v2 error handling example
function handleError(result: CallToolResult) {
  const textContent = result.content[0];
  if (textContent?.type === "text") {
    const error = JSON.parse(textContent.text);

    console.error(`${error.error}: ${error.message}`);
    console.log(`Suggestion: ${error.suggestion}`);

    if (error.retryable) {
      // Implement retry logic
    }

    // Log correlation ID for debugging
    console.debug(`Correlation ID: ${error.correlationId}`);
  }
}
```

#### Error Codes Reference

| Code | Description | Retryable |
|------|-------------|-----------|
| `PROMPT_TOO_LONG` | Prompt exceeds 4000 characters | No |
| `INVALID_ASPECT_RATIO` | Unsupported aspect ratio | No |
| `INVALID_OUTPUT_FORMAT` | Unsupported output format | No |
| `FILE_NOT_FOUND` | Input file does not exist | No |
| `API_ERROR` | External API error | Yes |
| `RATE_LIMIT_EXCEEDED` | API rate limit reached | Yes |

---

### 3. Default Behavior Changes

**Severity:** BREAKING
**Impact:** May affect output if relying on old defaults

#### stripMetadata Now Defaults to `true`

**What Changed:** For privacy, metadata is now stripped from output images by default.

**v1 Default:** `stripMetadata: false` (metadata preserved)
**v2 Default:** `stripMetadata: true` (metadata removed)

**If you need metadata preserved:**

```typescript
// Explicitly set to false to preserve metadata
{
  prompt: "A landscape photo",
  stripMetadata: false  // Keep EXIF and other metadata
}
```

---

## Deprecations

### 1. snake_case Parameters

**Severity:** DEPRECATION
**Impact:** snake_case parameters still work but will be removed in v3

All parameters have been renamed from snake_case to camelCase for consistency with JavaScript/TypeScript conventions. The old names still work via automatic alias normalization, but you should update to the new names.

#### Why the Change

- Aligns with JavaScript/TypeScript naming conventions
- Consistent with MCP SDK patterns
- Better IDE autocomplete support

#### Parameter Mapping

See [Parameter Migration Tables](#parameter-migration-tables) for complete mappings.

---

## New Features

### 1. convert_image Tool

**Type:** ENHANCEMENT
**Impact:** New tool for format conversion without API cost

A new tool `convert_image` allows you to convert images between formats locally using Sharp, without consuming API credits.

```typescript
// Convert PNG to WebP with maximum compression
{
  inputPath: "/path/to/image.png",
  outputFormat: "webp",
  compressionPreset: "maximum"
}
```

**Supported conversions:**
- Input: PNG, JPEG, WebP, GIF, BMP
- Output: PNG, JPEG, WebP, AVIF

**Benefits:**
- No API cost (local processing)
- Fast conversion
- Compression presets for size optimization

---

### 2. Prompt Enhancement

**Type:** ENHANCEMENT
**Impact:** Better image generation results by default

Prompts are now automatically enhanced using AI to improve generation quality. This is enabled by default.

**To disable prompt enhancement:**

```typescript
{
  prompt: "A cat",
  skipPromptEnhancement: true  // Use prompt as-is
}
```

**To see the enhanced prompt:**

```typescript
{
  prompt: "A cat",
  showEnhancedPrompt: true  // Include enhanced prompt in response
}
```

---

### 3. Compression Presets

**Type:** ENHANCEMENT
**Impact:** Simplified image size optimization

New compression presets provide easy-to-use quality/size tradeoffs:

| Preset | Description | Use Case |
|--------|-------------|----------|
| `lossless` | No quality loss | Archival, editing |
| `high` | Minimal quality loss | High-quality output |
| `balanced` | Good quality/size | Default, general use |
| `maximum` | Smallest file size | Web optimization |

```typescript
{
  prompt: "A landscape photo",
  outputFormat: "webp",
  compressionPreset: "maximum"  // Smallest file size
}
```

---

## Tool-Specific Changes

### generate_image

#### Parameter Changes

| v1 Parameter | v2 Parameter | Notes |
|--------------|--------------|-------|
| `aspect_ratio` | `aspectRatio` | Default: `"1:1"` |
| `output_format` | `outputFormat` | Default: `"png"` |
| `file_name` | `fileName` | Optional |
| `input_image_path` | `inputImagePath` | For image-to-image |
| `input_image` | `inputImage` | Base64 input |
| `skip_prompt_enhancement` | `skipPromptEnhancement` | Default: `false` |
| `show_enhanced_prompt` | `showEnhancedPrompt` | Default: `false` |
| `strip_metadata` | `stripMetadata` | **Default changed: `true`** |
| `compression_preset` | `compressionPreset` | NEW in v2 |

#### New Parameters in v2

- `style` - Style preset (photorealistic, illustration, anime, etc.)
- `compressionPreset` - Compression level (lossless, high, balanced, maximum)
- `quality` - Custom quality value (1-100)
- `purpose` - Intended use for enhanced prompt optimization

#### Example Migration

```typescript
// v1
{
  prompt: "A mountain landscape",
  aspect_ratio: "16:9",
  output_format: "jpeg",
  file_name: "landscape"
}

// v2
{
  prompt: "A mountain landscape",
  aspectRatio: "16:9",
  outputFormat: "jpeg",
  fileName: "landscape",
  compressionPreset: "high"  // New in v2
}
```

---

### generate_image_pro

The `generate_image_pro` tool shares all parameters with `generate_image`. See the [generate_image](#generate_image) section above.

**Key difference:** `generate_image_pro` is designed for power users and surfaces all available parameters in its description.

---

### edit_image

#### Parameter Changes

| v1 Parameter | v2 Parameter | Notes |
|--------------|--------------|-------|
| `image_path` | `inputImagePath` | Preferred name |
| `imagePath` | `inputImagePath` | Alias |
| `input_image_path` | `inputImagePath` | Alias |
| `edit_prompt` | `editPrompt` | Edit instruction |
| `instruction` | `editPrompt` | Alias |
| `prompt` | `editPrompt` | Alias |
| `aspect_ratio` | `aspectRatio` | Optional |
| `preserve_style` | `preserveStyle` | Default: `true` |
| `file_name` | `fileName` | Optional |

#### Example Migration

```typescript
// v1
{
  image_path: "/path/to/image.png",
  edit_prompt: "Remove the background",
  preserve_style: true
}

// v2
{
  inputImagePath: "/path/to/image.png",
  editPrompt: "Remove the background",
  preserveStyle: true
}
```

---

### convert_image (NEW)

This tool is new in v2. It converts images between formats using local Sharp processing (no API cost).

#### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `inputPath` | string | Yes | - | Path to input image |
| `outputFormat` | enum | Yes | - | Target format: png, jpeg, webp, avif |
| `compressionPreset` | enum | No | `"balanced"` | lossless, high, balanced, maximum |
| `quality` | number | No | - | Custom quality (1-100) |
| `fileName` | string | No | - | Output filename (without extension) |
| `stripMetadata` | boolean | No | `true` | Remove EXIF metadata |

#### Example Usage

```typescript
// Convert to WebP with maximum compression
{
  inputPath: "/path/to/large-image.png",
  outputFormat: "webp",
  compressionPreset: "maximum"
}

// Convert to JPEG with custom quality
{
  inputPath: "/path/to/image.webp",
  outputFormat: "jpeg",
  quality: 85
}

// Convert to AVIF (modern format, smaller files)
{
  inputPath: "/path/to/photo.jpg",
  outputFormat: "avif",
  compressionPreset: "balanced"
}
```

---

## Parameter Migration Tables

### generate_image & generate_image_pro

| v1 (Deprecated) | v2 (Preferred) | Still Works? |
|-----------------|----------------|--------------|
| `format` | `outputFormat` | Yes |
| `output_format` | `outputFormat` | Yes |
| `aspect_ratio` | `aspectRatio` | Yes |
| `image_size` | `imageSize` | Yes |
| `file_name` | `fileName` | Yes |
| `input_image_path` | `inputImagePath` | Yes |
| `input_image` | `inputImage` | Yes |
| `input_image_mime_type` | `inputImageMimeType` | Yes |
| `blend_images` | `blendImages` | Yes |
| `maintain_character_consistency` | `maintainCharacterConsistency` | Yes |
| `use_world_knowledge` | `useWorldKnowledge` | Yes |
| `use_google_search` | `useGoogleSearch` | Yes |
| `compression_preset` | `compressionPreset` | Yes |
| `strip_metadata` | `stripMetadata` | Yes |
| `skip_prompt_enhancement` | `skipPromptEnhancement` | Yes |
| `show_enhanced_prompt` | `showEnhancedPrompt` | Yes |

### edit_image

| v1 (Deprecated) | v2 (Preferred) | Still Works? |
|-----------------|----------------|--------------|
| `image_path` | `inputImagePath` | Yes |
| `imagePath` | `inputImagePath` | Yes |
| `input_image_path` | `inputImagePath` | Yes |
| `edit_prompt` | `editPrompt` | Yes |
| `instruction` | `editPrompt` | Yes |
| `prompt` | `editPrompt` | Yes |
| `aspect_ratio` | `aspectRatio` | Yes |
| `preserve_style` | `preserveStyle` | Yes |
| `file_name` | `fileName` | Yes |
| `input_image` | `inputImage` | Yes |
| `input_image_mime_type` | `inputImageMimeType` | Yes |

### convert_image (NEW)

While `convert_image` is new in v2, it supports snake_case aliases for consistency:

| v1 (Alias) | v2 (Preferred) | Still Works? |
|------------|----------------|--------------|
| `input_path` | `inputPath` | Yes |
| `output_format` | `outputFormat` | Yes |
| `compression_preset` | `compressionPreset` | Yes |
| `file_name` | `fileName` | Yes |
| `strip_metadata` | `stripMetadata` | Yes |

---

## Migration Checklist

Use this checklist to verify your migration is complete:

### Required Changes

- [ ] **Response Parsing:** Updated to handle multi-content responses (text, image, resource)
- [ ] **Error Handling:** Updated to parse JSON error structure with `error`, `message`, `code`, `suggestion`, `retryable`
- [ ] **Metadata Behavior:** Verified `stripMetadata: true` default is acceptable, or explicitly set to `false`

### Recommended Changes

- [ ] **Parameter Names:** Updated all parameters to camelCase
  - [ ] `aspect_ratio` → `aspectRatio`
  - [ ] `output_format` → `outputFormat`
  - [ ] `file_name` → `fileName`
  - [ ] `strip_metadata` → `stripMetadata`
  - [ ] (all other snake_case parameters)
- [ ] **Prompt Enhancement:** Tested with automatic enhancement; added `skipPromptEnhancement: true` if needed
- [ ] **Compression:** Evaluated new `compressionPreset` options for size optimization
- [ ] **New Tool:** Considered using `convert_image` for format conversion (no API cost)

### Verification Steps

- [ ] All existing image generation calls work correctly
- [ ] Error responses are handled properly with new format
- [ ] Output images have expected metadata (stripped or preserved)
- [ ] File URIs in responses are accessible
- [ ] Tests updated and passing

---

## Troubleshooting

### Common Issues

#### "Cannot read properties of undefined"

**Cause:** Accessing response content without checking array index.

**Fix:** Always check content array bounds:

```typescript
// Wrong
const text = result.content[0].text;

// Correct
const textContent = result.content[0];
if (textContent?.type === "text") {
  const text = textContent.text;
}
```

#### "JSON.parse failed on error response"

**Cause:** Error text is now JSON that needs parsing.

**Fix:**

```typescript
if (result.isError) {
  const errorContent = result.content[0];
  if (errorContent?.type === "text") {
    const error = JSON.parse(errorContent.text);
    console.error(error.message);
  }
}
```

#### "Images have no EXIF data"

**Cause:** `stripMetadata` now defaults to `true`.

**Fix:** Explicitly set `stripMetadata: false` if you need metadata:

```typescript
{
  prompt: "A photo",
  stripMetadata: false
}
```

#### "Parameter X is not recognized"

**Cause:** Typo in camelCase parameter name.

**Fix:** Check the parameter tables above for correct spelling. Note that both snake_case and camelCase work, but camelCase is preferred:

- `aspectRatio` (not `aspectratio` or `Aspectratio`)
- `outputFormat` (not `outputformat`)
- `inputImagePath` (not `inputimagepath`)

### Getting Help

- [API Documentation](./api-reference.md)
- [Quick Start Guide](./quick-start.md)
- [Troubleshooting Errors](./troubleshooting/errors.md)
- [GitHub Issues](https://github.com/trigidigital/mcp-banana-image/issues)

---

*Last updated: 2026-01-10*
