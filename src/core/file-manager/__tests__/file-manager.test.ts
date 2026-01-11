/**
 * Test suite for FileManager
 * Tests file operations including saving images, security validations,
 * atomic writes, and directory management
 */

import { promises as fs } from 'node:fs'
import * as path from 'node:path'
import { FILE_MANAGER_CONSTANTS, type FileManager, createFileManager } from 'src/core/file-manager'
import { FileOperationError, InputValidationError, SecurityError } from 'src/shared/result-types'
import { createSecurityManager } from 'src/shared/security/index'

describe('FileManager', () => {
  let fileManager: FileManager
  const testOutputDir = path.join(process.cwd(), 'tmp', 'test-output')
  const testImageData = Buffer.from('fake-image-data')

  beforeEach(() => {
    vi.resetAllMocks()
    fileManager = createFileManager()
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    // Clean up test files
    try {
      await fs.rm(testOutputDir, { recursive: true })
    } catch {
      // Ignore cleanup errors
    }
  })

  describe('saveImage', () => {
    it('should save image buffer to specified path', async () => {
      const outputPath = path.join(testOutputDir, 'test-image.png')

      const result = await fileManager.saveImage(testImageData, {
        outputPath,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.filePath).toContain('test-image.png')
        expect(result.data.fileUri).toMatch(/^file:\/\//)
        expect(result.data.bytesWritten).toBe(testImageData.length)
        // Verify file was actually created
        const savedData = await fs.readFile(result.data.filePath)
        expect(savedData).toEqual(testImageData)
      }
    })

    it('should generate unique filename when not specified', async () => {
      const result = await fileManager.saveImage(testImageData, {
        outputPath: testOutputDir,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.filePath).toMatch(/image_\d+_[a-f0-9]+\.png/)
      }
    })

    it('should save with custom filename when provided', async () => {
      const result = await fileManager.saveImage(testImageData, {
        outputPath: testOutputDir,
        filename: 'custom-name.png',
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.filePath).toContain('custom-name.png')
      }
    })

    it('should create output directory if it does not exist', async () => {
      const nestedPath = path.join(testOutputDir, 'nested', 'deep', 'test-image.png')

      const result = await fileManager.saveImage(testImageData, {
        outputPath: nestedPath,
        createDirectory: true,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.filePath).toContain('test-image.png')
        // Verify file and directories were created
        const savedData = await fs.readFile(result.data.filePath)
        expect(savedData).toEqual(testImageData)
      }
    })

    it('should return file:// URI for saved image', async () => {
      const outputPath = path.join(testOutputDir, 'test-uri.png')

      const result = await fileManager.saveImage(testImageData, {
        outputPath,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.fileUri).toMatch(/^file:\/\//)
        expect(result.data.fileUri).toContain('test-uri.png')
      }
    })

    it('should validate path via SecurityManager', async () => {
      const result = await fileManager.saveImage(testImageData, {
        outputPath: '../../../etc/passwd',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(SecurityError)
        expect(result.error.message).toContain('traversal')
      }
    })

    it('should reject filenames with null bytes', async () => {
      const result = await fileManager.saveImage(testImageData, {
        outputPath: testOutputDir,
        filename: 'test\x00.png',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(SecurityError)
        expect(result.error.message).toContain('null bytes')
      }
    })

    it('should reject Windows reserved names', async () => {
      const result = await fileManager.saveImage(testImageData, {
        outputPath: testOutputDir,
        filename: 'CON.png',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(SecurityError)
        expect(result.error.message).toContain('reserved name')
        expect(result.error.message).toContain('CON')
      }
    })

    it('should reject filenames with invalid characters', async () => {
      const result = await fileManager.saveImage(testImageData, {
        outputPath: testOutputDir,
        filename: 'test<file>.png',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(SecurityError)
        expect(result.error.message).toContain('invalid characters')
      }
    })

    it('should reject symbolic links', async () => {
      // Create a symlink for testing (if on a system that supports it)
      const realFile = path.join(testOutputDir, 'real-file.txt')
      const symlinkPath = path.join(testOutputDir, 'symlink.png')

      try {
        await fs.mkdir(testOutputDir, { recursive: true })
        await fs.writeFile(realFile, 'test')
        await fs.symlink(realFile, symlinkPath)

        const result = await fileManager.saveImage(testImageData, {
          outputPath: symlinkPath,
        })

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error).toBeInstanceOf(SecurityError)
          expect(result.error.message).toContain('symbolic links')
        }
      } catch (e) {
        // Skip test on systems that don't support symlinks (e.g., Windows without admin)
        const error = e as NodeJS.ErrnoException
        if (error.code === 'EPERM' || error.code === 'ENOTSUP') {
          console.log('Skipping symlink test - not supported on this system')
          return
        }
        throw e
      }
    })

    it('should reject buffers exceeding MAX_BUFFER_SIZE', async () => {
      const largeBuffer = Buffer.alloc(11 * 1024 * 1024) // 11MB

      const result = await fileManager.saveImage(largeBuffer, {
        outputPath: path.join(testOutputDir, 'large.png'),
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(InputValidationError)
        expect(result.error.message).toContain('exceeds')
        expect(result.error.message).toContain('10MB')
      }
    })

    it('should reject empty buffers', async () => {
      const emptyBuffer = Buffer.alloc(0)

      const result = await fileManager.saveImage(emptyBuffer, {
        outputPath: path.join(testOutputDir, 'empty.png'),
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(InputValidationError)
        expect(result.error.message).toContain('empty buffer')
      }
    })

    it('should use atomic write pattern (temp file + rename)', async () => {
      const writeFileSpy = vi.spyOn(fs, 'writeFile')
      const renameSpy = vi.spyOn(fs, 'rename')

      const outputPath = path.join(testOutputDir, 'atomic-test.png')
      await fileManager.saveImage(testImageData, {
        outputPath,
      })

      // Should write to temp file first
      expect(writeFileSpy).toHaveBeenCalledWith(
        expect.stringContaining('.tmp.'),
        expect.any(Buffer)
      )
      // Then rename to final path
      expect(renameSpy).toHaveBeenCalled()
    })

    it('should verify write size matches buffer size', async () => {
      const outputPath = path.join(testOutputDir, 'verify-size.png')

      const result = await fileManager.saveImage(testImageData, {
        outputPath,
      })

      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.bytesWritten).toBe(testImageData.length)

        // Verify actual file size
        const stats = await fs.stat(result.data.filePath)
        expect(stats.size).toBe(testImageData.length)
      }
    })

    it('should work with custom SecurityManager', async () => {
      const customSecurityManager = createSecurityManager({
        allowedBasePaths: [testOutputDir],
      })
      const customFileManager = createFileManager({
        securityManager: customSecurityManager,
      })

      const result = await customFileManager.saveImage(testImageData, {
        outputPath: path.join(testOutputDir, 'custom-security.png'),
      })

      expect(result.success).toBe(true)
    })
  })

  describe('generateUniqueFilename', () => {
    it('should generate unique filename with timestamp and hex', () => {
      const filename = fileManager.generateUniqueFilename()

      expect(filename).toMatch(/^image_\d+_[a-f0-9]{8}\.png$/)
    })

    it('should use custom prefix', () => {
      const filename = fileManager.generateUniqueFilename('photo')

      expect(filename).toMatch(/^photo_\d+_[a-f0-9]{8}\.png$/)
    })

    it('should use custom extension', () => {
      const filename = fileManager.generateUniqueFilename('image', 'jpg')

      expect(filename).toMatch(/^image_\d+_[a-f0-9]{8}\.jpg$/)
    })

    it('should generate different filenames on consecutive calls', () => {
      const filename1 = fileManager.generateUniqueFilename()
      const filename2 = fileManager.generateUniqueFilename()

      expect(filename1).not.toBe(filename2)
    })
  })

  describe('generateFileName (legacy)', () => {
    it('should generate timestamp-based filename with correct format', () => {
      const fileName = fileManager.generateFileName()

      expect(fileName).toMatch(/^image_\d+_[a-f0-9]{8}\.png$/)
    })

    it('should use correct extension for different formats', () => {
      const pngFile = fileManager.generateFileName('png')
      const jpgFile = fileManager.generateFileName('jpeg')
      const webpFile = fileManager.generateFileName('webp')

      expect(pngFile).toContain('.png')
      expect(jpgFile).toContain('.jpg')
      expect(webpFile).toContain('.webp')
    })
  })

  describe('ensureDirectoryExists', () => {
    it('should create directory successfully if it does not exist', async () => {
      const newDirPath = path.join(testOutputDir, 'new-directory')

      const result = await fileManager.ensureDirectoryExists(newDirPath)

      expect(result.success).toBe(true)
      const stats = await fs.stat(newDirPath)
      expect(stats.isDirectory()).toBe(true)
    })

    it('should succeed if directory already exists', async () => {
      await fs.mkdir(testOutputDir, { recursive: true })

      const result = await fileManager.ensureDirectoryExists(testOutputDir)

      expect(result.success).toBe(true)
    })

    it('should create nested directories recursively', async () => {
      const nestedPath = path.join(testOutputDir, 'level1', 'level2', 'level3')

      const result = await fileManager.ensureDirectoryExists(nestedPath)

      expect(result.success).toBe(true)
      const stats = await fs.stat(nestedPath)
      expect(stats.isDirectory()).toBe(true)
    })
  })

  describe('buildFileUri', () => {
    it('should build correct file:// URI from path', () => {
      const filePath = path.join(testOutputDir, 'test.png')
      const uri = fileManager.buildFileUri(filePath)

      expect(uri).toMatch(/^file:\/\//)
      expect(uri).toContain('test.png')
    })

    it('should handle absolute paths correctly', () => {
      // Use a mock absolute path
      const absolutePath =
        process.platform === 'win32' ? 'C:\\images\\photo.png' : '/var/images/photo.png'

      const uri = fileManager.buildFileUri(absolutePath)

      expect(uri).toMatch(/^file:\/\//)
      expect(uri).toContain('photo.png')
    })

    it('should convert relative paths to absolute', () => {
      const relativePath = './output/test.png'
      const uri = fileManager.buildFileUri(relativePath)

      expect(uri).toMatch(/^file:\/\//)
      // Should be converted to absolute path
      expect(uri).not.toContain('./')
    })
  })

  describe('shouldInlineBase64', () => {
    it('should return true for small buffers (< 100KB)', () => {
      const smallBuffer = Buffer.alloc(50 * 1024) // 50KB

      expect(fileManager.shouldInlineBase64(smallBuffer)).toBe(true)
    })

    it('should return true for buffers exactly at MAX_INLINE_SIZE', () => {
      const exactBuffer = Buffer.alloc(FILE_MANAGER_CONSTANTS.MAX_INLINE_SIZE)

      expect(fileManager.shouldInlineBase64(exactBuffer)).toBe(true)
    })

    it('should return false for large buffers (> 100KB)', () => {
      const largeBuffer = Buffer.alloc(200 * 1024) // 200KB

      expect(fileManager.shouldInlineBase64(largeBuffer)).toBe(false)
    })
  })

  describe('FILE_MANAGER_CONSTANTS', () => {
    it('should have correct MAX_INLINE_SIZE value', () => {
      expect(FILE_MANAGER_CONSTANTS.MAX_INLINE_SIZE).toBe(100 * 1024)
    })

    it('should have correct MAX_BUFFER_SIZE value', () => {
      expect(FILE_MANAGER_CONSTANTS.MAX_BUFFER_SIZE).toBe(10 * 1024 * 1024)
    })

    it('should have correct DEFAULT_TIMEOUT_MS value', () => {
      expect(FILE_MANAGER_CONSTANTS.DEFAULT_TIMEOUT_MS).toBe(30000)
    })

    it('should have Windows reserved names defined', () => {
      expect(FILE_MANAGER_CONSTANTS.WINDOWS_RESERVED_NAMES.has('CON')).toBe(true)
      expect(FILE_MANAGER_CONSTANTS.WINDOWS_RESERVED_NAMES.has('NUL')).toBe(true)
      expect(FILE_MANAGER_CONSTANTS.WINDOWS_RESERVED_NAMES.has('COM1')).toBe(true)
      expect(FILE_MANAGER_CONSTANTS.WINDOWS_RESERVED_NAMES.has('LPT1')).toBe(true)
    })
  })

  describe('Disk space check', () => {
    it('should check disk space for large files (> MAX_INLINE_SIZE)', async () => {
      // Create a buffer larger than MAX_INLINE_SIZE (100KB) to trigger disk space check
      const largeBuffer = Buffer.alloc(150 * 1024) // 150KB
      const outputPath = path.join(testOutputDir, 'large-disk-check.png')

      const result = await fileManager.saveImage(largeBuffer, {
        outputPath,
      })

      // Should succeed (disk space check passes on normal systems)
      expect(result.success).toBe(true)
    })

    it('should skip disk space check for small files (<= MAX_INLINE_SIZE)', async () => {
      // Small buffer doesn't trigger disk space check
      const smallBuffer = Buffer.alloc(50 * 1024) // 50KB
      const outputPath = path.join(testOutputDir, 'small-no-disk-check.png')

      const result = await fileManager.saveImage(smallBuffer, {
        outputPath,
      })

      expect(result.success).toBe(true)
    })
  })

  describe('Security validations', () => {
    it('should block URL paths (SSRF prevention)', async () => {
      const result = await fileManager.saveImage(testImageData, {
        outputPath: 'https://malicious.com/image.png',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(SecurityError)
        expect(result.error.message).toContain('URL')
      }
    })

    it('should block path traversal attempts', async () => {
      // Use raw path with .. to trigger SecurityManager validation
      // path.join() resolves the path, so we use direct string
      const result = await fileManager.saveImage(testImageData, {
        outputPath: '../../../etc/passwd.png',
      })

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error).toBeInstanceOf(SecurityError)
        expect(result.error.message).toContain('traversal')
      }
    })

    it('should block all Windows reserved names', async () => {
      const reservedNames = ['CON', 'PRN', 'AUX', 'NUL', 'COM1', 'LPT1']

      for (const name of reservedNames) {
        const result = await fileManager.saveImage(testImageData, {
          outputPath: testOutputDir,
          filename: `${name}.png`,
        })

        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error).toBeInstanceOf(SecurityError)
          expect(result.error.message).toContain('reserved name')
        }
      }
    })
  })
})
