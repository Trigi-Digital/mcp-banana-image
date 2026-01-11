# ADR-005: Enhanced Response Format Standard

## Status

Accepted

## Date

2026-01-09

## Context

MCP tool responses can contain multiple content types. We needed to standardize
how our tools return results to ensure:

1. AI agents can understand and use responses
2. Users get useful information
3. Generated files are accessible
4. Responses are consistent across tools

## Decision

We will use a **multi-content response format** with text, image, and resource
components.

### Success Response Format

```typescript
{
  content: [
    {
      type: "text",
      text: "Image generated successfully: mountain-sunset-2026-01-09.png"
    },
    {
      type: "image",
      data: "<base64-encoded-image>",
      mimeType: "image/png"
    },
    {
      type: "resource",
      resource: {
        uri: "file:///path/to/output/mountain-sunset-2026-01-09.png",
        mimeType: "image/png",
        name: "mountain-sunset-2026-01-09.png"
      }
    }
  ],
  isError: false
}
```

### Content Components

| Component | Purpose | When Included |
|-----------|---------|---------------|
| text | Human-readable summary | Always |
| image | Inline preview (base64) | When image generated |
| resource | File reference URI | When file saved |

### Text Message Guidelines

- Start with action result: "Image generated successfully"
- Include filename
- Mention key parameters used
- Keep under 200 characters

### Resource URI Format

```
file:///absolute/path/to/file.ext
```

- Always use absolute paths
- Use forward slashes (even on Windows)
- Include file extension

## Consequences

### Positive

- **Rich responses** - Multiple content types in one response
- **Inline preview** - AI agents can display images directly
- **File access** - Resource URIs allow local file access
- **Consistent** - Same format across all tools

### Negative

- **Response size** - Base64 images increase payload size
- **Memory usage** - Large images use more memory

### Neutral

- MCP SDK handles serialization
- AI agents must handle multi-content responses
