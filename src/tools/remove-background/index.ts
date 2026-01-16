/**
 * Remove Background Tool
 *
 * This module contains the tool definition exports for remove_background.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/remove-background
 */

// Export schema and types for use by other modules
export {
  removeBackgroundSchema,
  PERFORMANCE_GUARDS,
  type RemoveBackgroundInput,
  type RemoveBackgroundRawInput,
} from './schema'

// Export handler and dependencies for external use
export {
  handleRemoveBackground,
  createDefaultDeps,
  type RemoveBackgroundDeps,
} from './handler'

// Export tool-specific types
export type { AlphaVerificationResult, PerformanceGuards, ValidatedInput } from './types'
