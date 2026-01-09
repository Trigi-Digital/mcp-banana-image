/**
 * File Manager for handling image file operations
 * Provides functionality for saving images and managing directories with security validations
 */

import * as crypto from 'node:crypto'
import { promises as fs, mkdirSync, statfsSync } from 'node:fs'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import { type Logger, createLogger } from 'src/shared/logger/index'
import type { Result } from 'src/shared/result-types'
import {
  Err,
  FileOperationError,
  InputValidationError,
  Ok,
  SecurityError,
} from 'src/shared/result-types'
import { type SecurityManager, createSecurityManager } from 'src/shared/security/index'
import { FORMAT_EXTENSIONS, type OutputFormat } from './imageProcessor'

// Constants for file naming and buffer limits
const FILE_NAME_PREFIX = 'image' as const
const MAX_INLINE_SIZE = 100 * 1024 // 100KB - for inline base64 in response
const MAX_BUFFER_SIZE = 10 * 1024 * 1024 // 10MB - maximum image buffer
const DEFAULT_TIMEOUT_MS = 30000 // 30 seconds

// Windows reserved names that cannot be used as filenames
const WINDOWS_RESERVED_NAMES = new Set([
  'CON',
  'PRN',
  'AUX',
  'NUL',
  'COM1',
  'COM2',
  'COM3',
  'COM4',
  'COM5',
  'COM6',
  'COM7',
  'COM8',
  'COM9',
  'LPT1',
  'LPT2',
  'LPT3',
  'LPT4',
  'LPT5',
  'LPT6',
  'LPT7',
  'LPT8',
  'LPT9',
])

const ERROR_MESSAGES = {
  SAVE_FAILED: 'Save image failed',
  DIRECTORY_CREATION_FAILED: 'Directory creation failed',
  PERMISSION_SUGGESTION: 'Check output directory permissions and disk space',
  PATH_SUGGESTION: 'Check directory path validity and write permissions',
  SYMLINK_DETECTED:
    'Path validation failed: symbolic links not allowed. Use direct file paths only',
  BUFFER_EMPTY: 'Buffer validation failed: empty buffer. Ensure image data is valid',
  BUFFER_TOO_LARGE:
    'Buffer validation failed: size exceeds 10MB limit. Use smaller images or resize before processing',
  WRITE_SIZE_MISMATCH: 'Save image failed: written size mismatch. Retry the operation',
} as const

/**
 * Options for saving images
 */
export interface SaveImageOptions {
  outputPath: string
  filename?: string
  createDirectory?: boolean
  overwrite?: boolean
  timeoutMs?: number
}

/**
 * Result of a successful image save operation
 */
export interface SaveImageResult {
  filePath: string
  fileUri: string
  bytesWritten: number
}

/**
 * Configuration for FileManager
 */
export interface FileManagerConfig {
  securityManager?: SecurityManager
  maxBufferSize?: number
  defaultTimeoutMs?: number
}

/**
 * Interface for file management operations
 */
export interface FileManager {
  saveImage(
    buffer: Buffer,
    options: SaveImageOptions
  ): Promise<Result<SaveImageResult, FileOperationError | SecurityError | InputValidationError>>
  generateUniqueFilename(prefix?: string, extension?: string): string
  ensureDirectoryExists(dirPath: string): Promise<Result<void, FileOperationError>>
  buildFileUri(filePath: string): string
  shouldInlineBase64(buffer: Buffer): boolean
  generateFileName(format?: OutputFormat): string
}

/**
 * FileManager implementation with security validations
 */
class FileManagerImpl implements FileManager {
  private readonly securityManager: SecurityManager
  private readonly maxBufferSize: number
  private readonly defaultTimeoutMs: number
  private readonly logger: Logger

  private constructor(config: FileManagerConfig = {}) {
    this.securityManager = config.securityManager ?? createSecurityManager()
    this.maxBufferSize = config.maxBufferSize ?? MAX_BUFFER_SIZE
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS
    this.logger = createLogger()
  }

  /**
   * Factory method to create a new FileManager instance
   */
  static create(config?: FileManagerConfig): FileManager {
    return new FileManagerImpl(config)
  }

  /**
   * Validates buffer size constraints
   */
  private validateBufferSize(buffer: Buffer): Result<void, InputValidationError> {
    if (buffer.length === 0) {
      return Err(
        new InputValidationError(
          ERROR_MESSAGES.BUFFER_EMPTY,
          'Provide valid image data with content'
        )
      )
    }

    if (buffer.length > this.maxBufferSize) {
      return Err(
        new InputValidationError(
          `${ERROR_MESSAGES.BUFFER_TOO_LARGE.replace('10MB', `${Math.floor(this.maxBufferSize / 1024 / 1024)}MB`)}`,
          'Use smaller images or resize before processing'
        )
      )
    }

    return Ok(undefined)
  }

  /**
   * Validates filename for security issues (null bytes, reserved names, invalid chars)
   */
  private validateFilename(filename: string): Result<string, SecurityError> {
    // Block null bytes
    if (filename.includes('\0')) {
      return Err(
        new SecurityError(
          'Filename validation failed: null bytes detected. Use alphanumeric characters only.'
        )
      )
    }

    // Block Windows reserved names
    const baseName = path.parse(filename).name.toUpperCase()
    if (WINDOWS_RESERVED_NAMES.has(baseName)) {
      return Err(
        new SecurityError(
          `Filename validation failed: "${baseName}" is a reserved name. Choose a different filename.`
        )
      )
    }

    // Block invalid characters (control chars and Windows-restricted chars)
    // biome-ignore lint/suspicious/noControlCharactersInRegex: Intentionally blocking control characters for security
    const invalidChars = /[<>:"|?*\x00-\x1f]/
    if (invalidChars.test(filename)) {
      return Err(
        new SecurityError(
          'Filename validation failed: invalid characters detected. Use alphanumeric, dash, underscore only.'
        )
      )
    }

    return Ok(filename)
  }

  /**
   * Detects if a path is a symbolic link
   */
  private async detectSymlink(filePath: string): Promise<Result<void, SecurityError>> {
    try {
      const stats = await fs.lstat(filePath)
      if (stats.isSymbolicLink()) {
        return Err(new SecurityError(ERROR_MESSAGES.SYMLINK_DETECTED))
      }
      return Ok(undefined)
    } catch (error) {
      // File doesn't exist yet - OK
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return Ok(undefined)
      }
      return Err(
        new SecurityError(
          `Path validation failed: ${(error as Error).message}. Check file permissions.`
        )
      )
    }
  }

  /**
   * Checks if there is sufficient disk space for the write operation
   * Uses synchronous statfsSync to avoid additional async complexity
   * Returns success with warning log if statfs is not supported (cross-platform)
   */
  private checkDiskSpace(dirPath: string, requiredBytes: number): Result<void, FileOperationError> {
    try {
      const stats = statfsSync(dirPath)
      const availableBytes = stats.bavail * stats.bsize

      // Require 2x buffer for safety margin (temp file + final file)
      const requiredWithMargin = requiredBytes * 2
      if (availableBytes < requiredWithMargin) {
        const availableMB = Math.floor(availableBytes / 1024 / 1024)
        const requiredMB = Math.floor(requiredWithMargin / 1024 / 1024)
        return Err(
          new FileOperationError(
            `Disk space check failed: only ${availableMB}MB available, need ${requiredMB}MB. Free up disk space.`
          )
        )
      }

      this.logger.debug('FileManager', 'Disk space check passed', {
        availableBytes,
        requiredBytes: requiredWithMargin,
      })

      return Ok(undefined)
    } catch (error) {
      // Log warning but don't fail - some systems don't support statfs
      this.logger.warn('FileManager', 'Disk space check skipped', {
        error: (error as Error).message,
        dirPath,
      })
      return Ok(undefined)
    }
  }

  /**
   * Performs atomic write operation using temp file + rename pattern
   */
  private async atomicWrite(
    filePath: string,
    buffer: Buffer
  ): Promise<Result<void, FileOperationError>> {
    const tempPath = `${filePath}.tmp.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`

    try {
      // Write to temporary file
      await fs.writeFile(tempPath, buffer)

      // Verify written size matches buffer
      const stats = await fs.stat(tempPath)
      if (stats.size !== buffer.length) {
        await fs.unlink(tempPath).catch(() => {})
        return Err(new FileOperationError(ERROR_MESSAGES.WRITE_SIZE_MISMATCH))
      }

      // Atomic rename (overwrites existing)
      await fs.rename(tempPath, filePath)
      return Ok(undefined)
    } catch (error) {
      // Cleanup temp file on failure
      await fs.unlink(tempPath).catch(() => {})
      return Err(
        new FileOperationError(
          `${ERROR_MESSAGES.SAVE_FAILED}: ${(error as Error).message}. Check disk space and permissions.`
        )
      )
    }
  }

  /**
   * Wraps an operation with a timeout
   */
  private async withTimeout<T>(
    operation: Promise<T>,
    timeoutMs: number,
    operationName: string
  ): Promise<Result<T, FileOperationError>> {
    let timeoutId: NodeJS.Timeout | undefined

    const timeout = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(
          new FileOperationError(
            `${operationName} failed: operation timed out after ${timeoutMs}ms. Check system resources or increase timeout.`
          )
        )
      }, timeoutMs)
    })

    try {
      const result = await Promise.race([operation, timeout])
      if (timeoutId) clearTimeout(timeoutId)
      return Ok(result)
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId)
      if (error instanceof FileOperationError) {
        return Err(error)
      }
      return Err(
        new FileOperationError(
          `${operationName} failed: ${(error as Error).message}. Check system resources.`
        )
      )
    }
  }

  /**
   * Saves image data to the specified file path with security validations
   */
  async saveImage(
    buffer: Buffer,
    options: SaveImageOptions
  ): Promise<Result<SaveImageResult, FileOperationError | SecurityError | InputValidationError>> {
    // Validate buffer size
    const bufferValidation = this.validateBufferSize(buffer)
    if (!bufferValidation.success) {
      return Err(bufferValidation.error)
    }

    // Determine the final file path
    let filePath: string
    if (options.filename) {
      // Validate custom filename
      const filenameValidation = this.validateFilename(options.filename)
      if (!filenameValidation.success) {
        return Err(filenameValidation.error)
      }
      filePath = path.join(options.outputPath, options.filename)
    } else {
      // Check if outputPath is a directory or file
      const ext = path.extname(options.outputPath)
      if (ext) {
        // outputPath includes filename
        filePath = options.outputPath
        // Validate the filename portion
        const filename = path.basename(options.outputPath)
        const filenameValidation = this.validateFilename(filename)
        if (!filenameValidation.success) {
          return Err(filenameValidation.error)
        }
      } else {
        // outputPath is a directory, generate unique filename
        const generatedFilename = this.generateUniqueFilename()
        filePath = path.join(options.outputPath, generatedFilename)
      }
    }

    // Validate path via SecurityManager
    const pathValidation = this.securityManager.validatePath(filePath)
    if (!pathValidation.success) {
      return Err(pathValidation.error)
    }
    const safePath = pathValidation.data

    // Check for symlinks
    const symlinkCheck = await this.detectSymlink(safePath)
    if (!symlinkCheck.success) {
      return Err(symlinkCheck.error)
    }

    // Ensure directory exists
    const directory = path.dirname(safePath)
    if (options.createDirectory !== false) {
      const dirResult = await this.ensureDirectoryExists(directory)
      if (!dirResult.success) {
        return Err(dirResult.error)
      }
    }

    // Check disk space before write (only for larger files)
    if (buffer.length > MAX_INLINE_SIZE) {
      const diskSpaceResult = this.checkDiskSpace(directory, buffer.length)
      if (!diskSpaceResult.success) {
        return Err(diskSpaceResult.error)
      }
    }

    this.logger.debug('FileManager', 'Starting image save operation', {
      filePath: safePath,
      bufferSize: buffer.length,
      timeoutMs: options.timeoutMs ?? this.defaultTimeoutMs,
    })

    // Perform atomic write with timeout
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs
    const writeOperation = this.atomicWrite(safePath, buffer)
    const writeResult = await this.withTimeout(writeOperation, timeoutMs, 'Save image')

    if (!writeResult.success) {
      return Err(writeResult.error)
    }

    const atomicResult = writeResult.data
    if (!atomicResult.success) {
      return Err(atomicResult.error)
    }

    this.logger.info('FileManager', 'Image saved successfully', {
      filePath: safePath,
      bytesWritten: buffer.length,
    })

    return Ok({
      filePath: safePath,
      fileUri: this.buildFileUri(safePath),
      bytesWritten: buffer.length,
    })
  }

  /**
   * Generates a unique filename using crypto for randomness
   */
  generateUniqueFilename(prefix = FILE_NAME_PREFIX, extension = 'png'): string {
    const timestamp = Date.now()
    const random = crypto.randomBytes(4).toString('hex')
    return `${prefix}_${timestamp}_${random}.${extension}`
  }

  /**
   * Legacy method for compatibility - uses crypto for better randomness
   */
  generateFileName(format: OutputFormat = 'png'): string {
    const extension = FORMAT_EXTENSIONS[format]
    return this.generateUniqueFilename(FILE_NAME_PREFIX, extension.replace('.', ''))
  }

  /**
   * Ensures that the specified directory exists, creating it if necessary
   */
  async ensureDirectoryExists(dirPath: string): Promise<Result<void, FileOperationError>> {
    try {
      await fs.mkdir(dirPath, { recursive: true })
      return Ok(undefined)
    } catch (error) {
      return Err(
        new FileOperationError(
          `${ERROR_MESSAGES.DIRECTORY_CREATION_FAILED}: ${(error as Error).message}. ` +
            `Ensure you have write permissions to ${dirPath}.`
        )
      )
    }
  }

  /**
   * Builds a file:// URI from an absolute file path
   */
  buildFileUri(filePath: string): string {
    const absolutePath = path.resolve(filePath)
    return pathToFileURL(absolutePath).href
  }

  /**
   * Determines if a buffer should be inlined as base64 or saved to file
   */
  shouldInlineBase64(buffer: Buffer): boolean {
    return buffer.length <= MAX_INLINE_SIZE
  }
}

/**
 * Factory function to create a new FileManager instance
 */
export function createFileManager(config?: FileManagerConfig): FileManager {
  return FileManagerImpl.create(config)
}

// Export constants for testing
export const FILE_MANAGER_CONSTANTS = {
  MAX_INLINE_SIZE,
  MAX_BUFFER_SIZE,
  DEFAULT_TIMEOUT_MS,
  WINDOWS_RESERVED_NAMES,
}

// Re-export legacy function for backward compatibility during refactoring
export function ensureDirectoryExists(dirPath: string): Result<void, FileOperationError> {
  try {
    mkdirSync(dirPath, { recursive: true })
    return Ok(undefined)
  } catch (error) {
    return Err(
      new FileOperationError(
        `${ERROR_MESSAGES.DIRECTORY_CREATION_FAILED}: ${(error as Error).message}`
      )
    )
  }
}
