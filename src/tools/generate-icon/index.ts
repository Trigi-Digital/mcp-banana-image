/**
 * Generate Icon Tool
 *
 * This module contains the tool definition exports for generate_icon.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/generate-icon
 */

// Export schema and types for use by other modules
export {
  generateIconSchema,
  type GenerateIconInput,
  type GenerateIconRawInput,
} from './schema'
export { ICON_PURPOSES, ICON_STYLES, ICON_SIZES } from './schema'

// Export handler and dependencies
export {
  handleGenerateIcon,
  createDefaultDeps,
  type GenerateIconDeps,
} from './handler'

// Export tool-specific types
export type { IconPurpose, IconStyle, IconSize } from './types'
