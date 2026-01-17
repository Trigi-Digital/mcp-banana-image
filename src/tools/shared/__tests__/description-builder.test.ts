/**
 * Tests for Tool Description Builder
 *
 * Tests the buildToolDescription function that creates
 * ADR-003 compliant tool descriptions.
 */

import { type ToolDescriptionConfig, buildToolDescription } from '../description-builder'

describe('description-builder', () => {
  describe('buildToolDescription', () => {
    it('should build a complete description with all fields', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Generate images from simple text prompts with automatic prompt enhancement.',
        whenToUse: [
          'User wants a quick image from a simple description',
          'No advanced parameters are needed',
          'User is not a prompt engineering expert',
        ],
        notFor: [
          {
            scenario: 'Fine-grained control over image parameters',
            alternative: 'generate_image with advanced options',
          },
          { scenario: 'Editing existing images', alternative: 'edit_image' },
        ],
        example: 'Create a hero image for a coffee shop website',
      }

      const result = buildToolDescription(config)

      expect(result).toContain('Generate images from simple text prompts')
      expect(result).toContain('Use this when:')
      expect(result).toContain('- User wants a quick image from a simple description')
      expect(result).toContain('- No advanced parameters are needed')
      expect(result).toContain('- User is not a prompt engineering expert')
      expect(result).toContain('NOT for:')
      expect(result).toContain(
        '- Fine-grained control over image parameters (use generate_image with advanced options instead)'
      )
      expect(result).toContain('- Editing existing images (use edit_image instead)')
      expect(result).toContain('Example: "Create a hero image for a coffee shop website"')
    })

    it('should handle single whenToUse item', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Convert images between formats.',
        whenToUse: ['Format conversion without AI processing'],
        notFor: [{ scenario: 'AI image generation', alternative: 'generate_image' }],
        example: 'Convert photo.png to webp format',
      }

      const result = buildToolDescription(config)

      expect(result).toContain('Use this when:')
      expect(result).toContain('- Format conversion without AI processing')
    })

    it('should handle single notFor item', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Edit existing images with natural language.',
        whenToUse: ['Modifying an existing image', 'Adding or removing elements'],
        notFor: [{ scenario: 'Creating images from scratch', alternative: 'generate_image' }],
        example: 'Remove the background from this product photo',
      }

      const result = buildToolDescription(config)

      expect(result).toContain('NOT for:')
      expect(result).toContain('- Creating images from scratch (use generate_image instead)')
    })

    it('should produce trimmed output without leading/trailing whitespace', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Test tool for testing.',
        whenToUse: ['Testing purposes'],
        notFor: [{ scenario: 'Production use', alternative: 'real_tool' }],
        example: 'Run a test',
      }

      const result = buildToolDescription(config)

      expect(result).toBe(result.trim())
      expect(result.startsWith('\n')).toBe(false)
      expect(result.endsWith('\n')).toBe(false)
    })

    it('should maintain correct section order', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Ordered sections test.',
        whenToUse: ['Scenario A', 'Scenario B'],
        notFor: [{ scenario: 'Wrong use', alternative: 'right_tool' }],
        example: 'Test the order',
      }

      const result = buildToolDescription(config)

      const useCaseIndex = result.indexOf('Ordered sections test.')
      const whenToUseIndex = result.indexOf('Use this when:')
      const notForIndex = result.indexOf('NOT for:')
      const exampleIndex = result.indexOf('Example:')

      expect(useCaseIndex).toBeLessThan(whenToUseIndex)
      expect(whenToUseIndex).toBeLessThan(notForIndex)
      expect(notForIndex).toBeLessThan(exampleIndex)
    })

    it('should handle empty notFor array', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Universal tool for everything.',
        whenToUse: ['Any situation'],
        notFor: [],
        example: 'Use for anything',
      }

      const result = buildToolDescription(config)

      expect(result).not.toContain('NOT for:')
    })

    it('should handle multiple notFor items', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Specific tool.',
        whenToUse: ['Specific case'],
        notFor: [
          { scenario: 'Case A', alternative: 'tool_a' },
          { scenario: 'Case B', alternative: 'tool_b' },
          { scenario: 'Case C', alternative: 'tool_c' },
        ],
        example: 'Specific example',
      }

      const result = buildToolDescription(config)

      expect(result).toContain('- Case A (use tool_a instead)')
      expect(result).toContain('- Case B (use tool_b instead)')
      expect(result).toContain('- Case C (use tool_c instead)')
    })

    it('should preserve special characters in example', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Handle special chars.',
        whenToUse: ['Special characters needed'],
        notFor: [],
        example: 'Create "image-2024" with 16:9 aspect ratio',
      }

      const result = buildToolDescription(config)

      expect(result).toContain('Example: "Create "image-2024" with 16:9 aspect ratio"')
    })

    it('should include chainWith section when provided', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Generate images from text prompts.',
        whenToUse: ['Quick image generation'],
        notFor: [],
        example: 'Create a hero image',
        chainWith:
          'IMPORTANT: If user requests specific pixel dimensions, chain with resize_image after generation.',
      }

      const result = buildToolDescription(config)

      expect(result).toContain('Chain with:')
      expect(result).toContain('IMPORTANT: If user requests specific pixel dimensions')
      expect(result).toContain('resize_image')
    })

    it('should not include chainWith section when not provided', () => {
      const config: ToolDescriptionConfig = {
        useCase: 'Tool without chaining.',
        whenToUse: ['Simple use case'],
        notFor: [],
        example: 'Simple example',
      }

      const result = buildToolDescription(config)

      expect(result).not.toContain('Chain with:')
    })
  })
})
