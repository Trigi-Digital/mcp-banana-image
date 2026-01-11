# ADR-003: Tool Description Standard

## Status

Accepted

## Date

2026-01-09

## Context

AI agents (like Claude, GPT, etc.) use tool descriptions to decide which tool
to invoke for a given user request. Poor descriptions lead to:

1. Wrong tool selection (e.g., using edit_image when generate_image is needed)
2. Confusion about tool capabilities
3. Suboptimal routing decisions

Cross-functional analysis identified tool descriptions as critical for achieving
**85% routing accuracy** for AI agents.

## Decision

We will enforce a **mandatory description template** for all MCP tools.

### Template Structure

Every tool description MUST include:

1. **First sentence**: "Use this when [specific scenario]"
2. **NOT for section**: "[anti-patterns or inappropriate use cases]"
3. **Example**: "[sample prompt or usage]"

### Example Implementation

```typescript
const generateImageTool = {
  name: 'generate_image',
  description: `
Use this when you need to create a new image from a text description with
automatic prompt enhancement for better results.

NOT for: Editing existing images (use edit_image), format conversion without
generation (use convert_image), or when you need full control over all
parameters (use generate_image_pro).

Example: "Generate a serene mountain landscape at sunset with warm colors"
`.trim(),
  inputSchema: schema
}
```

### Validation Rules

| Requirement | Check |
|-------------|-------|
| Starts with "Use this when" | Required |
| Contains "NOT for:" section | Required |
| Contains "Example:" section | Required |
| Maximum length | 500 characters recommended |
| No technical jargon | Preferred |

## Consequences

### Positive

- **Better AI routing** - Agents can accurately select tools
- **Clear boundaries** - Each tool's purpose is explicit
- **Reduced errors** - Users get expected results more often
- **Documentation** - Descriptions serve as inline documentation

### Negative

- **Description overhead** - Developers must write detailed descriptions
- **Maintenance burden** - Descriptions must stay accurate

### Neutral

- Descriptions are part of the MCP protocol specification
- Template can evolve based on AI agent feedback
