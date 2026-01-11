/**
 * Generate Logo Tool Types
 *
 * Type definitions specific to the generate_logo tool.
 *
 * @module tools/generate-logo/types
 */

import type { LOGO_ASPECT_RATIOS, LOGO_STYLES, NAMED_COLORS } from './schema'

/**
 * Logo style type
 */
export type LogoStyle = (typeof LOGO_STYLES)[number]

/**
 * Logo aspect ratio type
 */
export type LogoAspectRatio = (typeof LOGO_ASPECT_RATIOS)[number]

/**
 * Named color type
 */
export type NamedColor = (typeof NAMED_COLORS)[number]

/**
 * Color value (hex code or named color)
 */
export type ColorValue = NamedColor | `#${string}`

/**
 * Logo generation result
 */
export interface LogoGenerationResult {
  /** Base64-encoded image data */
  imageData: Buffer
  /** MIME type of the generated image */
  mimeType: string
  /** Optional design description from the model */
  designDescription?: string
}
