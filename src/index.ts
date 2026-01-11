#!/usr/bin/env node

import * as fs from 'node:fs/promises'
import type http from 'node:http'
import * as path from 'node:path'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { type TransportConfig, getConfig, getTransportConfig } from 'src/shared/config'
import { Logger } from 'src/shared/logger'
/**
 * MCP Image Generator entry point
 * MCP server startup process
 */
import { MCPServerImpl } from './server/mcpServer'

const logger = new Logger()

// HTTP server reference for graceful shutdown
let httpServer: http.Server | null = null

/**
 * Validate startup requirements
 */
async function validateStartup(transportMode: 'stdio' | 'http'): Promise<boolean> {
  // Validate GEMINI_API_KEY
  const configResult = getConfig()
  if (!configResult.success) {
    logger.error('mcp-startup', 'Configuration validation failed', configResult.error)
    console.error(`ERROR: ${configResult.error.message}`)
    console.error(`Suggestion: ${configResult.error.suggestion}`)
    return false
  }

  // Validate IMAGE_OUTPUT_DIR is writable
  const outputDir = configResult.data.imageOutputDir
  try {
    // Ensure directory exists
    await fs.mkdir(outputDir, { recursive: true })

    // Test write permission
    const testFile = path.join(outputDir, '.write-test')
    await fs.writeFile(testFile, '')
    await fs.unlink(testFile)
  } catch (error) {
    logger.error('mcp-startup', 'Output directory not writable', error as Error, { outputDir })
    console.error(`ERROR: Output directory '${outputDir}' is not writable`)
    console.error(
      'Suggestion: Check directory permissions or set IMAGE_OUTPUT_DIR to a writable path'
    )
    return false
  }

  // HTTP mode specific validation
  if (transportMode === 'http') {
    const transportConfigResult = getTransportConfig()
    if (!transportConfigResult.success) {
      logger.error(
        'mcp-startup',
        'Transport configuration validation failed',
        transportConfigResult.error
      )
      console.error(`ERROR: ${transportConfigResult.error.message}`)
      console.error(`Suggestion: ${transportConfigResult.error.suggestion}`)
      return false
    }
  }

  return true
}

/**
 * Setup graceful shutdown handlers
 */
function setupGracefulShutdown(): void {
  const shutdown = async (signal: string): Promise<void> => {
    logger.info('mcp-startup', `Received ${signal}, shutting down gracefully...`)

    if (httpServer) {
      // Import dynamically to avoid loading in stdio mode
      const { stopCleanupRoutine, closeAllSessions } = await import('./http/expressApp')

      stopCleanupRoutine()
      await closeAllSessions()

      httpServer.close(() => {
        logger.info('mcp-startup', 'HTTP server closed')
        process.exit(0)
      })

      // Force exit after 10 seconds
      setTimeout(() => {
        logger.warn('mcp-startup', 'Forced shutdown after timeout')
        process.exit(1)
      }, 10000)
    } else {
      process.exit(0)
    }
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

/**
 * Start stdio transport (default)
 */
async function startStdioTransport(): Promise<void> {
  logger.info('mcp-startup', 'Starting MCP Image Generator in stdio mode', {
    nodeVersion: process.version,
    platform: process.platform,
    env: process.env['NODE_ENV'] || 'development',
  })

  const mcpServerImpl = new MCPServerImpl()
  const server = mcpServerImpl.initialize()
  const transport = new StdioServerTransport()

  await server.connect(transport)

  logger.info('mcp-startup', 'Image Generator MCP Server started successfully (stdio mode)')
}

/**
 * Start HTTP transport
 */
async function startHttpTransport(transportConfig: TransportConfig): Promise<void> {
  logger.info('mcp-startup', 'Starting MCP Image Generator in HTTP mode', {
    nodeVersion: process.version,
    platform: process.platform,
    env: process.env['NODE_ENV'] || 'development',
    port: transportConfig.httpPort,
    host: transportConfig.httpHost,
  })

  // Dynamic import to avoid loading Express in stdio mode
  const { startHttpServer } = await import('./http/expressApp')
  httpServer = await startHttpServer(transportConfig)

  logger.info('mcp-startup', 'Image Generator MCP Server started successfully (HTTP mode)')
}

/**
 * Application startup
 */
async function main(): Promise<void> {
  try {
    // Get transport mode
    const transportConfigResult = getTransportConfig()
    if (!transportConfigResult.success) {
      throw transportConfigResult.error
    }

    const transportMode = transportConfigResult.data.mode

    // Setup graceful shutdown
    setupGracefulShutdown()

    // Validate startup requirements
    const isValid = await validateStartup(transportMode)
    if (!isValid) {
      process.exit(1)
    }

    // Start appropriate transport
    if (transportMode === 'http') {
      await startHttpTransport(transportConfigResult.data)
    } else {
      await startStdioTransport()
    }
  } catch (error) {
    logger.error('mcp-startup', 'Failed to start MCP server', error as Error, {
      errorType: (error as Error)?.constructor?.name,
      stack: (error as Error)?.stack,
    })
    process.exit(1)
  }
}

// Run main function
main().catch((error) => {
  logger.error('mcp-startup', 'Fatal error during startup', error as Error)
  process.exit(1)
})

export { createMCPServer, MCPServerImpl } from './server/mcpServer'
export type { GenerateImageParams, MCPServerConfig } from 'src/shared/types/mcp'
export type { GenerationResult } from 'src/core/providers'
