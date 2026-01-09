/**
 * Security module types
 */

import type { Result } from '../result-types'
import type { SecurityError } from '../result-types'

/**
 * Security configuration
 */
export interface SecurityConfig {
  allowedBasePaths?: string[]
  imageOutputDir?: string
}

/**
 * Result of path validation
 */
export type PathValidationResult = Result<string, SecurityError>
