/**
 * Tests for Tool Registry
 */

import {
  ToolNames,
  getAllToolDefinitions,
  getRegisteredTools,
  getToolDefinition,
  getToolHandler,
  isValidToolName,
  registerToolHandler,
  validateToolNameFormat,
} from '../index'

describe('tool registry', () => {
  describe('getRegisteredTools', () => {
    it('should return all registered tools', () => {
      const tools = getRegisteredTools()
      expect(tools).toHaveLength(16)
    })

    it('should include generate_image tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_image')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Generate images from simple text prompts')
    })

    it('should include generate_image_pro tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_image_pro')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('full control')
    })

    it('should include edit_image tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'edit_image')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Edit existing images')
    })

    it('should include convert_image tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'convert_image')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Convert images between formats')
    })

    it('should include generate_logo tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_logo')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Generate professional logos')
    })

    it('should include generate_icon tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_icon')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Generate icons, avatars, and stickers')
    })

    it('should include generate_product tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_product')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('product photography')
    })

    it('should include generate_social_media tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_social_media')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('social media')
    })

    it('should include generate_ugc tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_ugc')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('user-generated content')
    })

    it('should include remove_background tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'remove_background')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Remove backgrounds')
    })

    it('should include analyze_image tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'analyze_image')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Analyze images')
    })

    it('should include blend_images tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'blend_images')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Blend multiple images')
    })

    it('should include generate_infographic tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_infographic')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('infographic')
    })

    it('should include generate_character_set tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'generate_character_set')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('character')
    })

    it('should include style_transfer tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'style_transfer')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('style')
    })

    it('should include resize_image tool', () => {
      const tools = getRegisteredTools()
      const tool = tools.find((t) => t.name === 'resize_image')
      expect(tool).toBeDefined()
      expect(tool?.description).toContain('Resize images')
    })

    it('should have inputSchema for all tools', () => {
      const tools = getRegisteredTools()
      for (const tool of tools) {
        expect(tool.inputSchema).toBeDefined()
        expect(tool.inputSchema.type).toBe('object')
      }
    })
  })

  describe('getToolHandler', () => {
    it('should return handler for valid tool name', () => {
      const handler = getToolHandler('generate_image')
      expect(handler).toBeDefined()
      expect(typeof handler).toBe('function')
    })

    it('should return undefined for invalid tool name', () => {
      const handler = getToolHandler('nonexistent_tool')
      expect(handler).toBeUndefined()
    })

    it('should return undefined for invalid tool name format', () => {
      const handler = getToolHandler('tool-with-dashes')
      expect(handler).toBeUndefined()
    })

    it('should return undefined for tool name with special characters', () => {
      const handler = getToolHandler('tool;drop table')
      expect(handler).toBeUndefined()
    })

    it('should return undefined for tool name starting with number', () => {
      const handler = getToolHandler('123tool')
      expect(handler).toBeUndefined()
    })
  })

  describe('getToolDefinition', () => {
    it('should return complete definition for valid tool', () => {
      const def = getToolDefinition('generate_image')
      expect(def).toBeDefined()
      expect(def?.tool.name).toBe('generate_image')
      expect(def?.handler).toBeDefined()
      expect(def?.metadata).toBeDefined()
    })

    it('should include metadata with category and phase', () => {
      const def = getToolDefinition('generate_image')
      expect(def?.metadata.category).toBe('generation')
      expect(def?.metadata.phase).toBe(1)
      expect(def?.metadata.experimental).toBe(false)
    })

    it('should return undefined for invalid tool', () => {
      const def = getToolDefinition('invalid_tool')
      expect(def).toBeUndefined()
    })
  })

  describe('getAllToolDefinitions', () => {
    it('should return all tool definitions', () => {
      const defs = getAllToolDefinitions()
      expect(defs).toHaveLength(16)
    })

    it('should include all Phase 1, Phase 2, Phase 3 and Phase 4 tools', () => {
      const defs = getAllToolDefinitions()
      const names = defs.map((d) => d.tool.name)
      expect(names).toContain('generate_image')
      expect(names).toContain('generate_image_pro')
      expect(names).toContain('edit_image')
      expect(names).toContain('convert_image')
      expect(names).toContain('generate_logo')
      expect(names).toContain('generate_icon')
      expect(names).toContain('generate_product')
      expect(names).toContain('generate_social_media')
      expect(names).toContain('generate_ugc')
      expect(names).toContain('remove_background')
      expect(names).toContain('analyze_image')
      expect(names).toContain('generate_infographic')
      expect(names).toContain('generate_character_set')
      expect(names).toContain('style_transfer')
      expect(names).toContain('resize_image')
    })
  })

  describe('registerToolHandler', () => {
    it('should register new handler for existing tool', () => {
      const customHandler = vi.fn().mockResolvedValue({
        content: [{ type: 'text', text: 'custom' }],
        isError: false,
      })

      const result = registerToolHandler(ToolNames.GENERATE_IMAGE, customHandler)
      expect(result).toBe(true)

      const handler = getToolHandler('generate_image')
      expect(handler).toBe(customHandler)
    })

    it('should return false for non-existent tool', () => {
      const result = registerToolHandler('nonexistent' as any, vi.fn())
      expect(result).toBe(false)
    })
  })

  describe('ToolNames', () => {
    it('should have all Phase 1 tool names', () => {
      expect(ToolNames.GENERATE_IMAGE).toBe('generate_image')
      expect(ToolNames.GENERATE_IMAGE_PRO).toBe('generate_image_pro')
      expect(ToolNames.EDIT_IMAGE).toBe('edit_image')
      expect(ToolNames.CONVERT_IMAGE).toBe('convert_image')
    })

    it('should have Phase 2 tool names', () => {
      expect(ToolNames.GENERATE_LOGO).toBe('generate_logo')
      expect(ToolNames.GENERATE_ICON).toBe('generate_icon')
      expect(ToolNames.GENERATE_PRODUCT).toBe('generate_product')
      expect(ToolNames.GENERATE_SOCIAL_MEDIA).toBe('generate_social_media')
      expect(ToolNames.GENERATE_UGC).toBe('generate_ugc')
    })

    it('should have Phase 3 tool names', () => {
      expect(ToolNames.REMOVE_BACKGROUND).toBe('remove_background')
      expect(ToolNames.ANALYZE_IMAGE).toBe('analyze_image')
    })
  })

  describe('isValidToolName', () => {
    it('should return true for valid tool names', () => {
      expect(isValidToolName('generate_image')).toBe(true)
      expect(isValidToolName('generate_image_pro')).toBe(true)
      expect(isValidToolName('edit_image')).toBe(true)
      expect(isValidToolName('convert_image')).toBe(true)
      expect(isValidToolName('generate_logo')).toBe(true)
      expect(isValidToolName('generate_icon')).toBe(true)
      expect(isValidToolName('generate_product')).toBe(true)
      expect(isValidToolName('generate_social_media')).toBe(true)
      expect(isValidToolName('generate_ugc')).toBe(true)
      expect(isValidToolName('remove_background')).toBe(true)
      expect(isValidToolName('analyze_image')).toBe(true)
      expect(isValidToolName('blend_images')).toBe(true)
      expect(isValidToolName('generate_infographic')).toBe(true)
      expect(isValidToolName('generate_character_set')).toBe(true)
      expect(isValidToolName('style_transfer')).toBe(true)
      expect(isValidToolName('resize_image')).toBe(true)
    })

    it('should return false for invalid tool names', () => {
      expect(isValidToolName('invalid')).toBe(false)
      expect(isValidToolName('')).toBe(false)
      expect(isValidToolName('GENERATE_IMAGE')).toBe(false)
    })
  })

  describe('validateToolNameFormat', () => {
    it('should accept valid formats', () => {
      expect(validateToolNameFormat('generate_image')).toBe(true)
      expect(validateToolNameFormat('tool123')).toBe(true)
      expect(validateToolNameFormat('myTool')).toBe(true)
    })

    it('should reject invalid formats', () => {
      expect(validateToolNameFormat('123tool')).toBe(false)
      expect(validateToolNameFormat('tool-name')).toBe(false)
      expect(validateToolNameFormat('tool.name')).toBe(false)
      expect(validateToolNameFormat('')).toBe(false)
      expect(validateToolNameFormat('tool;sql')).toBe(false)
    })
  })

  describe('tool descriptions (ADR-003 compliance)', () => {
    it('should follow ADR-003 template for all tools', () => {
      const tools = getRegisteredTools()
      for (const tool of tools) {
        expect(tool.description).toContain('Use this when:')
        expect(tool.description).toContain('Example:')
      }
    })

    it('should include NOT for section where applicable', () => {
      const tools = getRegisteredTools()
      const generateImage = tools.find((t) => t.name === 'generate_image')
      expect(generateImage?.description).toContain('NOT for:')
      expect(generateImage?.description).toContain('generate_image_pro')
    })
  })

  describe('tool inputSchema format', () => {
    it('should have valid JSON Schema structure', () => {
      const tools = getRegisteredTools()
      for (const tool of tools) {
        expect(tool.inputSchema.type).toBe('object')
        // Properties may be in allOf for schemas with refine()
        const hasProperties =
          tool.inputSchema.properties !== undefined ||
          (Array.isArray(tool.inputSchema.allOf) &&
            tool.inputSchema.allOf.some((s: any) => s.properties))
        expect(hasProperties).toBe(true)
      }
    })

    it('should include required prompt for generate tools', () => {
      const tools = getRegisteredTools()
      const generateImage = tools.find((t) => t.name === 'generate_image')
      expect(generateImage).toBeDefined()
      // Check properties directly or within allOf
      const props =
        generateImage?.inputSchema.properties ||
        (generateImage?.inputSchema.allOf as any)?.[0]?.properties
      expect(props).toBeDefined()
      expect(props).toHaveProperty('prompt')
    })

    it('should include required inputPath for convert tool', () => {
      const tools = getRegisteredTools()
      const convertImage = tools.find((t) => t.name === 'convert_image')
      expect(convertImage).toBeDefined()
      // Check properties directly or within allOf
      const props =
        convertImage?.inputSchema.properties ||
        (convertImage?.inputSchema.allOf as any)?.[0]?.properties
      expect(props).toBeDefined()
      expect(props).toHaveProperty('inputPath')
      expect(props).toHaveProperty('outputFormat')
    })
  })
})
