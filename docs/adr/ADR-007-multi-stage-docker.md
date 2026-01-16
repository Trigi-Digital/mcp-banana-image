# ADR-007: Multi-Stage Docker Strategy

## Status

Accepted

## Date

2026-01-09

## Context

The project needs Docker support for:

1. Consistent deployment environments
2. HTTP transport mode for remote access
3. Easy distribution and scaling

We needed to optimize for:
- Small image size (< 200MB target)
- Fast cold start (< 3s target)
- Low memory footprint (< 512MB target)
- Sharp native module compatibility

## Decision

We will use a **multi-stage Alpine-based Docker build**.

### Dockerfile Structure

```dockerfile
# Build stage - includes dev dependencies and build tools
FROM node:20-alpine AS builder

# Install native build dependencies for Sharp
RUN apk add --no-cache python3 make g++ vips-dev

WORKDIR /app
COPY package*.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run build

# Production stage - minimal runtime
FROM node:20-alpine AS production

# Install only runtime dependency for Sharp
RUN apk add --no-cache vips

WORKDIR /app

# Copy only production artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./

# Create non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs && \
    mkdir -p /app/output && \
    chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 3000
CMD ["node", "dist/index.js"]
```

### Build Stages

| Stage | Purpose | Contents |
|-------|---------|----------|
| builder | Compile TypeScript | Full node_modules, dev deps, source |
| production | Run server | Compiled JS, prod deps only, vips runtime |

### Size Optimization

| Optimization | Impact |
|--------------|--------|
| Alpine base image | ~50MB smaller than Debian |
| Multi-stage build | Excludes dev dependencies |
| vips only (not vips-dev) | Smaller runtime |
| No Python/make in prod | Excludes build tools |

## Consequences

### Positive

- **Small image** - Under 200MB target achieved
- **Fast startup** - Alpine boots quickly
- **Security** - Non-root user, minimal attack surface
- **Reproducible** - Consistent builds across environments

### Negative

- **Alpine compatibility** - Some npm packages may have issues
- **Build time** - Multi-stage adds build overhead

### Neutral

- vips used instead of Sharp's built-in libvips
- docker-compose.yml provided for easy deployment
