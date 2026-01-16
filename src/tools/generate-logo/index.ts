/**
 * Generate Logo Tool
 *
 * This module contains the tool definition exports for generate_logo.
 * Handler implementation is in handler.ts following ADR-002 tool organization.
 *
 * Architecture Note:
 * - Schema and types are defined in schema.ts for tool registration
 * - Handler is in handler.ts with dependency injection pattern
 * - Handler is registered to tool registry via registerToolHandler()
 *
 * @module tools/generate-logo
 */

// Export schema and types for use by other modules
export {
  generateLogoSchema,
  type GenerateLogoInput,
  type GenerateLogoRawInput,
} from './schema'
export { LOGO_STYLES, LOGO_ASPECT_RATIOS, NAMED_COLORS } from './schema'

// Export handler and dependencies
export {
  handleGenerateLogo,
  createDefaultDeps,
  type GenerateLogoDeps,
} from './handler'

// Export tool-specific types
export type {
  LogoStyle,
  LogoAspectRatio,
  NamedColor,
  ColorValue,
  LogoGenerationResult,
} from './types'
