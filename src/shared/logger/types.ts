/**
 * Logger module types
 */

/**
 * Log level types
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

/**
 * Structured log entry for consistent formatting
 */
export interface StructuredLogEntry {
  timestamp: string
  level: LogLevel
  context: string
  message: string
  correlationId: string
  sessionId: string
  metadata?: Record<string, unknown>
}
