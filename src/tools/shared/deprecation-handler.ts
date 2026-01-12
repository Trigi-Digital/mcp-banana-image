/**
 * Deprecation Handler
 *
 * Handles deprecation warnings for tool parameters.
 * Provides logging of deprecated parameter usage with suggested alternatives.
 * Aggregates warnings to prevent log flooding (max 1 log per request).
 *
 * @module tools/shared/deprecation-handler
 */

import { Logger } from 'src/shared/logger'

const logger = new Logger()

/**
 * Configuration for a single deprecated parameter
 */
export interface DeprecationConfig {
  /** The deprecated parameter name */
  oldParam: string
  /** The replacement parameter name */
  newParam: string
  /** Human-readable deprecation message */
  message: string
  /** Version when deprecation was introduced (optional) */
  deprecatedSince?: string
  /** Version when parameter will be removed (optional) */
  removeIn?: string
}

/**
 * Result of deprecation check
 */
export interface DeprecationResult {
  /** Whether any deprecated parameters were found */
  hasDeprecations: boolean
  /** List of deprecated parameters found */
  deprecatedParams: string[]
  /** Aggregated warning message for logging */
  aggregatedMessage: string
}

/**
 * Tool-specific deprecation configurations
 */
export const toolDeprecations: Record<string, DeprecationConfig[]> = {
  generate_image: [
    {
      oldParam: 'compressionLevel',
      newParam: 'quality',
      message: 'compressionLevel is deprecated. Use quality (1-100) instead.',
      deprecatedSince: '1.0.0',
    },
    {
      oldParam: 'format',
      newParam: 'outputFormat',
      message: 'format is deprecated. Use outputFormat instead.',
      deprecatedSince: '1.0.0',
    },
  ],
  generate_image_pro: [
    {
      oldParam: 'compressionLevel',
      newParam: 'quality',
      message: 'compressionLevel is deprecated. Use quality (1-100) instead.',
      deprecatedSince: '1.0.0',
    },
  ],
  edit_image: [],
  convert_image: [
    {
      oldParam: 'compression',
      newParam: 'compressionPreset',
      message: 'compression is deprecated. Use compressionPreset instead.',
      deprecatedSince: '1.0.0',
    },
  ],
  generate_logo: [],
  generate_icon: [],
  generate_product: [],
  generate_social_media: [],
  generate_ugc: [],
  remove_background: [],
  analyze_image: [],
  blend_images: [],
  generate_infographic: [],
  generate_character_set: [],
  style_transfer: [],
}

/**
 * Checks parameters for deprecated usage and logs aggregated warning
 *
 * @param toolName - Name of the tool being invoked
 * @param params - Parameters passed to the tool
 * @param config - Optional custom deprecation config (defaults to toolDeprecations)
 * @returns DeprecationResult with found deprecations
 */
export function checkDeprecations(
  toolName: string,
  params: Record<string, unknown>,
  config?: DeprecationConfig[]
): DeprecationResult {
  const deprecationConfigs = config ?? toolDeprecations[toolName] ?? []

  const foundDeprecations: DeprecationConfig[] = []

  for (const deprecation of deprecationConfigs) {
    if (deprecation.oldParam in params) {
      foundDeprecations.push(deprecation)
    }
  }

  if (foundDeprecations.length === 0) {
    return {
      hasDeprecations: false,
      deprecatedParams: [],
      aggregatedMessage: '',
    }
  }

  // Aggregate all deprecation messages into one log entry
  const deprecatedParams = foundDeprecations.map((d) => d.oldParam)
  const messages = foundDeprecations.map((d) => {
    const sinceInfo = d.deprecatedSince ? ` (deprecated since ${d.deprecatedSince})` : ''
    const removeInfo = d.removeIn ? `. Will be removed in ${d.removeIn}` : ''
    return `${d.oldParam} -> ${d.newParam}: ${d.message}${sinceInfo}${removeInfo}`
  })

  const aggregatedMessage = `Deprecated parameter(s) used: ${messages.join('; ')}`

  // Log aggregated warning (max 1 log per request as per AC6)
  logger.warn('deprecation-handler', aggregatedMessage, {
    tool: toolName,
    deprecatedParams,
    count: foundDeprecations.length,
  })

  return {
    hasDeprecations: true,
    deprecatedParams,
    aggregatedMessage,
  }
}

/**
 * Maps deprecated parameters to their new names in-place
 * This allows backward compatibility while migrating to new parameter names
 *
 * @param toolName - Name of the tool being invoked
 * @param params - Parameters to transform (modified in place)
 * @param config - Optional custom deprecation config
 * @returns The same params object with deprecated params mapped to new names
 */
export function mapDeprecatedParams(
  toolName: string,
  params: Record<string, unknown>,
  config?: DeprecationConfig[]
): Record<string, unknown> {
  const deprecationConfigs = config ?? toolDeprecations[toolName] ?? []

  for (const deprecation of deprecationConfigs) {
    if (deprecation.oldParam in params && !(deprecation.newParam in params)) {
      params[deprecation.newParam] = params[deprecation.oldParam]
      delete params[deprecation.oldParam]
    }
  }

  return params
}

/**
 * Creates a deprecation checker function for a specific tool
 * Useful for creating tool-specific checkers
 *
 * @param toolName - Name of the tool
 * @returns Function that checks deprecations for that tool
 */
export function createDeprecationChecker(
  toolName: string
): (params: Record<string, unknown>) => DeprecationResult {
  return (params: Record<string, unknown>) => checkDeprecations(toolName, params)
}
