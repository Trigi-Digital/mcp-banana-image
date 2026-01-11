# ADR-002: Four-Layer Architecture

## Status

Accepted

## Date

2026-01-09

## Context

The project needed a clear organizational structure to:

1. Enable multiple AI agents to work without conflicts
2. Provide clear boundaries for dependencies
3. Support future extensibility (new tools, new providers)
4. Maintain code quality with enforceable rules

We evaluated several architectural patterns:

- **Flat structure** - Simple but doesn't scale
- **Feature-based** - Good isolation but code duplication
- **Layer-based** - Clear dependencies but rigid
- **Hybrid** - Combines benefits of feature and layer approaches

## Decision

We will use a **4-layer hybrid architecture** combining layer-based organization
with feature-based tool isolation.

### Layer Structure

```
src/
├── shared/     # Layer 0: No internal dependencies
├── core/       # Layer 1: Depends on shared/ only
├── server/     # Layer 2: Depends on core/, shared/
└── tools/      # Layer 3: Depends on all layers
```

### Layer Dependency Rules

```
┌─────────────────────────────────────────────────────────────┐
│  LAYER 3: tools/                                            │
│  ├── Can import from: core/, shared/, server/               │
│  └── Cannot import from: other tools (isolated)             │
├─────────────────────────────────────────────────────────────┤
│  LAYER 2: server/                                           │
│  ├── Can import from: core/, shared/                        │
│  └── Cannot import from: tools/ (uses registry pattern)     │
├─────────────────────────────────────────────────────────────┤
│  LAYER 1: core/                                             │
│  ├── Can import from: shared/, core/contracts/              │
│  └── Cannot import from: server/, tools/                    │
├─────────────────────────────────────────────────────────────┤
│  LAYER 0: shared/                                           │
│  ├── Can import from: (nothing internal)                    │
│  └── Cannot import from: core/, server/, tools/             │
└─────────────────────────────────────────────────────────────┘
```

### Layer Responsibilities

| Layer | Purpose | Examples |
|-------|---------|----------|
| shared/ | Cross-cutting concerns | Result types, config, logger, security |
| core/ | Business logic | Providers, file-manager, validation, prompt-enhancer |
| server/ | MCP protocol | Server implementation, tool registry |
| tools/ | Tool handlers | generate-image, edit-image, convert-image |

## Consequences

### Positive

- **Clear boundaries** - Each layer has defined responsibilities
- **Testable** - Layers can be tested in isolation
- **Extensible** - New tools don't affect core logic
- **Maintainable** - Changes are localized to specific layers
- **AI-agent friendly** - Multiple agents can work without conflicts

### Negative

- **Initial setup cost** - More directories and files to create
- **Import discipline** - Developers must follow layer rules
- **Potential overhead** - Simple changes may touch multiple layers

### Neutral

- Contract-based integration between layers
- Path aliases required for clean imports
