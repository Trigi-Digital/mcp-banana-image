# Contributing to MCP Image

Thank you for your interest in contributing to MCP Image! This document provides
guidelines and instructions for contributing to this project.

## Table of Contents

- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Adding a New Tool](#adding-a-new-tool)
- [Testing Requirements](#testing-requirements)
- [Pull Request Process](#pull-request-process)
- [Code of Conduct](#code-of-conduct)

---

## Getting Started

### Prerequisites

- **Node.js** >= 20 (required)
- **Git** for version control
- **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/apikey) (for testing)

### Setup (< 15 minutes)

1. **Fork and clone the repository**

   ```bash
   git clone https://github.com/YOUR_USERNAME/mcp-image.git
   cd mcp-image
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Create environment file**

   ```bash
   cp .env.example .env
   # Edit .env and add your GEMINI_API_KEY
   ```

4. **Run tests to verify setup**

   ```bash
   npm test
   ```

5. **Start development server**

   ```bash
   npm run dev
   ```

### Project Structure Overview

```
mcp-image/
├── src/
│   ├── shared/     # Layer 0: Cross-cutting utilities
│   ├── core/       # Layer 1: Business logic
│   ├── server/     # Layer 2: MCP server
│   └── tools/      # Layer 3: Tool handlers
├── docs/           # Documentation
└── tests/          # Test infrastructure
```

For complete project context and coding rules, see [CLAUDE.md](./CLAUDE.md).

---

## Development Workflow

### Common Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start with hot reload |
| `npm run build` | Production build |
| `npm test` | Run unit tests |
| `npm run test:coverage` | Run with coverage |
| `npm run check:all` | Full validation (lint + test + build) |
| `npm run check:fix` | Auto-fix linting issues |

### Development Cycle

1. Create a feature branch from `main`
2. Write tests first (TDD approach recommended)
3. Implement your changes
4. Run `npm run check:all` before committing
5. Submit a pull request

### Hot Reload Development

```bash
npm run dev
```

This watches for file changes and automatically rebuilds.

---

## Coding Standards

This project uses strict TypeScript and Biome for linting/formatting.
**Do NOT use ESLint or Prettier.**

### Key Rules

| Rule | Requirement |
|------|-------------|
| **TypeScript** | Strict mode with all checks enabled |
| **Formatter** | Biome (run `npm run check:fix`) |
| **Semicolons** | None (asNeeded) |
| **Quotes** | Single quotes |
| **Indentation** | 2 spaces |
| **Line width** | 100 characters max |
| **File size** | 500 lines max |
| **Function size** | 50 lines max |

### Import Rules

```typescript
// CORRECT: Use path aliases
import { createFileManager } from 'src/core/file-manager'
import { logger } from 'src/shared/logger'

// WRONG: Don't use relative imports
import { thing } from '../../../utils'  // NO!
```

### Error Handling Pattern

Use `Result<T, E>` type instead of throwing exceptions:

```typescript
// CORRECT: Result type pattern
function validateInput(data: unknown): Result<ValidInput, ValidationError> {
  if (!isValid(data)) {
    return Err(new ValidationError('Invalid input'))
  }
  return Ok(validatedData)
}

// WRONG: Don't throw for expected errors
function validateInput(data: unknown): ValidInput {
  if (!isValid(data)) {
    throw new Error('Invalid input')  // NO!
  }
  return validatedData
}
```

### Factory Functions

Use `createXxx()` pattern for component instantiation:

```typescript
// CORRECT
export function createGeminiClient(config: GeminiConfig): GeminiClient {
  return new GeminiClientImpl(config)
}

// WRONG: Don't export classes with public constructors
export class GeminiClient { ... }  // NO!
```

For complete coding standards, see [CLAUDE.md](./CLAUDE.md).

---

## Adding a New Tool

### Tool File Structure

Every tool MUST follow this structure:

```
src/tools/{tool-name}/
├── index.ts           # Tool definition + handler
├── schema.ts          # Zod validation schema
├── types.ts           # Tool-specific types (optional)
└── __tests__/
    ├── handler.test.ts
    └── schema.test.ts
```

### ADR-003: Tool Description Template

All tool descriptions MUST follow this template for AI agent routing:

```typescript
const toolDefinition = {
  name: 'tool_name',
  description: `
Use this when [specific scenario where tool is appropriate].

NOT for: [anti-patterns or inappropriate use cases].

Example: "[sample prompt or usage]"
`.trim(),
  inputSchema: schema
}
```

### Implementation Steps

1. **Create the tool directory**

   ```bash
   mkdir -p src/tools/my-new-tool/__tests__
   ```

2. **Create schema.ts with Zod validation**

   ```typescript
   import { z } from 'zod'

   export const myNewToolSchema = z.object({
     input: z.string().min(1).max(1000),
     // ... other parameters
   })

   export type MyNewToolParams = z.infer<typeof myNewToolSchema>
   ```

3. **Create index.ts with handler**

   ```typescript
   import { myNewToolSchema } from './schema.js'
   import type { ToolHandler } from 'src/shared/types.js'

   export const myNewToolHandler: ToolHandler = async (params) => {
     const validated = myNewToolSchema.safeParse(params)
     if (!validated.success) {
       return Err(new ValidationError('...'))
     }
     // Implementation
   }
   ```

4. **Create tests**

   ```typescript
   // __tests__/handler.test.ts
   describe('myNewToolHandler', () => {
     it('should handle valid input', async () => {
       // ...
     })
   })
   ```

5. **Register the tool** in `src/server/tool-registry.ts`

---

## Testing Requirements

### Coverage Threshold

- **Minimum coverage: > 80%** required for all PRs
- Run `npm run test:coverage` to check

### Test Location

Tests are co-located with source files:

```
src/business/inputValidator.ts
src/business/__tests__/inputValidator.test.ts
```

### Test Structure

```typescript
describe('ModuleName', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('functionName', () => {
    it('should handle valid input', () => {
      // Arrange
      // Act
      // Assert
    })

    it('should handle error case', () => {
      // ...
    })
  })
})
```

### Vitest Globals

These are globally available (no imports needed):
- `describe`, `it`, `test`
- `expect`
- `vi` (mocking)
- `beforeEach`, `afterEach`, `beforeAll`, `afterAll`

### Test Timeouts

- Test timeout: 10 seconds
- Hook timeout: 10 seconds
- Teardown timeout: 5 seconds

---

## Pull Request Process

### Commit Message Format

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

**Types:**
- `feat:` - New feature (minor version bump)
- `fix:` - Bug fix (patch version bump)
- `docs:` - Documentation only
- `chore:` - Maintenance tasks
- `ci:` - CI/CD changes
- `refactor:` - Code refactoring
- `test:` - Test additions/changes
- `BREAKING CHANGE:` - Breaking change (major version bump)

**Examples:**
```
feat(convert-image): add AVIF format support
fix(generate-image): handle timeout correctly
docs: update API reference for edit_image
```

### PR Checklist

Before submitting a PR, ensure:

- [ ] All tests pass (`npm test`)
- [ ] Coverage threshold met (> 80%)
- [ ] Biome checks pass (`npm run check:fix`)
- [ ] Build succeeds (`npm run build`)
- [ ] Documentation updated if needed
- [ ] Commit messages follow conventional format

### Review Expectations

- PRs require at least one approval
- CI must pass before merging
- Keep PRs focused and reasonably sized
- Respond to review feedback promptly

---

## Code of Conduct

### Our Standards

- Be respectful and inclusive
- Provide constructive feedback
- Focus on the code, not the person
- Accept feedback gracefully
- Help newcomers learn

### Reporting Issues

If you experience or witness unacceptable behavior, please report it to the
maintainers through GitHub issues or direct communication.

---

## Additional Resources

- [CLAUDE.md](./CLAUDE.md) - Complete coding standards and patterns
- [docs/development-guide.md](./docs/development-guide.md) - Detailed setup guide
- [docs/architecture.md](./docs/architecture.md) - System architecture
- [docs/adr/](./docs/adr/) - Architecture Decision Records

---

Thank you for contributing to MCP Image!
