/**
 * Tests for Deprecation Handler
 */

import {
  type DeprecationConfig,
  checkDeprecations,
  createDeprecationChecker,
  mapDeprecatedParams,
  toolDeprecations,
} from '../deprecation-handler'

describe('deprecation-handler', () => {
  describe('checkDeprecations', () => {
    it('should return no deprecations when no deprecated params used', () => {
      const result = checkDeprecations('generate_image', {
        prompt: 'test',
        outputFormat: 'png',
        quality: 80,
      })

      expect(result.hasDeprecations).toBe(false)
      expect(result.deprecatedParams).toHaveLength(0)
      expect(result.aggregatedMessage).toBe('')
    })

    it('should detect single deprecated parameter', () => {
      const result = checkDeprecations('generate_image', {
        prompt: 'test',
        compressionLevel: 5,
      })

      expect(result.hasDeprecations).toBe(true)
      expect(result.deprecatedParams).toContain('compressionLevel')
      expect(result.aggregatedMessage).toContain('compressionLevel')
      expect(result.aggregatedMessage).toContain('quality')
    })

    it('should detect multiple deprecated parameters', () => {
      const result = checkDeprecations('generate_image', {
        prompt: 'test',
        compressionLevel: 5,
        format: 'webp',
      })

      expect(result.hasDeprecations).toBe(true)
      expect(result.deprecatedParams).toHaveLength(2)
      expect(result.deprecatedParams).toContain('compressionLevel')
      expect(result.deprecatedParams).toContain('format')
    })

    it('should aggregate messages for multiple deprecations', () => {
      const result = checkDeprecations('generate_image', {
        prompt: 'test',
        compressionLevel: 5,
        format: 'webp',
      })

      expect(result.aggregatedMessage).toContain('Deprecated parameter(s) used:')
      expect(result.aggregatedMessage).toContain('compressionLevel -> quality')
      expect(result.aggregatedMessage).toContain('format -> outputFormat')
    })

    it('should use custom config when provided', () => {
      const customConfig: DeprecationConfig[] = [
        {
          oldParam: 'oldStyle',
          newParam: 'style',
          message: 'oldStyle is deprecated',
        },
      ]

      const result = checkDeprecations('any_tool', { oldStyle: 'vintage' }, customConfig)

      expect(result.hasDeprecations).toBe(true)
      expect(result.deprecatedParams).toContain('oldStyle')
    })

    it('should return empty for unknown tool without config', () => {
      const result = checkDeprecations('unknown_tool', {
        someParam: 'value',
      })

      expect(result.hasDeprecations).toBe(false)
    })

    it('should include deprecatedSince in message when available', () => {
      const result = checkDeprecations('generate_image', {
        prompt: 'test',
        compressionLevel: 5,
      })

      expect(result.aggregatedMessage).toContain('deprecated since 1.0.0')
    })
  })

  describe('mapDeprecatedParams', () => {
    it('should map deprecated param to new name', () => {
      const params = {
        prompt: 'test',
        compressionLevel: 5,
      }

      const mapped = mapDeprecatedParams('generate_image', params)

      expect(mapped.quality).toBe(5)
      expect(mapped.compressionLevel).toBeUndefined()
      expect(mapped.prompt).toBe('test')
    })

    it('should not override if new param already exists', () => {
      const params = {
        prompt: 'test',
        compressionLevel: 5,
        quality: 80,
      }

      const mapped = mapDeprecatedParams('generate_image', params)

      // quality should remain 80, not be overwritten by compressionLevel
      expect(mapped.quality).toBe(80)
      // compressionLevel should still exist since we didn't map it
      expect(mapped.compressionLevel).toBe(5)
    })

    it('should handle multiple deprecated params', () => {
      const params = {
        prompt: 'test',
        compressionLevel: 5,
        format: 'webp',
      }

      const mapped = mapDeprecatedParams('generate_image', params)

      expect(mapped.quality).toBe(5)
      expect(mapped.outputFormat).toBe('webp')
      expect(mapped.compressionLevel).toBeUndefined()
      expect(mapped.format).toBeUndefined()
    })

    it('should work with custom config', () => {
      const customConfig: DeprecationConfig[] = [
        {
          oldParam: 'oldName',
          newParam: 'newName',
          message: 'Use newName',
        },
      ]

      const params = { oldName: 'value' }
      const mapped = mapDeprecatedParams('any_tool', params, customConfig)

      expect(mapped.newName).toBe('value')
      expect(mapped.oldName).toBeUndefined()
    })
  })

  describe('createDeprecationChecker', () => {
    it('should create checker function for specific tool', () => {
      const checker = createDeprecationChecker('generate_image')

      expect(typeof checker).toBe('function')

      const result = checker({ compressionLevel: 5 })
      expect(result.hasDeprecations).toBe(true)
    })

    it('should scope checker to tool deprecations', () => {
      const generateChecker = createDeprecationChecker('generate_image')
      const convertChecker = createDeprecationChecker('convert_image')

      // format is deprecated in generate_image
      const result1 = generateChecker({ format: 'png' })
      expect(result1.hasDeprecations).toBe(true)

      // format is NOT deprecated in convert_image
      const result2 = convertChecker({ format: 'png' })
      expect(result2.hasDeprecations).toBe(false)
    })
  })

  describe('toolDeprecations config', () => {
    it('should have deprecations for generate_image', () => {
      expect(toolDeprecations['generate_image']).toBeDefined()
      expect(toolDeprecations['generate_image'].length).toBeGreaterThan(0)
    })

    it('should have deprecations for generate_image_pro', () => {
      expect(toolDeprecations['generate_image_pro']).toBeDefined()
      expect(toolDeprecations['generate_image_pro'].length).toBeGreaterThan(0)
    })

    it('should have empty deprecations for edit_image (new tool)', () => {
      expect(toolDeprecations['edit_image']).toBeDefined()
      expect(toolDeprecations['edit_image']).toHaveLength(0)
    })

    it('should have deprecations for convert_image', () => {
      expect(toolDeprecations['convert_image']).toBeDefined()
      expect(toolDeprecations['convert_image'].length).toBeGreaterThan(0)
    })

    it('should include required fields in each config', () => {
      for (const [toolName, configs] of Object.entries(toolDeprecations)) {
        for (const config of configs) {
          expect(config.oldParam).toBeDefined()
          expect(config.newParam).toBeDefined()
          expect(config.message).toBeDefined()
          expect(config.message.length).toBeGreaterThan(0)
        }
      }
    })
  })
})
