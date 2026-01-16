# Technical Brief: Add Image Converter Tool (`convert_image`)

## 1. Overview

This brief outlines the implementation of a dedicated `convert_image` tool within the MCP Banana Image Server. The goal is to expose the existing high-performance image processing capabilities (Format Conversion, Compression, Optimization) as a standalone utility, separate from the generation workflow.

## 2. Context & Architecture

The project currently possesses a robust `ImageProcessor` (`src/business/imageProcessor.ts`) built on top of `sharp`. This processor already handles:

- **Formats:** PNG, JPEG, WebP, AVIF.
- **Compression Presets:** Lossless, High, Balanced, Maximum.
- **Security:** Decompression bomb protection, size limits.
- **Performance:** Timeout handling, instance reuse.

**Strategy:** We will strictly **reuse** this existing logic. We will NOT create new processing logic. The implementation is purely an "Exposition Layer" change—wiring the existing business logic to a new MCP tool interface.

## 3. Implementation Steps

### 3.1. Type Definitions

**File:** `src/types/mcp.ts`

Define the input interface for the new tool. This ensures type safety and clear documentation for LLM clients.

```typescript
// New Interface
export interface ConvertImageParams {
  /** Absolute path to the source image file */
  sourcePath: string;
  /** Optional: Output filename or full path. If omitted, uses source name + new ext in default output dir */
  destinationPath?: string;
  /** Target output format */
  outputFormat: OutputFormat;
  /** Compression level preset (default: 'balanced') */
  compressionPreset?: CompressionPreset;
  /** Optional: Override quality (1-100) */
  quality?: number;
  /** Strip metadata for privacy/size (default: true) */
  stripMetadata?: boolean;
  // Future extensibility: resize options
}
```

### 3.2. Tool Registration

**File:** `src/server/mcpServer.ts` -> `getToolsList()`

Register the new tool schema so clients (Claude/Cursor) can discover it.

- **Name:** `convert_image`
- **Description:** "Convert and optimize local images using high-performance processing. Supports format conversion (WebP/AVIF/JPG/PNG) and smart compression presets."
- **Schema:** Map the `ConvertImageParams` structure to the JSON Schema format required by MCP.

### 3.3. Handler Implementation

**File:** `src/server/mcpServer.ts` -> `MCPServerImpl` class

Create a new private method: `async handleConvertImage(params: ConvertImageParams)`

**Logic Flow:**

1.  **Validation:**
    - Verify `sourcePath` exists using `fs.stat` / `fs.access`.
    - Validate `processingOptions` (handled by shared logic, but basic param checks here).
2.  **Input Reading:**
    - Read the file at `sourcePath` into a `Buffer`.
3.  **Processing (The Reuse):**
    - Call `this.imageProcessor.processImage(inputBuffer, options)`.
    - _Note:_ Map `ConvertImageParams` to `ImageProcessingOptions`.
4.  **Output Path Determination:**
    - If `destinationPath` is provided: Use as is (ensure directory exists).
    - If NOT provided: Generate path in `config.imageOutputDir` using original filename stem + new extension.
    - Use `SecurityManager.sanitizeFilePath` to prevent directory traversal attacks.
5.  **Saving:**
    - Use `this.fileManager.saveImage` or direct write, ensuring consistency with existing file handling patterns.
6.  **Response:**
    - Return a standard MCP success result containing:
      - New file path.
      - Original size vs. New size.
      - Compression ratio.

### 3.4. Signal Wiring

**File:** `src/server/mcpServer.ts` -> `callTool()`

Add a switch case/conditional to route the `convert_image` tool name to the new handler.

```typescript
if (name === "convert_image") {
  return await this.handleConvertImage(args as unknown as ConvertImageParams);
}
```

## 4. Acceptance Criteria

1.  **Usage:** The agent/user can request "Convert this image to WebP" and the tool handles it.
2.  **Performance:** Large images (>25MB) are handled gracefully (or rejected per existing limits) without crashing the server.
3.  **Formats:** Successful conversion between all supported pairs (e.g., PNG -> AVIF, JPG -> WebP).
4.  **Output:** File is saved correctly, valid, and viewable. Metadata is stripped by default.
5.  **Error Handling:**
    - Invalid source path returns a clear error.
    - Corrupt input file is handled gracefully.
