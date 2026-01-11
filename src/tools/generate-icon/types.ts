/**
 * Generate Icon Tool Types
 *
 * Type definitions specific to the generate_icon tool.
 *
 * @module tools/generate-icon/types
 */

import type { ICON_PURPOSES, ICON_SIZES, ICON_STYLES } from './schema'

/**
 * Icon purpose type
 */
export type IconPurpose = (typeof ICON_PURPOSES)[number]

/**
 * Icon style type
 */
export type IconStyle = (typeof ICON_STYLES)[number]

/**
 * Icon size type (string values: '16', '32', '64', '128', '256', '512')
 */
export type IconSize = (typeof ICON_SIZES)[number]
