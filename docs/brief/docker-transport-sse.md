# Technical Brief: Streamable HTTP Transport & Docker Hosting

> **Project**: mcp-image
> **Author**: Mary (Business Analyst)
> **Date**: 2026-01-06
> **Status**: Draft - For Review

---

## Executive Summary

Dokumen ini menjelaskan implementasi **Streamable HTTP Transport** untuk mcp-image MCP server, memungkinkan deployment via Docker container. Implementasi saat ini hanya menggunakan stdio transport yang terbatas untuk eksekusi lokal.

---

## 1. Current State Analysis

### 1.1 Implementasi Transport Saat Ini

**Location**: `src/index.ts`

```typescript
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'

async function main(): Promise<void> {
  const mcpServerImpl = new MCPServerImpl()
  const server = mcpServerImpl.initialize()
  const transport = new StdioServerTransport()
  await server.connect(transport)
}
```

**Observasi**:
- Single transport mode: `StdioServerTransport` saja
- Tidak ada HTTP server framework
- Tidak ada konfigurasi Docker
- Hanya bisa dijalankan secara lokal via `npx`

### 1.2 Arsitektur Saat Ini

```
┌─────────────────────────────────────────────────────┐
│                    MCP Client                        │
│               (Claude Code, Cursor)                  │
└─────────────────────┬───────────────────────────────┘
                      │ stdio (JSON-RPC)
                      ▼
┌─────────────────────────────────────────────────────┐
│              mcp-image Server (Node.js)              │
│  ┌─────────────────────────────────────────────┐    │
│  │  StdioServerTransport                        │    │
│  │  └── MCPServerImpl                           │    │
│  └─────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

### 1.3 Limitasi

| Limitasi | Dampak |
|----------|--------|
| Local-only execution | Tidak bisa jalan sebagai remote service |
| No Docker support | Deployment options terbatas |
| No horizontal scaling | Hanya single instance |
| Process dependency | Butuh Node.js installation lokal |

---

## 2. Streamable HTTP Transport

### 2.1 Kenapa Streamable HTTP?

**Specification**: [modelcontextprotocol.io](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports)

Streamable HTTP adalah transport **recommended** oleh MCP specification (2025+), menggantikan legacy SSE transport yang sudah deprecated.

**Keunggulan**:

| Feature | Streamable HTTP |
|---------|-----------------|
| Endpoint | Single `/mcp` endpoint untuk semua operasi |
| Connection | Bisa stateless atau stateful |
| Streaming | Optional per-request (SSE untuk response) |
| Serverless | Compatible dengan edge/serverless |
| Session | Optional via `Mcp-Session-Id` header |

### 2.2 Cara Kerja

```
┌──────────────┐                    ┌──────────────┐
│  MCP Client  │                    │  MCP Server  │
└──────┬───────┘                    └──────┬───────┘
       │                                    │
       │  POST /mcp                         │
       │  {initialize request}              │
       │ ──────────────────────────────────►│
       │                                    │
       │  200 OK                            │
       │  Mcp-Session-Id: abc123            │
       │  {initialize response}             │
       │ ◄──────────────────────────────────│
       │                                    │
       │  POST /mcp                         │
       │  Mcp-Session-Id: abc123            │
       │  {tools/call request}              │
       │ ──────────────────────────────────►│
       │                                    │
       │  200 OK (SSE stream)               │
       │  data: {progress...}               │
       │  data: {result...}                 │
       │ ◄──────────────────────────────────│
       │                                    │
       │  GET /mcp (SSE notifications)      │
       │  Mcp-Session-Id: abc123            │
       │ ──────────────────────────────────►│
       │                                    │
       │  DELETE /mcp (close session)       │
       │  Mcp-Session-Id: abc123            │
       │ ──────────────────────────────────►│
       │                                    │
```

---

## 3. Arsitektur Target

### 3.1 Diagram Arsitektur

```
┌─────────────────────────────────────────────────────────────┐
│                      MCP Clients                             │
│    (Claude Code, Cursor, Web Apps, Remote Services)          │
└──────────────┬─────────────────────────┬────────────────────┘
               │                         │
     ┌─────────┴──────────┐    ┌────────┴───────────┐
     │  stdio (local)     │    │  HTTP (remote)     │
     │  npx mcp-image     │    │  http://host/mcp   │
     └─────────┬──────────┘    └────────┬───────────┘
               │                         │
               └──────────┬──────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                    Docker Container                          │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                 mcp-image Server                       │  │
│  │                                                        │  │
│  │  ┌─────────────────┐  ┌─────────────────────────────┐ │  │
│  │  │ StdioTransport  │  │ StreamableHTTPTransport     │ │  │
│  │  │  (CLI mode)     │  │  (HTTP Server mode)         │ │  │
│  │  └────────┬────────┘  └─────────────┬───────────────┘ │  │
│  │           └──────────┬──────────────┘                  │  │
│  │                      ▼                                  │  │
│  │              MCPServerImpl                              │  │
│  │         (Shared business logic)                         │  │
│  └───────────────────────────────────────────────────────┘  │
│                          │                                   │
│                          ▼                                   │
│              ┌───────────────────────┐                      │
│              │   Google Gemini API   │                      │
│              └───────────────────────┘                      │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Implementation Guide

### 4.1 File Structure Changes

```
src/
├── index.ts                    # Entry point (updated)
├── server/
│   ├── mcpServer.ts           # Unchanged (shared logic)
│   └── errorHandler.ts        # Unchanged
├── http/                       # NEW: HTTP server layer
│   ├── expressApp.ts          # Express application
│   ├── streamableTransport.ts # Transport handler
│   └── healthCheck.ts         # Health endpoint
└── utils/
    └── config.ts              # Updated: transport config
```

### 4.2 Dependencies Baru

```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "express": "^4.21.0",
    "cors": "^2.8.5"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "@types/cors": "^2.8.17"
  }
}
```

### 4.3 Transport Configuration

**Environment Variables**:

| Variable | Default | Description |
|----------|---------|-------------|
| `MCP_TRANSPORT` | `stdio` | Transport mode: `stdio`, `http`, `dual` |
| `MCP_HTTP_PORT` | `3000` | HTTP server port |
| `MCP_HTTP_HOST` | `0.0.0.0` | HTTP server bind address |
| `MCP_CORS_ORIGIN` | `*` | CORS allowed origins |

**Command Line**:

```bash
# Stdio mode (default, backwards compatible)
npx mcp-image

# HTTP mode
npx mcp-image --transport http --port 3000

# Dual mode (both)
npx mcp-image --transport dual --port 3000
```

### 4.4 Entry Point Implementation

**`src/index.ts`** (Updated):

```typescript
#!/usr/bin/env node

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { MCPServerImpl } from './server/mcpServer'
import { createHttpServer } from './http/expressApp'
import { Logger } from './utils/logger'
import { getTransportConfig } from './utils/config'

const logger = new Logger()

async function main(): Promise<void> {
  const config = getTransportConfig()
  const mcpServerImpl = new MCPServerImpl()

  // Stdio transport (default/CLI mode)
  if (config.transport === 'stdio' || config.transport === 'dual') {
    const server = mcpServerImpl.initialize()
    const transport = new StdioServerTransport()
    await server.connect(transport)
    logger.info('transport', 'Stdio transport connected')
  }

  // HTTP transport (Docker/remote mode)
  if (config.transport === 'http' || config.transport === 'dual') {
    const app = createHttpServer(mcpServerImpl, {
      corsOrigin: config.corsOrigin
    })

    app.listen(config.httpPort, config.httpHost, () => {
      logger.info('transport', `HTTP server listening on http://${config.httpHost}:${config.httpPort}`)
      logger.info('transport', `MCP endpoint: http://${config.httpHost}:${config.httpPort}/mcp`)
      logger.info('transport', `Health check: http://${config.httpHost}:${config.httpPort}/health`)
    })
  }
}

main().catch((error) => {
  logger.error('startup', 'Fatal error', error as Error)
  process.exit(1)
})
```

### 4.5 HTTP Server Implementation

**`src/http/expressApp.ts`**:

```typescript
import express, { type Express, type Request, type Response } from 'express'
import cors from 'cors'
import { randomUUID } from 'node:crypto'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js'
import type { MCPServerImpl } from '../server/mcpServer'
import { Logger } from '../utils/logger'

interface HttpServerConfig {
  corsOrigin: string
}

const logger = new Logger()

export function createHttpServer(
  mcpServerFactory: MCPServerImpl,
  config: HttpServerConfig
): Express {
  const app = express()

  // Middleware
  app.use(cors({ origin: config.corsOrigin }))
  app.use(express.json({ limit: '50mb' }))

  // Session storage
  const sessions = new Map<string, {
    transport: StreamableHTTPServerTransport
    createdAt: Date
  }>()

  // Session cleanup (every 5 minutes)
  setInterval(() => {
    const now = Date.now()
    const timeout = 60 * 60 * 1000 // 1 hour
    for (const [id, session] of sessions) {
      if (now - session.createdAt.getTime() > timeout) {
        sessions.delete(id)
        logger.info('session', `Cleaned up expired session: ${id}`)
      }
    }
  }, 5 * 60 * 1000)

  // Health check endpoint
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      server: mcpServerFactory.getServerInfo(),
      activeSessions: sessions.size
    })
  })

  // MCP Streamable HTTP endpoint - POST (main request handler)
  app.post('/mcp', async (req: Request, res: Response) => {
    const sessionId = req.headers['mcp-session-id'] as string | undefined

    try {
      // Existing session
      if (sessionId && sessions.has(sessionId)) {
        const session = sessions.get(sessionId)!
        await session.transport.handleRequest(req, res, req.body)
        return
      }

      // New session (must be initialize request)
      if (!sessionId && isInitializeRequest(req.body)) {
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          onsessioninitialized: (id: string) => {
            sessions.set(id, { transport, createdAt: new Date() })
            logger.info('session', `New session initialized: ${id}`)
          },
          onsessionclosed: (id: string) => {
            sessions.delete(id)
            logger.info('session', `Session closed: ${id}`)
          }
        })

        // Connect to MCP server
        const server = mcpServerFactory.initialize()
        await server.connect(transport)

        // Handle the request
        await transport.handleRequest(req, res, req.body)
        return
      }

      // Invalid request
      res.status(400).json({
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Invalid session. Send initialize request without session ID to start.'
        },
        id: req.body?.id || null
      })
    } catch (error) {
      logger.error('http', 'Request handling failed', error as Error)
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal server error' },
        id: req.body?.id || null
      })
    }
  })

  // MCP Streamable HTTP endpoint - GET (SSE notifications)
  app.get('/mcp', async (req: Request, res: Response) => {
    const sessionId = req.headers['mcp-session-id'] as string

    if (!sessionId || !sessions.has(sessionId)) {
      res.status(400).json({ error: 'Invalid or missing session ID' })
      return
    }

    const session = sessions.get(sessionId)!
    await session.transport.handleRequest(req, res)
  })

  // MCP Streamable HTTP endpoint - DELETE (close session)
  app.delete('/mcp', async (req: Request, res: Response) => {
    const sessionId = req.headers['mcp-session-id'] as string

    if (!sessionId || !sessions.has(sessionId)) {
      res.status(400).json({ error: 'Invalid or missing session ID' })
      return
    }

    const session = sessions.get(sessionId)!
    await session.transport.handleRequest(req, res)
    sessions.delete(sessionId)
  })

  return app
}
```

### 4.6 Config Update

**`src/utils/config.ts`** (Add transport config):

```typescript
export interface TransportConfig {
  transport: 'stdio' | 'http' | 'dual'
  httpPort: number
  httpHost: string
  corsOrigin: string
}

export function getTransportConfig(): TransportConfig {
  return {
    transport: (process.env['MCP_TRANSPORT'] as TransportConfig['transport']) || 'stdio',
    httpPort: parseInt(process.env['MCP_HTTP_PORT'] || '3000', 10),
    httpHost: process.env['MCP_HTTP_HOST'] || '0.0.0.0',
    corsOrigin: process.env['MCP_CORS_ORIGIN'] || '*'
  }
}
```

---

## 5. Docker Hosting Guide

### 5.1 Dockerfile

Buat file `Dockerfile` di root project:

```dockerfile
# ============================================
# Stage 1: Build
# ============================================
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies for sharp
RUN apk add --no-cache python3 make g++ vips-dev

# Copy package files
COPY package*.json ./

# Install all dependencies (including dev)
RUN npm ci

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Prune dev dependencies
RUN npm prune --production

# ============================================
# Stage 2: Production
# ============================================
FROM node:20-alpine AS production

WORKDIR /app

# Install runtime dependencies for sharp
RUN apk add --no-cache vips-dev

# Copy built artifacts from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S mcp -u 1001 -G nodejs

# Create output directory
RUN mkdir -p /app/output && chown -R mcp:nodejs /app/output

# Switch to non-root user
USER mcp

# Environment variables
ENV NODE_ENV=production
ENV MCP_TRANSPORT=http
ENV MCP_HTTP_PORT=3000
ENV MCP_HTTP_HOST=0.0.0.0
ENV IMAGE_OUTPUT_DIR=/app/output

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Start server
CMD ["node", "dist/index.js"]
```

### 5.2 Docker Compose

Buat file `docker-compose.yml`:

```yaml
version: '3.8'

services:
  mcp-image:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: mcp-image-server
    ports:
      - "3000:3000"
    environment:
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - IMAGE_OUTPUT_DIR=/app/output
      - MCP_TRANSPORT=http
      - MCP_HTTP_PORT=3000
      - MCP_HTTP_HOST=0.0.0.0
    volumes:
      # Mount output directory untuk akses gambar dari host
      - ./output:/app/output
    healthcheck:
      test: ["CMD", "wget", "--spider", "-q", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 10s
    restart: unless-stopped
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

### 5.3 Environment File

Buat file `.env`:

```env
# Required
GEMINI_API_KEY=your-gemini-api-key-here

# Optional
IMAGE_OUTPUT_DIR=/app/output
MCP_TRANSPORT=http
MCP_HTTP_PORT=3000
```

### 5.4 Docker Commands

```bash
# Build image
docker build -t mcp-image:latest .

# Run container (basic)
docker run -d \
  --name mcp-image \
  -p 3000:3000 \
  -e GEMINI_API_KEY=your-api-key \
  -v $(pwd)/output:/app/output \
  mcp-image:latest

# Run with Docker Compose
docker-compose up -d

# View logs
docker logs -f mcp-image

# Stop container
docker-compose down

# Rebuild after code changes
docker-compose up -d --build
```

### 5.5 Verify Deployment

```bash
# Check health
curl http://localhost:3000/health

# Expected response:
# {
#   "status": "healthy",
#   "timestamp": "2026-01-06T10:00:00.000Z",
#   "server": { "name": "mcp-image-server", "version": "0.5.3" },
#   "activeSessions": 0
# }

# Test MCP initialize
curl -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "method": "initialize",
    "params": {
      "protocolVersion": "2024-11-05",
      "capabilities": {},
      "clientInfo": { "name": "test", "version": "1.0" }
    },
    "id": 1
  }'

# Expected: Response with Mcp-Session-Id header
```

---

## 6. Production Deployment

### 6.1 Nginx Reverse Proxy

Untuk production dengan SSL, gunakan Nginx sebagai reverse proxy.

**`nginx.conf`**:

```nginx
events {
    worker_connections 1024;
}

http {
    upstream mcp_backend {
        server mcp-image:3000;
        keepalive 32;
    }

    server {
        listen 80;
        server_name mcp.yourdomain.com;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name mcp.yourdomain.com;

        ssl_certificate /etc/nginx/certs/fullchain.pem;
        ssl_certificate_key /etc/nginx/certs/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;

        # MCP endpoint
        location /mcp {
            proxy_pass http://mcp_backend;
            proxy_http_version 1.1;

            # SSE support (critical!)
            proxy_set_header Connection '';
            proxy_set_header Cache-Control 'no-cache';
            proxy_set_header X-Accel-Buffering 'no';
            proxy_buffering off;
            chunked_transfer_encoding off;

            # Long timeout for streaming
            proxy_read_timeout 86400s;
            proxy_send_timeout 86400s;

            # Forward headers
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /health {
            proxy_pass http://mcp_backend;
        }
    }
}
```

**`docker-compose.prod.yml`**:

```yaml
version: '3.8'

services:
  mcp-image:
    build: .
    environment:
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - MCP_TRANSPORT=http
    volumes:
      - mcp-output:/app/output
    restart: always

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/nginx/certs:ro
    depends_on:
      - mcp-image
    restart: always

volumes:
  mcp-output:
```

### 6.2 Security Best Practices

**Rate Limiting** (tambahkan ke expressApp.ts):

```typescript
import rateLimit from 'express-rate-limit'

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // max 100 requests per windowMs
  message: { error: 'Too many requests, try again later' }
})

app.use('/mcp', limiter)
```

**API Key Authentication** (optional):

```typescript
const apiKeyAuth = (req: Request, res: Response, next: NextFunction) => {
  const apiKey = req.headers['x-api-key']
  if (process.env.MCP_API_KEY && apiKey !== process.env.MCP_API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  next()
}

app.use('/mcp', apiKeyAuth)
```

---

## 7. Client Configuration

### 7.1 Claude Code (Local Docker)

Edit `~/.claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "mcp-image": {
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

### 7.2 Claude Code (Remote Server)

```json
{
  "mcpServers": {
    "mcp-image": {
      "url": "https://mcp.yourdomain.com/mcp"
    }
  }
}
```

### 7.3 Backwards Compatible (stdio)

Existing configuration masih tetap jalan:

```json
{
  "mcpServers": {
    "mcp-image": {
      "command": "npx",
      "args": ["-y", "mcp-image"],
      "env": {
        "GEMINI_API_KEY": "your-api-key"
      }
    }
  }
}
```

---

## 8. Testing

### 8.1 HTTP Transport Tests

```typescript
import request from 'supertest'
import { createHttpServer } from '../http/expressApp'
import { MCPServerImpl } from '../server/mcpServer'

describe('Streamable HTTP Transport', () => {
  let app: Express

  beforeEach(() => {
    const mcpServer = new MCPServerImpl()
    app = createHttpServer(mcpServer, { corsOrigin: '*' })
  })

  it('should return healthy status', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('healthy')
  })

  it('should initialize session', async () => {
    const res = await request(app)
      .post('/mcp')
      .send({
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'test', version: '1.0' }
        },
        id: 1
      })

    expect(res.status).toBe(200)
    expect(res.headers['mcp-session-id']).toBeDefined()
  })

  it('should reject request without session', async () => {
    const res = await request(app)
      .post('/mcp')
      .send({
        jsonrpc: '2.0',
        method: 'tools/list',
        id: 1
      })

    expect(res.status).toBe(400)
  })
})
```

### 8.2 Docker Integration Test

```bash
#!/bin/bash
# test-docker.sh

echo "Building Docker image..."
docker build -t mcp-image-test .

echo "Starting container..."
docker run -d --name mcp-test \
  -p 3001:3000 \
  -e GEMINI_API_KEY=test-key \
  mcp-image-test

echo "Waiting for startup..."
sleep 5

echo "Testing health endpoint..."
curl -s http://localhost:3001/health | jq .

echo "Testing MCP initialize..."
curl -s -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}},"id":1}' \
  | jq .

echo "Cleaning up..."
docker stop mcp-test && docker rm mcp-test

echo "Done!"
```

---

## 9. Implementation Checklist

### Phase 1: HTTP Transport

- [ ] Install dependencies (`express`, `cors`, `@types/*`)
- [ ] Create `src/http/expressApp.ts`
- [ ] Update `src/utils/config.ts` with transport config
- [ ] Update `src/index.ts` for dual transport
- [ ] Add transport tests
- [ ] Update package.json scripts

### Phase 2: Docker

- [ ] Create `Dockerfile`
- [ ] Create `docker-compose.yml`
- [ ] Create `.env.example`
- [ ] Add `.dockerignore`
- [ ] Test local Docker build
- [ ] Add Docker integration tests

### Phase 3: Production

- [ ] Create `nginx.conf`
- [ ] Create `docker-compose.prod.yml`
- [ ] Add rate limiting
- [ ] Add optional API key auth
- [ ] Update documentation
- [ ] Create deployment guide

---

## 10. Environment Variables Summary

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GEMINI_API_KEY` | **Yes** | - | Google AI API key |
| `IMAGE_OUTPUT_DIR` | No | `./output` | Image output directory |
| `MCP_TRANSPORT` | No | `stdio` | Transport: `stdio`, `http`, `dual` |
| `MCP_HTTP_PORT` | No | `3000` | HTTP server port |
| `MCP_HTTP_HOST` | No | `0.0.0.0` | HTTP bind address |
| `MCP_CORS_ORIGIN` | No | `*` | CORS allowed origins |
| `MCP_API_KEY` | No | - | Optional API key for auth |

---

## 11. Quick Start

```bash
# 1. Build Docker image
docker build -t mcp-image .

# 2. Run container
docker run -d \
  --name mcp-image \
  -p 3000:3000 \
  -e GEMINI_API_KEY=your-key-here \
  -v $(pwd)/output:/app/output \
  mcp-image

# 3. Verify
curl http://localhost:3000/health

# 4. Configure Claude Code
# Add to ~/.claude/claude_desktop_config.json:
# {
#   "mcpServers": {
#     "mcp-image": {
#       "url": "http://localhost:3000/mcp"
#     }
#   }
# }

# 5. Restart Claude Code and use!
```

---

## References

- [MCP Specification - Streamable HTTP Transport](https://modelcontextprotocol.io/specification/2025-03-26/basic/transports)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [Docker Best Practices](https://docs.docker.com/develop/develop-images/dockerfile_best-practices/)
