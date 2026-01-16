# MCP Image Generator - Architecture Documentation

> Auto-generated documentation for AI-assisted development

## Overview

**mcp-image** is an MCP (Model Context Protocol) server that provides AI-powered image generation capabilities using Google's Gemini AI models. It features intelligent prompt enhancement and supports both text-to-image and image-to-image generation.

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        MCP Client                               │
│                   (Claude, IDE, etc.)                           │
└───────────────────────────┬─────────────────────────────────────┘
                            │ stdio (JSON-RPC)
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                      MCP Server Layer                           │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    MCPServerImpl                         │   │
│  │  - Tool registration (generate_image)                    │   │
│  │  - Request/Response handling                             │   │
│  │  - Error handling via ErrorHandler                       │   │
│  └─────────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        ▼                   ▼                   ▼
┌───────────────┐   ┌───────────────┐   ┌───────────────┐
│   Business    │   │     API       │   │    Utils      │
│    Logic      │   │   Clients     │   │               │
├───────────────┤   ├───────────────┤   ├───────────────┤
│ InputValidator│   │ GeminiClient  │   │ Config        │
│ FileManager   │   │ (Image Gen)   │   │ Logger        │
│ ResponseBuildr│   │               │   │ Security      │
│ PromptGenrator│   │ GeminiText    │   │ Errors        │
│               │   │ Client        │   │               │
└───────────────┘   └───────┬───────┘   └───────────────┘
                            │
                            ▼
                ┌───────────────────────┐
                │   Google Gemini API   │
                │  - gemini-3-pro-image │
                │  - gemini-3-flash-preview │
                └───────────────────────┘
```

## Layer Responsibilities

### 1. Server Layer (`src/server/`)

| Component | File | Responsibility |
|-----------|------|----------------|
| **MCPServerImpl** | `mcpServer.ts` | Main MCP server class, tool registration, request routing |
| **ErrorHandler** | `errorHandler.ts` | Centralized error handling, Result type wrapping |

### 2. API Layer (`src/api/`)

| Component | File | Responsibility |
|-----------|------|----------------|
| **GeminiClient** | `geminiClient.ts` | Image generation via Gemini 3 Pro Image Preview |
| **GeminiTextClient** | `geminiTextClient.ts` | Text generation for prompt enhancement via Gemini 2.0 Flash |

### 3. Business Layer (`src/business/`)

| Component | File | Responsibility |
|-----------|------|----------------|
| **InputValidator** | `inputValidator.ts` | Validate prompts, images, aspect ratios |
| **FileManager** | `fileManager.ts` | Save images, manage directories |
| **ResponseBuilder** | `responseBuilder.ts` | Build MCP-compatible responses |
| **StructuredPromptGenerator** | `structuredPromptGenerator.ts` | AI-powered prompt enhancement |

### 4. Utils Layer (`src/utils/`)

| Component | File | Responsibility |
|-----------|------|----------------|
| **Config** | `config.ts` | Environment variable loading & validation |
| **Logger** | `logger.ts` | Structured JSON logging with sensitive data redaction |
| **Security** | `security.ts` | Path sanitization, traversal prevention |
| **Errors** | `errors.ts` | Custom error classes with suggestions |

## Data Flow

### Image Generation Flow

```
1. MCP Client sends generate_image request
        │
        ▼
2. MCPServerImpl.callTool("generate_image", params)
        │
        ▼
3. InputValidator.validateGenerateImageParams(params)
        │ ✓ Valid
        ▼
4. StructuredPromptGenerator.generateStructuredPrompt()
   └── GeminiTextClient.generateText() [Gemini 2.0 Flash]
        │
        ▼
5. GeminiClient.generateImage(structuredPrompt)
   └── Gemini 3 Pro Image Preview API
        │
        ▼
6. FileManager.saveImage(imageBuffer, outputPath)
        │
        ▼
7. ResponseBuilder.buildSuccessResponse()
        │
        ▼
8. Return MCP response with file:// URI
```

## Design Patterns

### 1. Result Type Pattern

Type-safe error handling without exceptions:

```typescript
type Result<T, E extends Error> =
  | { success: true; data: T }
  | { success: false; error: E }

// Usage
const result = validatePrompt(input)
if (!result.success) {
  return Err(result.error)
}
// result.data is now safely typed as T
```

### 2. Factory Functions

All major components use factory functions for testability:

```typescript
// Instead of: new GeminiClient(config)
const client = createGeminiClient(config)
const fileManager = createFileManager()
const responseBuilder = createResponseBuilder()
```

### 3. Dependency Injection

Components receive dependencies via constructor:

```typescript
class StructuredPromptGeneratorImpl {
  constructor(private readonly geminiTextClient: GeminiTextClient) {}
}
```

### 4. Layered Architecture

Clear separation of concerns:
- **Server**: Protocol handling only
- **Business**: Domain logic only
- **API**: External service communication only
- **Utils**: Cross-cutting concerns

## Security Considerations

### Path Traversal Prevention

```typescript
// SecurityManager validates all file paths
if (inputPath.includes('..')) {
  return Err(new SecurityError('Path traversal attempt detected'))
}
```

### Sensitive Data Redaction

Logger automatically redacts:
- API keys
- Passwords/tokens
- Credit card numbers
- Email addresses
- Long alphanumeric strings

### Input Validation

All inputs validated before processing:
- Prompt length: 1-4000 characters
- Image size: max 10MB
- Supported formats: JPEG, PNG, WebP, GIF, BMP
- Aspect ratios: whitelist validation

## Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GEMINI_API_KEY` | Yes | - | Google AI API key |
| `GEMINI_BASE_URL` | No | - | Custom API endpoint URL (e.g., for proxy or self-hosted) |
| `IMAGE_OUTPUT_DIR` | No | `./output` | Image save directory |
| `SKIP_PROMPT_ENHANCEMENT` | No | `false` | Disable AI prompt optimization |

## Testing Strategy

- **Unit Tests**: Each module has co-located `__tests__/` directory
- **Mocks**: Dedicated mock implementations in `src/tests/mocks/`
- **Helpers**: Test utilities in `src/tests/helpers/`
- **Framework**: Vitest with V8 coverage

## Tool organization (ADR-002)

> For the complete list of Architecture Decision Records, see [docs/adr/](./adr/README.md).

Each tool follows a standard file structure:

```
src/tools/{tool-name}/
├── index.ts           # Tool definition + handler (thin wrapper)
├── schema.ts          # Zod validation schema
├── handler.ts         # Core handler logic
├── types.ts           # Tool-specific types (optional)
└── __tests__/
    ├── handler.test.ts
    └── schema.test.ts
```

### Current tools

| Tool | Directory | Status |
|------|-----------|--------|
| `generate_image` | `src/tools/generate-image/` | Implemented |
| `generate_image_pro` | `src/tools/generate-image-pro/` | Implemented |
| `edit_image` | `src/tools/edit-image/` | Stub (Story 2.2) |
| `convert_image` | `src/tools/convert-image/` | Stub (Story 3.2) |

### Tool description format (ADR-003)

All tool descriptions follow this template:

```
{Primary use case description}

Use this when:
- {Scenario 1}
- {Scenario 2}

NOT for:
- {Anti-pattern} (use {alternative} instead)

Example: "{Concrete usage example}"
```

### Core module integration

Tools integrate with core modules:

| Module | Purpose | Usage |
|--------|---------|-------|
| `GeminiClient` | AI image generation | `generateImage(prompt, options)` |
| `PromptEnhancer` | Prompt optimization | `enhancePrompt(rawPrompt)` |
| `FileManager` | Save output files | `saveImage(buffer, path)` |
| `ResponseBuilder` | Build MCP responses | `buildSuccessResponse(...)` |
| `SecurityManager` | Path validation | `validatePath(inputPath)` |

### Adding a new tool

1. Create tool directory structure:
   ```bash
   mkdir -p src/tools/{tool-name}/__tests__
   ```

2. Define schema (`schema.ts`):
   ```typescript
   import { z } from 'zod'

   export const myToolSchema = z.object({
     // parameters...
   })
   ```

3. Create handler (`handler.ts`):
   ```typescript
   import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'

   export async function handleMyTool(
     args: MyToolInput
   ): Promise<CallToolResult> {
     // implementation...
   }
   ```

4. Register tool in `src/tools/index.ts`:
   ```typescript
   toolRegistry.set(ToolNames.MY_TOOL, {
     tool: { name, description, inputSchema },
     handler: myToolHandler,
     metadata: { category: 'generation', ... }
   })
   ```

5. Add tests (`__tests__/handler.test.ts`, `__tests__/schema.test.ts`)

6. Update documentation in `docs/api/`

### Testing requirements

| Requirement | Target |
|-------------|--------|
| Coverage | >80% |
| Unit tests | All handler logic |
| Schema tests | All validation cases |
| Integration tests | Core module interactions |

Tests are co-located with source files in `__tests__/` directories.

## Dependencies

### Production

| Package | Purpose |
|---------|---------|
| `@modelcontextprotocol/sdk` | MCP server framework |
| `@google/genai` | Gemini AI API client |

### Development

| Package | Purpose |
|---------|---------|
| `typescript` | Type checking & compilation |
| `@biomejs/biome` | Linting & formatting |
| `vitest` | Testing framework |
| `tsx` | TypeScript execution for dev |

---

*Last verified: 2026-01-10*
