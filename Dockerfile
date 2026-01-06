# ==============================================================================
# Stage 1: Builder
# ==============================================================================
# Reference: https://sharp.pixelplumbing.com/install#building-from-source
# Sharp 0.34+ requires: C++17 compiler, node-addon-api 7+, node-gyp 9+
# Alpine uses musl libc - sharp has prebuilt binaries for musl >= 1.2.2
# node-addon-api is in devDependencies for build-from-source fallback
# ==============================================================================
FROM node:20-alpine AS builder

# Install ALL build dependencies for sharp native module compilation
# These are required if prebuilt binaries are unavailable and build from source is needed
# - build-base: includes make, g++ (C++17 compiler) - required by node-gyp
# - python3: required for node-gyp
# - pkgconf: pkg-config implementation for Alpine (NOT pkgconfig!)
# - vips-dev: libvips headers AND development files for sharp build
RUN apk add --no-cache \
    build-base \
    python3 \
    pkgconf \
    vips-dev

WORKDIR /app

# Copy package files first (for Docker layer caching)
COPY package*.json ./

# Install ALL dependencies including devDependencies
# node-addon-api is in devDependencies - required for sharp build from source
# Using npm ci for reproducible builds based on package-lock.json
RUN npm ci --include=dev

# Copy source code
COPY tsconfig.json ./
COPY src ./src

# Build TypeScript
RUN npm run build

# Prune devDependencies for smaller runtime image
RUN npm prune --omit=dev

# ==============================================================================
# Stage 2: Runtime (minimal image)
# ==============================================================================
FROM node:20-alpine

# Install runtime dependencies ONLY
# - vips: runtime library for sharp (NOT vips-dev - smaller footprint)
# - wget: required for docker-compose healthcheck
# Reference: tech-spec F2 [High]: Added wget to Alpine image for healthcheck
RUN apk add --no-cache \
    vips \
    wget

WORKDIR /app

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy package files (needed for node to resolve modules)
COPY package*.json ./

# Copy node_modules from builder (already compiled for Alpine musl, production only)
COPY --from=builder /app/node_modules ./node_modules

# Copy built application from builder stage
COPY --from=builder /app/dist ./dist

# Create output directory with correct permissions
RUN mkdir -p /app/output && \
    chown -R nodejs:nodejs /app

# Switch to non-root user
USER nodejs

# Environment variables
ENV NODE_ENV=production
ENV MCP_TRANSPORT=http
ENV MCP_HTTP_PORT=3000
ENV MCP_HTTP_HOST=0.0.0.0
ENV IMAGE_OUTPUT_DIR=/app/output

# Expose port
EXPOSE 3000

# Health check - using wget as required by docker-compose.yml
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

# Start the server
CMD ["node", "dist/index.js"]
