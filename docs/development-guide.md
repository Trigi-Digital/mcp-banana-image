# MCP Image Generator - Development Guide

> Guide for developers working on mcp-image

## Prerequisites

- **Node.js** 20.x or higher
- **npm** (included with Node.js)
- **Google Gemini API Key** from [AI Studio](https://aistudio.google.com/apikey)

## Quick Start

```bash
# Clone repository
git clone https://github.com/shinpr/mcp-image.git
cd mcp-image

# Install dependencies
npm install

# Set up environment
export GEMINI_API_KEY="your-api-key-here"

# Run in development mode
npm run dev
```

## Project Structure

```
src/
├── index.ts              # Entry point
├── api/                  # External API clients
├── business/             # Business logic
├── server/               # MCP server implementation
├── types/                # TypeScript types
├── utils/                # Utilities
└── tests/                # Test helpers & mocks
```

## Development Workflow

### 1. Start Development Server

```bash
npm run dev
```

Uses `tsx` for fast TypeScript execution with hot reload.

### 2. Run Tests

```bash
# Run once
npm test

# Watch mode
npm run test:watch

# With coverage
npm run test:coverage
```

### 3. Lint & Format

```bash
# Check linting
npm run lint

# Fix lint issues
npm run lint:fix

# Format code
npm run format

# Check formatting
npm run format:check

# Run all checks
npm run check

# Fix all issues
npm run check:fix
```

### 4. Build for Production

```bash
npm run build
```

Outputs to `dist/` directory.

## Code Style Guide

### TypeScript Configuration

- **Target**: ES2020
- **Module**: CommonJS
- **Strict Mode**: Enabled (all strict checks)
- **No Implicit Any**: Enforced

### Biome Configuration

- **Indent**: 2 spaces
- **Quotes**: Single quotes
- **Semicolons**: As needed (ASI)
- **Line Width**: 100 characters

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Files | camelCase | `geminiClient.ts` |
| Classes | PascalCase | `MCPServerImpl` |
| Interfaces | PascalCase | `GenerateImageParams` |
| Functions | camelCase | `createGeminiClient` |
| Constants | UPPER_SNAKE | `DEFAULT_CONFIG` |
| Types | PascalCase | `AspectRatio` |

## Adding New Features

### 1. Adding a New MCP Tool

1. Define tool in `MCPServerImpl.getToolsList()`:

```typescript
{
  name: 'my_new_tool',
  description: 'Description here',
  inputSchema: {
    type: 'object',
    properties: {
      param1: { type: 'string', description: '...' }
    },
    required: ['param1']
  }
}
```

2. Add handler in `MCPServerImpl.callTool()`:

```typescript
if (name === 'my_new_tool') {
  return await this.handleMyNewTool(args)
}
```

3. Implement handler method:

```typescript
private async handleMyNewTool(params: MyNewToolParams) {
  // Implementation
}
```

### 2. Adding a New Error Type

1. Add class to `src/utils/errors.ts`:

```typescript
export class MyNewError extends BaseError {
  readonly code = 'MY_NEW_ERROR'

  get suggestion(): string {
    // Intelligent suggestion based on message
    return 'Default suggestion'
  }
}
```

2. Add to `ErrorHandler.convertErrorToStructured()` if needed.

### 3. Adding Configuration Options

1. Add to `Config` interface in `src/utils/config.ts`:

```typescript
export interface Config {
  // existing...
  myNewOption: boolean
}
```

2. Load from environment in `getConfig()`:

```typescript
myNewOption: process.env['MY_NEW_OPTION'] === 'true'
```

3. Add validation in `validateConfig()` if needed.

## Testing Guidelines

### Test File Location

Tests are co-located with source files:

```
src/
├── api/
│   ├── geminiClient.ts
│   └── __tests__/
│       └── geminiClient.test.ts
```

### Test Structure

```typescript
import { describe, it, expect, vi } from 'vitest'

describe('ComponentName', () => {
  describe('methodName', () => {
    it('should do something when condition', () => {
      // Arrange
      const input = 'test'

      // Act
      const result = doSomething(input)

      // Assert
      expect(result).toBe('expected')
    })
  })
})
```

### Mocking

Use mocks from `src/tests/mocks/`:

```typescript
import { createMockGeminiClient } from '../tests/mocks/geminiImageClientMock'

const mockClient = createMockGeminiClient()
```

## Debugging

### Enable Debug Logs

```bash
NODE_ENV=development npm run dev
```

Debug logs are only output in non-production mode.

### Log Format

All logs are JSON structured:

```json
{
  "timestamp": "2026-01-05T00:00:00.000Z",
  "level": "info",
  "context": "mcp-server",
  "message": "Server started",
  "traceId": "abc12345",
  "sessionId": "def67890"
}
```

### Important: MCP Logging

All logs go to **stderr** (not stdout). stdout is reserved for JSON-RPC messages.

## CI/CD Pipeline

GitHub Actions runs on push/PR to `main` and `develop`:

1. **Lint Check**: `npm run lint`
2. **Format Check**: `npm run format:check`
3. **Type Check**: `npm run build`
4. **Tests**: `npm test`
5. **Dependency Check**: `npx report-missing-dependencies`

## Publishing

```bash
# Build first
npm run build

# Publish to npm
npm publish
```

The `prepublishOnly` script automatically builds before publishing.

## Troubleshooting

### "GEMINI_API_KEY is required"

Set the environment variable:
```bash
export GEMINI_API_KEY="your-key-here"
```

### "Image generation blocked for safety reasons"

The prompt triggered Gemini's safety filters. Rephrase to avoid sensitive content.

### "Path traversal attempt detected"

File paths must not contain `..`. Use absolute paths within allowed directories.

### Tests failing with timeout

Increase timeout in `vitest.config.mjs`:
```javascript
test: {
  testTimeout: 30000
}
```
