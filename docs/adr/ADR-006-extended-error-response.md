# ADR-006: Extended Error Response Standard

## Status

Accepted

## Date

2026-01-09

## Context

When tools fail, users and AI agents need:

1. Clear understanding of what went wrong
2. Actionable suggestions to fix the issue
3. Information for debugging
4. Knowledge of whether retry is worthwhile

Standard error messages like "Invalid input" don't provide enough context.

## Decision

We will use an **extended error response format** with structured information.

### Error Response Format

```typescript
{
  content: [{
    type: "text",
    text: JSON.stringify({
      error: "ValidationError",
      message: "Aspect ratio '16:10' is not supported",
      code: "INVALID_ASPECT_RATIO",
      suggestion: "Use one of: 1:1, 16:9, 9:16, 4:3, 3:4",
      retryable: false,
      correlationId: "abc-123-def-456"
    })
  }],
  isError: true
}
```

### Error Fields

| Field | Type | Purpose |
|-------|------|---------|
| error | string | Error class name |
| message | string | Human-readable description |
| code | string | Machine-readable error code |
| suggestion | string | Actionable fix recommendation |
| retryable | boolean | Whether retry might succeed |
| correlationId | string | Request tracking ID |

### Error Message Template

All error messages MUST follow this format:

```
{Action} failed: {reason}. {suggestion}
```

Examples:
- "Image generation failed: prompt exceeds 4000 characters. Shorten the prompt or use generate_image_pro."
- "File save failed: directory does not exist. Create the output directory first."

### Common Error Codes

| Code | Retryable | Description |
|------|-----------|-------------|
| `INVALID_PROMPT` | No | Prompt validation failed |
| `INVALID_ASPECT_RATIO` | No | Unsupported aspect ratio |
| `FILE_NOT_FOUND` | No | Input file doesn't exist |
| `API_TIMEOUT` | Yes | Gemini API timed out |
| `API_RATE_LIMIT` | Yes | Rate limit exceeded |
| `API_ERROR` | Yes | Transient API error |
| `DISK_FULL` | No | Insufficient disk space |

## Consequences

### Positive

- **Actionable errors** - Users know how to fix issues
- **AI-friendly** - Agents can suggest fixes automatically
- **Debuggable** - Correlation IDs enable log tracing
- **Smart retry** - Retryable flag enables automatic retry logic

### Negative

- **Structured overhead** - More fields to populate
- **Consistency requirement** - All errors must follow format

### Neutral

- Error codes should be documented in API reference
- Correlation IDs require logging infrastructure
