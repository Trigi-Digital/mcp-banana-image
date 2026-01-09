/**
 * Logger utility for structured logging with sensitive data filtering
 * Provides consistent logging format across the application
 */

import * as crypto from 'node:crypto'
import { sanitizeMetadata, sanitizeString } from './redaction'
import type { LogLevel, StructuredLogEntry } from './types'

/**
 * Logger class for structured logging with sensitive data protection
 */
export class Logger {
  private currentCorrelationId: string
  private readonly sessionId: string

  constructor() {
    this.sessionId = this.generateId()
    this.currentCorrelationId = this.generateId()
  }

  /**
   * Log a debug message (only in development mode)
   * @param context Context or module where the log originates
   * @param message Log message
   * @param metadata Optional metadata object
   */
  debug(context: string, message: string, metadata?: Record<string, unknown>): void {
    if (process.env['NODE_ENV'] === 'production') return
    this.writeLog('debug', context, message, metadata)
  }

  /**
   * Log an info message
   * @param context Context or module where the log originates
   * @param message Log message
   * @param metadata Optional metadata object
   */
  info(context: string, message: string, metadata?: Record<string, unknown>): void {
    this.writeLog('info', context, message, metadata)
  }

  /**
   * Log a warning message
   * @param context Context or module where the log originates
   * @param message Log message
   * @param metadata Optional metadata object
   */
  warn(context: string, message: string, metadata?: Record<string, unknown>): void {
    this.writeLog('warn', context, message, metadata)
  }

  /**
   * Log an error message
   * @param context Context or module where the log originates
   * @param message Log message
   * @param error Optional error object
   * @param metadata Optional metadata object
   */
  error(context: string, message: string, error?: Error, metadata?: Record<string, unknown>): void {
    const enhancedMetadata = {
      ...metadata,
      ...(error && {
        errorName: error.name,
        errorMessage: sanitizeString(error.message),
        errorStack: process.env['NODE_ENV'] !== 'production' ? error.stack : undefined,
      }),
    }
    this.writeLog('error', context, message, enhancedMetadata)
  }

  /**
   * Set a new correlation ID for request tracing
   * @param correlationId Optional correlation ID to set
   * @returns The correlation ID that was set
   */
  setCorrelationId(correlationId?: string): string {
    this.currentCorrelationId = correlationId || this.generateId()
    return this.currentCorrelationId
  }

  /**
   * Get the current correlation ID
   * @returns Current correlation ID
   */
  getCorrelationId(): string {
    return this.currentCorrelationId
  }

  /**
   * Get the session ID
   * @returns Session ID
   */
  getSessionId(): string {
    return this.sessionId
  }

  /**
   * Core log writing method with structured format
   */
  private writeLog(
    level: LogLevel,
    context: string,
    message: string,
    metadata?: Record<string, unknown>
  ): void {
    const logEntry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      context,
      message: sanitizeString(message),
      correlationId: this.currentCorrelationId,
      sessionId: this.sessionId,
      ...(metadata && { metadata: sanitizeMetadata(metadata) }),
    }

    // JSON format structured log output
    const logOutput = JSON.stringify(logEntry)

    // For MCP servers, ALL logs must go to stderr
    // stdout is reserved for JSON-RPC messages only
    console.error(logOutput)
  }

  /**
   * Generate unique ID for trace/session tracking
   */
  private generateId(): string {
    return crypto.randomUUID().substring(0, 8)
  }
}

/**
 * Factory function to create a new Logger instance
 * @returns New Logger instance
 */
export function createLogger(): Logger {
  return new Logger()
}
