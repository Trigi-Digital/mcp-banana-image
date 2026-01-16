# ADR-004: Hybrid Tool Registration Pattern

## Status

Accepted

## Date

2026-01-09

## Context

The project needs a way to register tools with the MCP server. We considered:

1. **Static Registration** - All tools hardcoded at compile time
2. **Dynamic Registration** - Tools loaded at runtime from configuration
3. **Hybrid Approach** - Static definitions with dynamic loading

### Requirements

- Type safety for tool definitions
- Easy addition of new tools
- Support for future plugin architecture
- Clear tool discovery for the server

## Decision

We will use a **hybrid approach**: static definitions for type safety with
dynamic loading for flexibility.

### Implementation

```typescript
// Static tool definitions for type safety
const TOOL_DEFINITIONS = {
  generate_image: {
    name: 'generate_image',
    description: '...',
    inputSchema: generateImageSchema,
    handler: generateImageHandler
  },
  generate_image_pro: {
    name: 'generate_image_pro',
    description: '...',
    inputSchema: generateImageProSchema,
    handler: generateImageProHandler
  },
  edit_image: {
    name: 'edit_image',
    description: '...',
    inputSchema: editImageSchema,
    handler: editImageHandler
  },
  convert_image: {
    name: 'convert_image',
    description: '...',
    inputSchema: convertImageSchema,
    handler: convertImageHandler
  }
} as const

// Dynamic loading for extensibility
function registerTools(server: MCPServer, definitions: ToolDefinition[]) {
  for (const def of definitions) {
    server.registerTool(def.name, def.handler)
  }
}
```

### Tool Registration Flow

```
1. Server starts
2. TOOL_DEFINITIONS constant provides all tools
3. registerTools() iterates and registers each
4. MCP server responds to tool list queries
5. Tool handlers are invoked on tool calls
```

## Consequences

### Positive

- **Type-safe** - Tool definitions are validated at compile time
- **Discoverable** - All tools visible in one place
- **Extensible** - New tools added by extending TOOL_DEFINITIONS
- **Testable** - Individual handlers can be tested in isolation
- **Plugin-ready** - Architecture supports future plugin system

### Negative

- **Registration overhead** - Each tool needs explicit registration
- **Restart required** - Adding tools requires restart (no hot-add)

### Neutral

- Tool order in registration doesn't affect functionality
- Handler functions are decoupled from definitions
