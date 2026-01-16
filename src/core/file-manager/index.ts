/**
 * File Manager Module - Public Exports
 *
 * Re-exports all public API from the file manager module.
 * Part of Layer 1 (Core) - depends only on shared/ layer.
 *
 * NO LOGIC IN THIS FILE - exports only
 */

// Types (interfaces and type aliases)
export type {
  SaveImageOptions,
  SaveImageResult,
  FileManagerConfig,
  FileManager,
} from './types'

// Constants
export { FILE_MANAGER_CONSTANTS } from './types'

// Factory function
export { createFileManager } from './file-manager'
