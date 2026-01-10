# MCP Image Generator - Source Tree

> Complete file structure with descriptions

## Root Directory

```
mcp-image/
├── package.json              # NPM manifest with scripts and dependencies
├── package-lock.json         # Dependency lock file
├── tsconfig.json             # TypeScript compiler configuration
├── biome.json                # Biome linter/formatter configuration
├── vitest.config.mjs         # Vitest test framework configuration
├── server.json               # MCP server manifest for registry
├── README.md                 # Project readme
├── LICENSE                   # MIT license file
├── .gitignore                # Git ignore patterns
│
├── .github/
│   └── workflows/
│       └── ci.yml            # GitHub Actions CI pipeline
│
├── scripts/
│   ├── cleanup-test-processes.sh    # Shell script to clean up test processes
│   └── show-coverage.js             # Node script to display coverage report
│
├── dist/                     # Compiled output (generated)
│   └── ...
│
├── coverage/                 # Test coverage reports (generated)
│   └── ...
│
├── output/                   # Default image output directory
│   └── ...
│
└── src/                      # Source code
    └── ...
```

## Source Code (`src/`)

### Entry Point

| File | Description |
|------|-------------|
| `index.ts` | Application entry point, exports public API, starts MCP server |

### API Layer (`src/api/`)

External API clients for Gemini AI.

| File | Description |
|------|-------------|
| `geminiClient.ts` | Image generation client using Gemini 3 Pro Image Preview |
| `geminiTextClient.ts` | Text generation client using Gemini 2.0 Flash for prompt enhancement |

**Tests (`src/api/__tests__/`):**
| File | Description |
|------|-------------|
| `geminiClient.test.ts` | Tests for image generation client |
| `geminiTextClient.test.ts` | Tests for text generation client |

### Business Layer (`src/business/`)

Core business logic and domain operations.

| File | Description |
|------|-------------|
| `fileManager.ts` | Image file saving, directory management, filename generation |
| `inputValidator.ts` | Validates prompts, images, aspect ratios, file paths |
| `responseBuilder.ts` | Builds MCP-compatible success/error responses |
| `structuredPromptGenerator.ts` | AI-powered prompt enhancement using best practices |

**Tests (`src/business/__tests__/`):**
| File | Description |
|------|-------------|
| `fileManager.test.ts` | Tests for file operations |
| `inputValidator.test.ts` | Tests for input validation |
| `responseBuilder.test.ts` | Tests for response building |
| `structuredPromptGenerator.test.ts` | Tests for prompt generation |

### Server Layer (`src/server/`)

MCP protocol implementation.

| File | Description |
|------|-------------|
| `mcpServer.ts` | Main MCP server class with tool registration and handling |
| `errorHandler.ts` | Centralized error handling with Result type wrapping |

**Tests (`src/server/__tests__/`):**
| File | Description |
|------|-------------|
| `mcpServer.test.ts` | Tests for MCP server functionality |
| `errorHandler.test.ts` | Tests for error handling |

### Types Layer (`src/types/`)

TypeScript type definitions.

| File | Description |
|------|-------------|
| `mcp.ts` | MCP-related types (GenerateImageParams, MCPServerConfig, etc.) |
| `result.ts` | Result<T,E> type pattern with Ok/Err helpers |

**Tests (`src/types/__tests__/`):**
| File | Description |
|------|-------------|
| `result.test.ts` | Tests for Result type utilities |

### Utils Layer (`src/utils/`)

Cross-cutting utilities and helpers.

| File | Description |
|------|-------------|
| `config.ts` | Environment variable loading and validation |
| `errors.ts` | Custom error classes (InputValidationError, GeminiAPIError, etc.) |
| `logger.ts` | Structured JSON logging with sensitive data redaction |
| `security.ts` | Path sanitization, traversal prevention, security utilities |

**Tests (`src/utils/__tests__/`):**
| File | Description |
|------|-------------|
| `config.test.ts` | Tests for configuration loading |
| `logger.test.ts` | Tests for logging and redaction |
| `security.test.ts` | Tests for security utilities |

### Test Utilities (`src/tests/`)

Shared test helpers and mocks.

**Helpers (`src/tests/helpers/`):**
| File | Description |
|------|-------------|
| `imageTestHelpers.ts` | Helper functions for image-related tests |
| `promptTestHelpers.ts` | Helper functions for prompt-related tests |

**Mocks (`src/tests/mocks/`):**
| File | Description |
|------|-------------|
| `geminiImageClientMock.ts` | Mock implementation of GeminiClient |
| `geminiTextClientMock.ts` | Mock implementation of GeminiTextClient |

## File Statistics

| Category | Count |
|----------|-------|
| Source files (*.ts) | 14 |
| Test files (*.test.ts) | 12 |
| Test helpers | 2 |
| Test mocks | 2 |
| Config files | 5 |
| Scripts | 2 |
| Documentation | 3 |
| **Total** | **40** |

## Key Dependencies

### Production
- `@modelcontextprotocol/sdk` - MCP server framework
- `@google/genai` - Google Gemini AI client

### Development
- `typescript` - TypeScript compiler
- `@biomejs/biome` - Linter & formatter
- `vitest` - Test framework
- `tsx` - TypeScript execution
