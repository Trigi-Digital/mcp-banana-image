import { SecurityManager, createSecurityManager } from '../security-manager'

describe('SecurityManager', () => {
  describe('validatePath', () => {
    it('should block path traversal attempts', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.validatePath('../etc/passwd')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.code).toBe('SECURITY_ERROR')
        expect(result.error.message).toContain('traversal')
      }
    })

    it('should block URLs (SSRF prevention)', () => {
      const securityManager = createSecurityManager()

      const httpResult = securityManager.validatePath('http://malicious.com/file')
      const httpsResult = securityManager.validatePath('https://evil.org/path')

      expect(httpResult.success).toBe(false)
      expect(httpsResult.success).toBe(false)
      if (!httpResult.success) {
        expect(httpResult.error.message).toContain('URLs not allowed')
      }
    })

    it('should block null byte attacks', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.validatePath('file.txt\0.jpg')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('null byte')
      }
    })

    it('should allow valid paths within allowed directories', () => {
      const securityManager = createSecurityManager({
        allowedBasePaths: [process.cwd()],
      })

      const result = securityManager.validatePath('./src/index.ts')

      expect(result.success).toBe(true)
    })

    it('should block paths outside allowed directories', () => {
      const securityManager = createSecurityManager({
        allowedBasePaths: ['/safe/dir'],
      })

      const result = securityManager.validatePath('/etc/passwd')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('outside allowed directories')
      }
    })
  })

  describe('sanitizeFilePath', () => {
    it('should be an alias for validatePath', () => {
      const securityManager = createSecurityManager()

      const validateResult = securityManager.validatePath('../test')
      const sanitizeResult = securityManager.sanitizeFilePath('../test')

      expect(validateResult.success).toBe(sanitizeResult.success)
    })
  })

  describe('validateImageFile', () => {
    it('should allow valid image extensions', () => {
      const securityManager = createSecurityManager()

      expect(securityManager.validateImageFile('image.png').success).toBe(true)
      expect(securityManager.validateImageFile('image.jpg').success).toBe(true)
      expect(securityManager.validateImageFile('image.jpeg').success).toBe(true)
      expect(securityManager.validateImageFile('image.webp').success).toBe(true)
      expect(securityManager.validateImageFile('image.avif').success).toBe(true)
    })

    it('should block unsupported extensions', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.validateImageFile('file.exe')

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.message).toContain('unsupported extension')
      }
    })

    it('should be case-insensitive for extensions', () => {
      const securityManager = createSecurityManager()

      expect(securityManager.validateImageFile('image.PNG').success).toBe(true)
      expect(securityManager.validateImageFile('image.JPG').success).toBe(true)
    })
  })

  describe('validateDirectoryPath', () => {
    it('should block path traversal in directories', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.validateDirectoryPath('../secret')

      expect(result.success).toBe(false)
    })

    it('should allow valid directory paths', () => {
      const securityManager = createSecurityManager({
        allowedBasePaths: [process.cwd()],
      })

      const result = securityManager.validateDirectoryPath('./src')

      expect(result.success).toBe(true)
    })
  })

  describe('generateSecureTempPath', () => {
    it('should generate path in system temp directory', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.generateSecureTempPath('test', '.png')

      // Cross-platform: check path contains 'temp' or 'tmp' (handles Windows AppData/Local/Temp and Unix /tmp/)
      const lowerPath = result.toLowerCase()
      expect(lowerPath.includes('temp') || lowerPath.includes('tmp')).toBe(true)
      expect(result).toContain('test')
      expect(result).toContain('.png')
    })

    it('should include timestamp and random suffix', () => {
      const securityManager = createSecurityManager()

      const result1 = securityManager.generateSecureTempPath('file', '.jpg')
      const result2 = securityManager.generateSecureTempPath('file', '.jpg')

      // Different calls should generate different paths
      expect(result1).not.toBe(result2)
    })
  })

  describe('isPathAllowed', () => {
    it('should return true for allowed paths', () => {
      const securityManager = createSecurityManager({
        allowedBasePaths: [process.cwd()],
      })

      expect(securityManager.isPathAllowed('./src')).toBe(true)
    })

    it('should return false for disallowed paths', () => {
      const securityManager = createSecurityManager({
        allowedBasePaths: ['/allowed/only'],
      })

      expect(securityManager.isPathAllowed('/etc/passwd')).toBe(false)
    })
  })

  describe('sanitizeFilename', () => {
    it('should remove null bytes', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.sanitizeFilename('file\0name.txt')

      expect(result).not.toContain('\0')
      expect(result).toBe('filename.txt')
    })

    it('should remove path separators', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.sanitizeFilename('path/to/file.txt')

      expect(result).not.toContain('/')
      expect(result).toBe('pathtofile.txt')
    })

    it('should remove leading dots', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.sanitizeFilename('..hidden')

      expect(result).not.toMatch(/^\./)
    })

    it('should generate fallback name for empty result', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.sanitizeFilename('...')

      expect(result).toContain('secure-file-')
    })

    it('should remove control characters', () => {
      const securityManager = createSecurityManager()

      const result = securityManager.sanitizeFilename('file\x00\x1F\x7Fname.txt')

      expect(result).toBe('filename.txt')
    })
  })
})

describe('createSecurityManager factory', () => {
  it('should create a new SecurityManager instance', () => {
    const securityManager = createSecurityManager()

    expect(securityManager).toBeInstanceOf(SecurityManager)
  })

  it('should accept custom configuration', () => {
    const securityManager = createSecurityManager({
      allowedBasePaths: ['/custom/path'],
    })

    expect(securityManager.isPathAllowed('/custom/path/file.txt')).toBe(true)
    expect(securityManager.isPathAllowed('/other/path')).toBe(false)
  })
})
