# Error reference

> Complete guide to error codes, causes, and resolutions

## Error response format

All errors follow a consistent JSON structure:

```json
{
  "content": [{
    "type": "text",
    "text": "{\"error\":\"ErrorType\",\"message\":\"Human readable message\",\"code\":\"ERROR_CODE\",\"suggestion\":\"Actionable next step\",\"retryable\":boolean,\"correlationId\":\"uuid\"}"
  }],
  "isError": true
}
```

### Error properties

| Property | Type | Description |
|----------|------|-------------|
| `error` | string | Error class name |
| `message` | string | Human-readable error description |
| `code` | string | Machine-readable error code |
| `suggestion` | string | Actionable resolution steps |
| `retryable` | boolean | Whether the request can be retried |
| `correlationId` | string | Unique ID for tracking |

## Error codes reference

### Input validation errors

| Code | Error | Retryable | Common cause | Resolution |
|------|-------|-----------|--------------|------------|
| `INPUT_VALIDATION_ERROR` | InputValidationError | No | Invalid parameter value | Check parameter constraints |

#### Prompt validation

| Issue | Message | Resolution |
|-------|---------|------------|
| Empty prompt | "prompt cannot be empty" | Provide descriptive text |
| Too long | "prompt exceeds 4000 character limit" | Shorten to 4000 chars |
| Missing | "prompt is required" | Include prompt parameter |

#### Parameter validation

| Issue | Message | Resolution |
|-------|---------|------------|
| Invalid quality | "must be an integer 1-100" | Use whole number 1-100 |
| Invalid aspect ratio | "not in allowed values" | Use supported ratio |
| Lossless + quality | "cannot specify quality with lossless" | Remove quality or change preset |
| JPEG + lossless | "JPEG does not support lossless" | Use PNG/WebP or different preset |

### Security errors

| Code | Error | Retryable | Common cause | Resolution |
|------|-------|-----------|--------------|------------|
| `SECURITY_ERROR` | SecurityError | No | Path traversal or URL in path | Use valid local paths |

#### Security scenarios

| Issue | Message | Resolution |
|-------|---------|------------|
| Path traversal | "Path traversal attempt" | Remove `..` from path |
| URL in path | "URLs not allowed" | Use local file path |
| Invalid extension | "Unsupported file type" | Use .png, .jpg, .jpeg, .webp |
| File too large | "exceeds size limit" | File must be under 10MB |
| Null byte | "Invalid path characters" | Use valid file path |

### File operation errors

| Code | Error | Retryable | Common cause | Resolution |
|------|-------|-----------|--------------|------------|
| `FILE_OPERATION_ERROR` | FileOperationError | No | Cannot save output | Check permissions |

#### File scenarios

| Issue | Message | Resolution |
|-------|---------|------------|
| Permission denied | "EACCES" | Check directory write permissions |
| Disk full | "ENOSPC" | Free disk space |
| Path not found | "ENOENT" | Ensure output directory exists |
| Too many files | "EMFILE" | Close unused files |
| Read-only | "EROFS" | Use writable directory |

### Gemini API errors

| Code | Error | Retryable | Common cause | Resolution |
|------|-------|-----------|--------------|------------|
| `GEMINI_API_ERROR` | GeminiAPIError | Yes* | API failure | Retry or check config |

*Retryable depends on specific error type.

#### API scenarios

| Issue | Message | Retryable | Resolution |
|-------|---------|-----------|------------|
| Authentication | "Unauthorized" | No | Check GEMINI_API_KEY |
| Rate limited | "429" or "quota" | Yes | Wait 60s, then retry |
| Model access | "permission denied" | No | Verify API key permissions |
| Timeout | "503" or "timeout" | Yes | Retry after delay |
| Bad request | "400" | No | Check request parameters |

### Network errors

| Code | Error | Retryable | Common cause | Resolution |
|------|-------|-----------|--------------|------------|
| `NETWORK_ERROR` | NetworkError | Yes | Connectivity issue | Check network |

#### Network scenarios

| Issue | Message | Retryable | Resolution |
|-------|---------|-----------|------------|
| Timeout | "ETIMEDOUT" | Yes | Check connection, increase timeout |
| DNS failure | "ENOTFOUND" | Yes | Check internet/DNS settings |
| Connection refused | "ECONNREFUSED" | Yes | Service unavailable, retry later |
| Connection reset | "ECONNRESET" | Yes | Network interrupted, retry |
| Proxy error | "tunnel" | Yes | Check proxy settings |

### Configuration errors

| Code | Error | Retryable | Common cause | Resolution |
|------|-------|-----------|--------------|------------|
| `CONFIG_ERROR` | ConfigError | No | Missing or invalid config | Set required env vars |

#### Config scenarios

| Issue | Message | Resolution |
|-------|---------|------------|
| Missing API key | "GEMINI_API_KEY not set" | Set environment variable |
| Invalid directory | "Invalid output directory" | Set valid IMAGE_OUTPUT_DIR |

### HTTP transport errors

| Code | Error | Retryable | Resolution |
|------|-------|-----------|------------|
| `SESSION_NOT_FOUND` | HttpTransportError | No | Send initialize request without session header |
| `SESSION_LIMIT_EXCEEDED` | HttpTransportError | No | Wait for sessions to expire |
| `AUTHENTICATION_FAILED` | HttpTransportError | No | Provide valid X-API-Key header |
| `PORT_IN_USE` | HttpTransportError | No | Change port or stop conflicting process |
| `HTTP_TRANSPORT_ERROR` | HttpTransportError | No | Check HTTP transport configuration |

## Retryable vs non-retryable errors

### Retryable errors

These can be automatically retried with exponential backoff:

- `GEMINI_API_ERROR` (rate limits, timeouts)
- `NETWORK_ERROR` (all types)

**Recommended retry strategy:**
```
Attempt 1: Immediate
Attempt 2: Wait 1s
Attempt 3: Wait 2s
Attempt 4: Wait 4s
Max attempts: 4
```

### Non-retryable errors

These require user intervention:

- `INPUT_VALIDATION_ERROR` - Fix input parameters
- `SECURITY_ERROR` - Fix path/security issue
- `FILE_OPERATION_ERROR` - Fix permissions/disk
- `CONFIG_ERROR` - Fix configuration

## Troubleshooting guide

### "prompt exceeds 4000 character limit"

1. Check prompt length
2. If using `generate_image`, shorten the prompt
3. Consider splitting into multiple requests

### "GEMINI_API_KEY not set"

1. Get API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Set environment variable:
   ```bash
   export GEMINI_API_KEY="your-api-key"
   ```
3. Or add to MCP client configuration

### "Path traversal attempt detected"

1. Check file paths for `..` sequences
2. Use absolute paths or paths relative to output directory
3. Do not include URLs in file path parameters

### "Rate limited - 429"

1. Wait 60 seconds before retrying
2. Consider reducing request frequency
3. Check API quota limits

### "Cannot save output file"

1. Check output directory exists
2. Verify write permissions
3. Check available disk space
4. Try a different output directory

## Error class hierarchy

```
BaseError (abstract)
├── ConfigError
├── SecurityError
├── InputValidationError
├── FileOperationError
├── GeminiAPIError
├── NetworkError
└── HttpTransportError
```

All errors extend `BaseError` and implement:
- `code`: Machine-readable error code
- `message`: Human-readable description
- `suggestion`: Actionable resolution
- `retryable`: Whether retry is appropriate
- `timestamp`: ISO timestamp
- `context`: Additional debug info (optional)

## Source reference

Error types are defined in [`src/shared/result-types.ts`](../../src/shared/result-types.ts).

---

*Last verified: 2026-01-10*
