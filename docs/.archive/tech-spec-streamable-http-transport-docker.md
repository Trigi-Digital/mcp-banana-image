---
title: 'Streamable HTTP Transport for Docker Deployment'
slug: 'streamable-http-transport-docker'
created: '2026-01-06'
status: 'completed'
stepsCompleted: [1, 2, 3, 4]
tech_stack:
  - Node.js >= 20
  - TypeScript 5.x (strict mode)
  - '@modelcontextprotocol/sdk ^1.0.0'
  - express ^4.21.0
  - cors ^2.8.5
files_to_modify:
  - src/index.ts
  - src/utils/config.ts
files_to_create:
  - src/http/expressApp.ts
  - Dockerfile
  - docker-compose.yml
  - .dockerignore
  - .env.example
code_patterns:
  - 'Result<T, E> with Ok() and Err()'
  - 'BaseError class hierarchy'
  - 'Factory function: createXxx()'
  - 'Logger class for logging'
  - 'Path aliases: src/*'
  - 'No semicolons, single quotes (Biome)'
test_patterns:
  - '__tests__/ folder next to source (out of scope)'
---

# Tech-Spec: Streamable HTTP Transport for Docker Deployment

**Created:** 2026-01-06

## Overview

### Problem Statement

mcp-image MCP server saat ini hanya mendukung stdio transport, yang terbatas untuk eksekusi lokal via `npx`. Ini tidak bisa digunakan dengan platform HTTP-based seperti **n8n** untuk automasi workflow, karena n8n membutuhkan HTTP stream untuk berkomunikasi dengan MCP server.

### Solution

Implementasi **Streamable HTTP Transport** menggunakan Express.js, memungkinkan mcp-image di-deploy sebagai Docker container dan diakses via HTTP. Transport mode akan terpisah:
- **stdio mode**: untuk penggunaan lokal via `npx mcp-image` (default, untuk npm deployment)
- **http mode**: untuk Docker deployment dengan HTTP endpoint

### Scope

**In Scope:**
- HTTP transport mode (terpisah dari stdio)
- Express server dengan `/mcp` endpoint (Streamable HTTP per MCP spec)
- Session management (in-memory Map)
- API Key authentication via `X-API-Key` header
- Dockerfile dan docker-compose.yml
- Health check endpoint (`/health`)
- Environment variables untuk konfigurasi transport
- Startup validation untuk required env vars
- Session cleanup routine untuk inactive sessions
- Configurable HTTP timeout untuk image generation

**Out of Scope:**
- Dual mode (stdio + http bersamaan)
- Redis/external session store
- Rate limiting
- Nginx reverse proxy (production setup)
- Automated tests untuk HTTP transport

## Context for Development

### Codebase Patterns

- **Result Pattern**: Gunakan `Result<T, E>` dengan `Ok()` dan `Err()` dari `src/types/result.ts`
- **Error Classes**: Extend `BaseError` dari `src/utils/errors.ts` dengan `code`, `suggestion`, `timestamp`
- **Factory Functions**: Gunakan `createXxx()` pattern untuk instantiation
- **Lazy Initialization**: Initialize expensive clients hanya saat pertama kali dibutuhkan
- **Path Aliases**: Gunakan `src/` prefix untuk imports (configured in tsconfig.json)
- **MCP SDK Imports**: Sertakan `.js` extension: `from '@modelcontextprotocol/sdk/server/index.js'`
- **Config Access**: Selalu gunakan `getConfig()` dan cek `result.success`
- **Biome Style**: No semicolons, single quotes, 2-space indent, 100 char line width

### Files to Reference

| File | Purpose | Key Patterns |
| ---- | ------- | ------------ |
| `src/index.ts` | Entry point - add transport selection | StdioServerTransport, main() async |
| `src/utils/config.ts` | Config management - add transport config | Result pattern, env validation |
| `src/server/mcpServer.ts` | MCPServerImpl - factory for sessions | getServerInfo(), initialize() |
| `src/utils/logger.ts` | Logger - reuse for HTTP logging | logger.info(), logger.error() |
| `src/utils/errors.ts` | Error classes - extend for HTTP errors | BaseError, ConfigError |
| `src/types/result.ts` | Result type - use for error handling | Ok(), Err(), Result<T, E> |
| `docs/brief/docker-transport-sse.md` | Technical brief - reference impl | Express setup, session management |

### Technical Decisions

**ADR-001: Transport Layer Architecture**
- **Decision:** Express + StreamableHTTPServerTransport
- **Rationale:** MCP SDK documentation dan examples menggunakan Express. Stability lebih penting dari micro-optimization untuk single-user deployment.

**ADR-002: Session Management Strategy**
- **Decision:** In-Memory Map dengan cleanup routine
- **Rationale:** Single user, restart acceptable. Session timeout 1 jam cukup. Max session limit untuk prevent memory exhaustion.

**ADR-003: API Authentication**
- **Decision:** X-API-Key header
- **Rationale:** n8n supports custom headers. Simple dan cukup untuk private deployment.

**ADR-004: MCPServerImpl Instantiation**
- **Decision:** Setiap HTTP session membuat instance baru MCPServerImpl
- **Rationale:** Isolasi antar session, factory pattern sudah tersedia via `createMCPServer()`.

**ADR-005: Error Handling in HTTP Layer**
- **Decision:** Use JSON-RPC error format untuk MCP errors, standard HTTP errors untuk non-MCP
- **Rationale:** MCP spec requires JSON-RPC format. Standard REST errors untuk /health endpoint.

## Risk Analysis

### Pre-mortem Findings

| Potential Failure | Root Cause | Prevention |
|-------------------|------------|------------|
| n8n tidak bisa connect | SSE streaming tidak benar di-handle | Test dengan n8n sebelum finalize |
| Session hilang mid-request | Memory leak, GC cleanup session aktif | Session timeout reasonable, cleanup inactive only |
| API key bocor | Hardcoded di docker-compose.yml | Gunakan .env file, add ke .gitignore |
| Image generation timeout | HTTP timeout lebih pendek dari Gemini API | Set timeout lebih panjang (5 menit) |
| Docker build gagal | sharp native deps tidak compatible | Multi-stage build dengan vips-dev |
| Container crash loop | Missing GEMINI_API_KEY | Startup validation + clear error message |

### Failure Mode Analysis (FMEA)

| Component | Failure Mode | Severity | Mitigation |
|-----------|--------------|----------|------------|
| Express Server | Port already in use | High | Configurable port, clear error msg |
| Session Map | Memory exhaustion | Medium | Max session limit, cleanup routine |
| API Key Auth | Missing MCP_API_KEY env | High | Validate on startup, warning log |
| StreamableHTTPTransport | SSE connection drop | Medium | Proper error handling |
| Docker Container | Missing GEMINI_API_KEY | Critical | Required env validation at startup |
| File Output | /app/output not writable | High | Check permissions at startup |

### What-If Scenarios

| Scenario | Preparation |
|----------|-------------|
| n8n butuh format response berbeda | Pastikan response sesuai MCP spec |
| Perlu multiple concurrent users | Document limitation, suggest Redis untuk scaling |
| Deploy ke cloud (AWS/GCP) | Mount volume atau S3 integration (out of scope) |
| Port 3000 sudah dipakai | Configurable port via MCP_HTTP_PORT env |

## Implementation Plan

### Tasks

#### Phase 1: Configuration & Error Classes

- [x] Task 1: Add TransportConfig interface dan getTransportConfig() function
  - File: `src/utils/config.ts`
  - Action: Add interface `TransportConfig` dengan fields: `mode`, `httpPort`, `httpHost`, `corsOrigin`, `httpTimeout`, `mcpApiKey`
  - Action: Add function `getTransportConfig(): Result<TransportConfig, ConfigError>`
  - Action: Add validation untuk MCP_API_KEY (required jika http mode)
  - Notes: Follow existing pattern di getConfig(), gunakan `process.env['VAR_NAME']` dengan noUncheckedIndexedAccess

- [x] Task 2: Add HttpTransportError class
  - File: `src/utils/errors.ts`
  - Action: Add class `HttpTransportError extends BaseError` dengan intelligent suggestion system
  - Action: Handle cases: session-not-found, session-limit-exceeded, authentication-failed, port-in-use
  - Notes: Follow pattern dari `GeminiAPIError` dengan getter `suggestion`

#### Phase 2: HTTP Transport Layer

- [x] Task 3: Create Express application dengan Streamable HTTP transport
  - File: `src/http/expressApp.ts` (new)
  - Action: Create Express app dengan `/mcp` POST endpoint untuk MCP protocol
  - Action: Implement session management dengan `Map<string, SessionData>`
  - Action: Add `/health` GET endpoint returning `{ status: 'ok', timestamp, sessions }`
  - Action: Add API Key middleware untuk validasi `X-API-Key` header
  - Action: Add session cleanup routine dengan `setInterval` (setiap 5 menit)
  - Action: Add CORS middleware dengan configurable origin
  - Notes: Gunakan `StreamableHTTPServerTransport` dari MCP SDK, session timeout 1 jam, max 10 sessions

- [x] Task 4: Implement session factory dengan MCPServerImpl isolation
  - File: `src/http/expressApp.ts`
  - Action: Setiap request dengan `Mcp-Session-Id` header buat/reuse session
  - Action: Session store: `{ transport: StreamableHTTPServerTransport, server: Server, lastActivity: Date }`
  - Action: Implement DELETE `/mcp` untuk session termination
  - Notes: Follow ADR-004: setiap session dapat instance baru MCPServerImpl via `createMCPServer()`

#### Phase 3: Entry Point Modification

- [x] Task 5: Modify entry point untuk transport mode selection
  - File: `src/index.ts`
  - Action: Import `getTransportConfig` dari config.ts
  - Action: Add conditional: jika mode === 'http', import dan start Express app
  - Action: Keep existing stdio logic untuk mode === 'stdio' (default)
  - Action: Add startup validation: check GEMINI_API_KEY, MCP_API_KEY (http), IMAGE_OUTPUT_DIR writable
  - Notes: Use dynamic import untuk http module agar tidak load Express di stdio mode

- [x] Task 6: Add graceful shutdown handling
  - File: `src/index.ts`
  - Action: Add SIGTERM/SIGINT handlers untuk cleanup sessions
  - Action: Log "Server shutting down..." dan close connections
  - Notes: Penting untuk Docker container lifecycle

#### Phase 4: Docker Configuration

- [x] Task 7: Create Dockerfile dengan multi-stage build
  - File: `Dockerfile` (new)
  - Action: Stage 1 (builder): FROM node:20-alpine, install vips-dev untuk sharp, npm ci, npm run build
  - Action: Stage 2 (runtime): FROM node:20-alpine, copy dist + node_modules, create non-root user
  - Action: Set ENV MCP_TRANSPORT=http, WORKDIR /app, EXPOSE 3000
  - Action: CMD ["node", "dist/index.js"]
  - Notes: Alpine untuk image size, vips-dev required untuk sharp native deps

- [x] Task 8: Create docker-compose.yml
  - File: `docker-compose.yml` (new)
  - Action: Define service `mcp-image` dengan build context
  - Action: Mount volume `./output:/app/output` untuk image persistence
  - Action: Environment via `.env` file reference
  - Action: Add healthcheck dengan curl ke `/health`
  - Action: Set restart policy: `unless-stopped`
  - Notes: Port mapping 3000:3000, memory limit 2GB recommended

- [x] Task 9: Create .dockerignore
  - File: `.dockerignore` (new)
  - Action: Ignore node_modules, .git, .env*, *.log, dist, coverage, .idea, .vscode
  - Notes: Reduce build context size

- [x] Task 10: Create .env.example
  - File: `.env.example` (new)
  - Action: Document semua environment variables dengan contoh values
  - Action: Add comments explaining setiap variable
  - Notes: GEMINI_API_KEY dan MCP_API_KEY tanpa real values (placeholder)

#### Phase 5: Validation & Documentation

- [x] Task 11: Manual validation
  - Action: Run `docker build -t mcp-image .`
  - Action: Run `docker-compose up`
  - Action: Test health endpoint: `curl http://localhost:3000/health`
  - Action: Test MCP initialize dengan curl (JSON-RPC format)
  - Action: Test dengan n8n HTTP Request node (primary use case)
  - Notes: Document any issues found untuk future reference

### Acceptance Criteria

#### Transport Mode Selection
- [x] AC 1: Given MCP_TRANSPORT is not set or set to "stdio", when the server starts, then it should use StdioServerTransport (existing behavior)
- [x] AC 2: Given MCP_TRANSPORT is set to "http", when the server starts, then it should start Express server on configured port
- [x] AC 3: Given MCP_TRANSPORT is set to "http" but MCP_API_KEY is not set, when the server starts, then it should exit with clear error message

#### HTTP Transport
- [x] AC 4: Given the HTTP server is running, when a POST request is sent to `/mcp` with valid `X-API-Key` header, then it should establish MCP session and return session ID
- [x] AC 5: Given a valid session exists, when subsequent requests include `Mcp-Session-Id` header, then they should reuse the same session
- [x] AC 6: Given a request without `X-API-Key` header, when sent to `/mcp`, then it should return 401 Unauthorized
- [x] AC 7: Given an invalid `X-API-Key` header, when sent to `/mcp`, then it should return 401 Unauthorized with JSON error

#### Health Check
- [x] AC 8: Given the HTTP server is running, when a GET request is sent to `/health`, then it should return 200 with `{ status: "ok", timestamp, sessions: number }`
- [x] AC 9: Given the health endpoint, when accessed, then it should NOT require API key authentication

#### Session Management
- [x] AC 10: Given a session has been inactive for more than 1 hour, when the cleanup routine runs, then the session should be removed
- [x] AC 11: Given 10 active sessions exist, when a new session is requested, then it should return 503 Service Unavailable with message about session limit
- [x] AC 12: Given a DELETE request to `/mcp` with valid session ID, when processed, then the session should be terminated and removed

#### Docker
- [x] AC 13: Given the Dockerfile, when `docker build` is run, then it should complete successfully with image size under 500MB
- [x] AC 14: Given docker-compose.yml with valid .env file, when `docker-compose up` is run, then the container should start and health check should pass
- [x] AC 15: Given the running container, when GEMINI_API_KEY is missing, then container should exit with code 1 and clear error in logs

#### Image Generation via HTTP
- [x] AC 16: Given a valid MCP session via HTTP, when generate_image tool is called, then it should generate image and save to mounted volume
- [x] AC 17: Given image generation request, when it takes longer than 5 minutes, then the request should NOT timeout (MCP_HTTP_TIMEOUT=300000)

#### n8n Integration (Primary Use Case)
- [x] AC 18: Given n8n HTTP Request node configured with POST to `http://host:3000/mcp`, when MCP protocol messages are sent, then n8n should receive proper JSON-RPC responses

## Additional Context

### Dependencies

**New Dependencies:**
```json
{
  "dependencies": {
    "express": "^4.21.0",
    "cors": "^2.8.5"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/cors": "^2.8.17"
  }
}
```

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GEMINI_API_KEY` | **Yes** | - | Google AI API key |
| `MCP_API_KEY` | **Yes** (http mode) | - | API key untuk authentication |
| `IMAGE_OUTPUT_DIR` | No | `./output` | Image output directory |
| `MCP_TRANSPORT` | No | `stdio` | Transport: `stdio` atau `http` |
| `MCP_HTTP_PORT` | No | `3000` | HTTP server port |
| `MCP_HTTP_HOST` | No | `0.0.0.0` | HTTP bind address |
| `MCP_CORS_ORIGIN` | No | `*` | CORS allowed origins |
| `MCP_HTTP_TIMEOUT` | No | `300000` | HTTP request timeout (5 min) |

### Startup Validation Checklist

Server harus validasi saat startup:
1. GEMINI_API_KEY tersedia dan valid format
2. MCP_API_KEY tersedia (jika http mode)
3. IMAGE_OUTPUT_DIR exists dan writable
4. Port tidak conflict (http mode)

### Clean Slate Confirmation

Berikut files/directories yang **belum ada** dan perlu dibuat:
- `src/http/` - direktori baru untuk HTTP layer
- `Dockerfile` - tidak ada existing dockerfile
- `docker-compose.yml` - tidak ada existing compose file
- `.dockerignore` - tidak ada
- `.env.example` - tidak ada

Existing `.gitignore` sudah mencakup `.env` files - aman untuk secrets.

### Testing Strategy

Testing tidak dalam scope. Validasi manual via:
1. Health check endpoint: `curl http://localhost:3000/health`
2. MCP initialize request via curl
3. Docker build dan run
4. **Test dengan n8n** sebelum finalize

### Notes

- Primary use case: n8n automation yang membutuhkan HTTP stream
- User: Single user (Tridi), tidak perlu horizontal scaling
- Reference: MCP Specification Streamable HTTP Transport (2025-03-26)
- Security: Non-root user di Docker, .env file untuk secrets
- TypeScript strict mode dengan `noUncheckedIndexedAccess` - selalu check array/object access

## Review Notes

- Adversarial review completed: 2026-01-06
- Findings: 5 real, 4 fixed, 1 invalid (F4 already had logging)
- Resolution approach: auto-fix

**Fixes Applied:**
- F1 [Critical]: Session cleanup now calls `transport.close()` before delete
- F2 [High]: Added `wget` to Alpine image for healthcheck
- F3 [Medium]: API key comparison uses `crypto.timingSafeEqual()`
- F5 [Low]: Removed duplicate `getTransportConfig()` call
