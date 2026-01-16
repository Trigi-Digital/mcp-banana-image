/**
 * Security Manager for file path validation and sanitization
 * Provides protection against path traversal, null byte injection, SSRF, and other security threats
 */

import * as os from 'node:os'
import * as path from 'node:path'
import type { Result } from '../result-types'
import { Err, Ok, SecurityError } from '../result-types'
import type { PathValidationResult, SecurityConfig } from './types'

/**
 * Security manager for handling file path validation and sanitization
 */
export class SecurityManager {
  private readonly allowedBasePaths: string[]

  private constructor(config: SecurityConfig = {}) {
    this.allowedBasePaths = config.allowedBasePaths || [
      process.cwd(),
      path.resolve(config.imageOutputDir || process.env['IMAGE_OUTPUT_DIR'] || './output'),
      path.resolve('./temp'),
      path.resolve('./tmp'),
      os.tmpdir(),
    ]
  }

  /**
   * Factory method to create a new SecurityManager instance
   * @param config Optional security configuration
   * @returns New SecurityManager instance
   */
  static create(config?: SecurityConfig): SecurityManager {
    return new SecurityManager(config)
  }

  /**
   * Validate path for security issues
   * @param inputPath File path to validate
   * @returns Result containing validated path or security error
   */
  validatePath(inputPath: string): PathValidationResult {
    // SSRF Prevention - Block URLs in file paths (http, https, file, data schemes)
    if (inputPath.startsWith('http://') || inputPath.startsWith('https://')) {
      return Err(
        new SecurityError(
          'Path validation failed: URLs not allowed. Use a local file path instead.'
        )
      )
    }

    // Block file:// URLs - must use regular file paths
    if (inputPath.startsWith('file://')) {
      return Err(
        new SecurityError(
          'Path validation failed: file:// URLs not allowed. Use a regular file path instead.'
        )
      )
    }

    // Block data: URLs - prevent embedded data bypass
    if (inputPath.startsWith('data:')) {
      return Err(
        new SecurityError(
          'Path validation failed: data: URLs not allowed. Use a local file path instead.'
        )
      )
    }

    // Null byte attack prevention
    if (inputPath.includes('\0')) {
      return Err(
        new SecurityError(
          'Path validation failed: null byte detected. ' +
            'Ensure your request meets security requirements.'
        )
      )
    }

    // Path traversal attack prevention
    if (inputPath.includes('..')) {
      return Err(
        new SecurityError(
          'Path validation failed: traversal sequences detected. ' +
            'Use a direct file path without ".." components.'
        )
      )
    }

    // Resolve and validate absolute path
    const resolvedPath = path.resolve(inputPath)
    const isAllowed = this.allowedBasePaths.some((basePath) =>
      resolvedPath.startsWith(path.resolve(basePath))
    )

    if (!isAllowed) {
      return Err(
        new SecurityError(
          'Path validation failed: path outside allowed directories. ' +
            'Use valid file paths within allowed directories only.'
        )
      )
    }

    return Ok(resolvedPath)
  }

  /**
   * Sanitize and validate file path for security (alias for validatePath)
   * @param inputPath File path to sanitize
   * @returns Result containing sanitized path or security error
   */
  sanitizeFilePath(inputPath: string): PathValidationResult {
    return this.validatePath(inputPath)
  }

  /**
   * Validate image file extension
   * @param filePath File path to validate
   * @returns Result indicating validation success or security error
   */
  validateImageFile(filePath: string): Result<void, SecurityError> {
    const allowedExtensions = ['.png', '.jpg', '.jpeg', '.webp', '.avif']
    const extension = path.extname(filePath).toLowerCase()

    if (!allowedExtensions.includes(extension)) {
      return Err(
        new SecurityError(
          `File validation failed: unsupported extension ${extension}. Use supported file extensions: .png, .jpg, .jpeg, .webp, .avif`
        )
      )
    }

    return Ok(undefined)
  }

  /**
   * Validate directory path for security
   * @param dirPath Directory path to validate
   * @returns Result indicating validation success or security error
   */
  validateDirectoryPath(dirPath: string): Result<void, SecurityError> {
    const pathValidation = this.validatePath(dirPath)
    if (!pathValidation.success) {
      return Err(pathValidation.error)
    }

    return Ok(undefined)
  }

  /**
   * Generate secure temporary file path
   * @param baseName Base name for the temporary file
   * @param extension File extension (with dot)
   * @returns Secure temporary file path
   */
  generateSecureTempPath(baseName: string, extension: string): string {
    const timestamp = Date.now()
    const randomSuffix = Math.random().toString(36).substring(2, 8)
    const secureFilename = `${baseName}-${timestamp}-${randomSuffix}${extension}`

    return path.join(os.tmpdir(), secureFilename)
  }

  /**
   * Check if a path is within allowed directories
   * @param targetPath Path to check
   * @returns True if path is within allowed directories
   */
  isPathAllowed(targetPath: string): boolean {
    const resolvedPath = path.resolve(targetPath)
    return this.allowedBasePaths.some((basePath) => resolvedPath.startsWith(path.resolve(basePath)))
  }

  /**
   * Sanitize filename by removing dangerous characters
   * @param filename Filename to sanitize
   * @returns Sanitized filename
   */
  sanitizeFilename(filename: string): string {
    // Remove null bytes and path separators
    let sanitized = filename.replace(/[\0/\\]/g, '')

    // Remove control characters (ASCII 0-31 and 127)
    sanitized = sanitized
      .split('')
      .filter((char) => {
        const code = char.charCodeAt(0)
        return code > 31 && code !== 127
      })
      .join('')

    // Trim whitespace and dots (to prevent hidden files and relative paths)
    sanitized = sanitized.replace(/^\.+|\.+$/g, '').trim()

    // Ensure filename is not empty after sanitization
    if (sanitized.length === 0) {
      sanitized = `secure-file-${Date.now()}`
    }

    return sanitized
  }
}

/**
 * Factory function to create a new SecurityManager instance
 * @param config Optional security configuration
 * @returns New SecurityManager instance
 */
export function createSecurityManager(config?: SecurityConfig): SecurityManager {
  return SecurityManager.create(config)
}
