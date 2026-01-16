/**
 * File Manager Module - Type Definitions
 *
 * Contains type definitions for file management operations.
 * Part of Layer 1 (Core) - depends only on shared/ layer.
 */

import type { OutputFormat } from 'src/core/image-processor'
import type { Result } from 'src/shared/result-types'
import type {
  FileOperationError,
  InputValidationError,
  SecurityError,
} from 'src/shared/result-types'
import type { SecurityManager } from 'src/shared/security'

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
 * Constants for file naming and buffer limits
 */
export const FILE_MANAGER_CONSTANTS = {
  MAX_INLINE_SIZE: 100 * 1024, // 100KB - for inline base64 in response
  MAX_BUFFER_SIZE: 10 * 1024 * 1024, // 10MB - maximum image buffer
  DEFAULT_TIMEOUT_MS: 30000, // 30 seconds
  WINDOWS_RESERVED_NAMES: new Set([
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
  ]),
} as const
