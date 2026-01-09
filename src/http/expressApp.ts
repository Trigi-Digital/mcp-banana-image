/**
 * Express HTTP Transport for MCP Server
 * Implements Streamable HTTP Transport per MCP specification
 */

import { randomUUID, timingSafeEqual } from 'node:crypto'
import type http from 'node:http'
import type { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import cors from 'cors'
import express, { type Express, type NextFunction, type Request, type Response } from 'express'
import { createMCPServer } from 'src/server/mcpServer'
import type { TransportConfig } from 'src/shared/config'
import { Logger } from 'src/shared/logger'
import { HttpTransportError } from 'src/shared/result-types'

const logger = new Logger()

// Session timeout: 1 hour
const SESSION_TIMEOUT_MS = 60 * 60 * 1000

// Maximum concurrent sessions
const MAX_SESSIONS = 10

// Cleanup interval: 5 minutes
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000

/**
 * Session data stored for each MCP session
 */
interface SessionData {
  transport: StreamableHTTPServerTransport
  server: Server
  lastActivity: Date
  sessionId: string
}

/**
 * Session store - in-memory Map
 */
const sessions = new Map<string, SessionData>()

/**
 * Cleanup timer reference
 */
let cleanupTimer: NodeJS.Timeout | null = null

/**
 * Start session cleanup routine
 */
function startCleanupRoutine(): void {
  if (cleanupTimer) return

  cleanupTimer = setInterval(() => {
    const now = Date.now()
    let cleaned = 0

    for (const [sessionId, session] of sessions.entries()) {
      const inactiveMs = now - session.lastActivity.getTime()
      if (inactiveMs > SESSION_TIMEOUT_MS) {
        logger.info('http-transport', 'Cleaning up inactive session', {
          sessionId,
          inactiveMs,
        })
        // Close transport before deleting to prevent resource leaks
        session.transport.close().catch((error) => {
          logger.error('http-transport', 'Error closing session during cleanup', error as Error, {
            sessionId,
          })
        })
        sessions.delete(sessionId)
        cleaned++
      }
    }

    if (cleaned > 0) {
      logger.info('http-transport', 'Session cleanup completed', {
        cleaned,
        remaining: sessions.size,
      })
    }
  }, CLEANUP_INTERVAL_MS)
}

/**
 * Stop session cleanup routine
 */
export function stopCleanupRoutine(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer)
    cleanupTimer = null
  }
}

/**
 * Close all active sessions
 */
export async function closeAllSessions(): Promise<void> {
  logger.info('http-transport', 'Closing all sessions', { count: sessions.size })

  for (const [sessionId, session] of sessions.entries()) {
    try {
      await session.transport.close()
      sessions.delete(sessionId)
    } catch (error) {
      logger.error('http-transport', 'Error closing session', error as Error, { sessionId })
    }
  }
}

/**
 * API Key authentication middleware with timing-safe comparison
 */
function createAuthMiddleware(apiKey: string) {
  const apiKeyBuffer = Buffer.from(apiKey)

  return (req: Request, res: Response, next: NextFunction): void => {
    // Skip auth for health check
    if (req.path === '/health') {
      next()
      return
    }

    const providedKey = req.headers['x-api-key']

    // Timing-safe comparison to prevent timing attacks
    let isValid = false
    if (typeof providedKey === 'string' && providedKey.length === apiKey.length) {
      const providedBuffer = Buffer.from(providedKey)
      isValid = timingSafeEqual(providedBuffer, apiKeyBuffer)
    }

    if (!isValid) {
      logger.warn('http-transport', 'Authentication failed', {
        path: req.path,
        hasKey: !!providedKey,
      })

      res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: 'Unauthorized',
          data: {
            code: 'AUTHENTICATION_FAILED',
            suggestion: new HttpTransportError('Authentication failed', 'AUTHENTICATION_FAILED')
              .suggestion,
          },
        },
        id: null,
      })
      return
    }

    next()
  }
}

/**
 * Create and configure Express application
 */
export function createExpressApp(config: TransportConfig): Express {
  const app = express()

  // Middleware
  app.use(
    cors({
      origin: config.corsOrigin,
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-API-Key', 'Mcp-Session-Id'],
      exposedHeaders: ['Mcp-Session-Id'],
    })
  )
  app.use(express.json())
  app.use(createAuthMiddleware(config.mcpApiKey))

  // Health check endpoint
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      sessions: sessions.size,
    })
  })

  // MCP endpoint - POST for requests
  app.post('/mcp', async (req: Request, res: Response) => {
    try {
      const sessionId = req.headers['mcp-session-id'] as string | undefined

      if (sessionId) {
        // Existing session
        const session = sessions.get(sessionId)
        if (!session) {
          const error = new HttpTransportError(
            `Session not found: ${sessionId}`,
            'SESSION_NOT_FOUND'
          )
          res.status(404).json({
            jsonrpc: '2.0',
            error: {
              code: -32002,
              message: error.message,
              data: {
                code: error.code,
                suggestion: error.suggestion,
              },
            },
            id: null,
          })
          return
        }

        // Update last activity
        session.lastActivity = new Date()

        // Handle request via transport
        await session.transport.handleRequest(req, res, req.body)
      } else {
        // New session
        if (sessions.size >= MAX_SESSIONS) {
          const error = new HttpTransportError(
            `Maximum sessions (${MAX_SESSIONS}) exceeded`,
            'SESSION_LIMIT_EXCEEDED'
          )
          res.status(503).json({
            jsonrpc: '2.0',
            error: {
              code: -32003,
              message: error.message,
              data: {
                code: error.code,
                suggestion: error.suggestion,
              },
            },
            id: null,
          })
          return
        }

        // Create new session
        const newSessionId = randomUUID()
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => newSessionId,
        })

        // Create new MCP server instance for this session
        const mcpServerImpl = createMCPServer()
        const server = mcpServerImpl.initialize()

        // Connect server to transport
        await server.connect(transport)

        // Store session
        sessions.set(newSessionId, {
          transport,
          server,
          lastActivity: new Date(),
          sessionId: newSessionId,
        })

        logger.info('http-transport', 'New session created', {
          sessionId: newSessionId,
          totalSessions: sessions.size,
        })

        // Handle the initial request
        await transport.handleRequest(req, res, req.body)
      }
    } catch (error) {
      logger.error('http-transport', 'Error handling MCP request', error as Error)
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal error',
          data: {
            error: (error as Error).message,
          },
        },
        id: null,
      })
    }
  })

  // MCP endpoint - DELETE for session termination
  app.delete('/mcp', async (req: Request, res: Response) => {
    const sessionId = req.headers['mcp-session-id'] as string | undefined

    if (!sessionId) {
      res.status(400).json({
        jsonrpc: '2.0',
        error: {
          code: -32600,
          message: 'Mcp-Session-Id header required for session termination',
        },
        id: null,
      })
      return
    }

    const session = sessions.get(sessionId)
    if (!session) {
      res.status(404).json({
        jsonrpc: '2.0',
        error: {
          code: -32002,
          message: `Session not found: ${sessionId}`,
        },
        id: null,
      })
      return
    }

    try {
      await session.transport.close()
      sessions.delete(sessionId)

      logger.info('http-transport', 'Session terminated', {
        sessionId,
        remainingSessions: sessions.size,
      })

      res.status(200).json({
        status: 'terminated',
        sessionId,
      })
    } catch (error) {
      logger.error('http-transport', 'Error terminating session', error as Error, { sessionId })
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Error terminating session',
        },
        id: null,
      })
    }
  })

  return app
}

/**
 * Start the HTTP server
 */
export function startHttpServer(config: TransportConfig): Promise<http.Server> {
  return new Promise((resolve, reject) => {
    const app = createExpressApp(config)

    const server = app.listen(config.httpPort, config.httpHost, () => {
      logger.info('http-transport', 'HTTP server started', {
        host: config.httpHost,
        port: config.httpPort,
        corsOrigin: config.corsOrigin,
        timeout: config.httpTimeout,
      })

      // Start cleanup routine
      startCleanupRoutine()

      resolve(server)
    })

    // Set request timeout
    server.timeout = config.httpTimeout

    server.on('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') {
        reject(
          new HttpTransportError(`Port ${config.httpPort} is already in use`, 'PORT_IN_USE', {
            port: config.httpPort,
          })
        )
      } else {
        reject(error)
      }
    })
  })
}
