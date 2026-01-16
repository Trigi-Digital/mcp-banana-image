/**
 * Helper Function Tests for Generate UGC Tool
 *
 * Tests pure helper functions for prompt building.
 *
 * @module tools/generate-ugc/__tests__/helpers.test
 */

import {
  buildProductPrompt,
  getMoodPromptEnhancements,
  getScenarioPromptEnhancements,
  getSettingPromptEnhancements,
} from '../helpers'
import { UGC_MOODS, UGC_SCENARIOS, UGC_SETTINGS } from '../schema'

describe('getScenarioPromptEnhancements', () => {
  it.each(UGC_SCENARIOS)('should return non-empty array for scenario: %s', (scenario) => {
    const result = getScenarioPromptEnhancements(scenario)
    expect(Array.isArray(result)).toBe(true)
    expect(result.length).toBeGreaterThan(0)
    for (const prompt of result) {
      expect(typeof prompt).toBe('string')
      expect(prompt.length).toBeGreaterThan(0)
    }
  })

  it('should return specific prompts for unboxing scenario', () => {
    const result = getScenarioPromptEnhancements('unboxing')
    expect(result).toContain('Person opening a package or box')
    expect(result).toContain('Excited discovery moment')
  })

  it('should return specific prompts for lifestyle scenario', () => {
    const result = getScenarioPromptEnhancements('lifestyle')
    expect(result).toContain('Casual, everyday moment')
    expect(result).toContain('Real-world setting')
  })

  it('should return specific prompts for review scenario', () => {
    const result = getScenarioPromptEnhancements('review')
    expect(result).toContain('Person examining or showcasing product')
    expect(result).toContain('Honest, genuine assessment vibe')
  })

  it('should return specific prompts for testimonial scenario', () => {
    const result = getScenarioPromptEnhancements('testimonial')
    expect(result).toContain('Person showing satisfaction or recommendation')
    expect(result).toContain('Authentic endorsement feeling')
  })

  it('should return specific prompts for haul scenario', () => {
    const result = getScenarioPromptEnhancements('haul')
    expect(result).toContain('Multiple products or items displayed')
    expect(result).toContain('Show-and-tell atmosphere')
  })

  it('should return specific prompts for tutorial scenario', () => {
    const result = getScenarioPromptEnhancements('tutorial')
    expect(result).toContain('Person demonstrating or explaining')
    expect(result).toContain('Educational but casual tone')
  })

  it('should return specific prompts for first-impression scenario', () => {
    const result = getScenarioPromptEnhancements('first-impression')
    expect(result).toContain('Person trying product for first time')
    expect(result).toContain('Discovery and surprise elements')
  })

  it('should return empty array for unknown scenario', () => {
    const result = getScenarioPromptEnhancements('unknown' as any)
    expect(result).toEqual([])
  })
})

describe('getSettingPromptEnhancements', () => {
  it.each(UGC_SETTINGS)('should return non-empty array for setting: %s', (setting) => {
    const result = getSettingPromptEnhancements(setting)
    expect(Array.isArray(result)).toBe(true)
    expect(result.length).toBeGreaterThan(0)
    for (const prompt of result) {
      expect(typeof prompt).toBe('string')
      expect(prompt.length).toBeGreaterThan(0)
    }
  })

  it('should return specific prompts for home setting', () => {
    const result = getSettingPromptEnhancements('home')
    expect(result).toContain('Cozy home environment')
    expect(result).toContain('Warm, inviting atmosphere')
  })

  it('should return specific prompts for outdoor setting', () => {
    const result = getSettingPromptEnhancements('outdoor')
    expect(result).toContain('Natural outdoor lighting')
    expect(result).toContain('Fresh, airy feeling')
  })

  it('should return specific prompts for cafe setting', () => {
    const result = getSettingPromptEnhancements('cafe')
    expect(result).toContain('Coffee shop or cafe setting')
    expect(result).toContain('Relaxed, conversational vibe')
  })

  it('should return specific prompts for gym setting', () => {
    const result = getSettingPromptEnhancements('gym')
    expect(result).toContain('Fitness or workout environment')
    expect(result).toContain('Active, healthy lifestyle feel')
  })

  it('should return specific prompts for office setting', () => {
    const result = getSettingPromptEnhancements('office')
    expect(result).toContain('Workplace or home office setting')
    expect(result).toContain('Productive atmosphere')
  })

  it('should return specific prompts for kitchen setting', () => {
    const result = getSettingPromptEnhancements('kitchen')
    expect(result).toContain('Kitchen or cooking space')
    expect(result).toContain('Homey, practical atmosphere')
  })

  it('should return specific prompts for bedroom setting', () => {
    const result = getSettingPromptEnhancements('bedroom')
    expect(result).toContain('Personal bedroom space')
    expect(result).toContain('Soft, personal lighting')
  })

  it('should return specific prompts for street setting', () => {
    const result = getSettingPromptEnhancements('street')
    expect(result).toContain('Urban street setting')
    expect(result).toContain('Casual, on-the-go vibe')
  })

  it('should return specific prompts for park setting', () => {
    const result = getSettingPromptEnhancements('park')
    expect(result).toContain('Public park setting')
    expect(result).toContain('Natural daylight')
  })

  it('should return specific prompts for restaurant setting', () => {
    const result = getSettingPromptEnhancements('restaurant')
    expect(result).toContain('Dining or restaurant setting')
    expect(result).toContain('Warm, ambient lighting')
  })

  it('should return empty array for unknown setting', () => {
    const result = getSettingPromptEnhancements('unknown' as any)
    expect(result).toEqual([])
  })
})

describe('getMoodPromptEnhancements', () => {
  it.each(UGC_MOODS)('should return non-empty array for mood: %s', (mood) => {
    const result = getMoodPromptEnhancements(mood)
    expect(Array.isArray(result)).toBe(true)
    expect(result.length).toBeGreaterThan(0)
    for (const prompt of result) {
      expect(typeof prompt).toBe('string')
      expect(prompt.length).toBeGreaterThan(0)
    }
  })

  it('should return specific prompts for casual mood', () => {
    const result = getMoodPromptEnhancements('casual')
    expect(result).toContain('Relaxed, informal body language')
    expect(result).toContain('Everyday, comfortable feel')
  })

  it('should return specific prompts for excited mood', () => {
    const result = getMoodPromptEnhancements('excited')
    expect(result).toContain('Enthusiastic, energetic expression')
    expect(result).toContain('Upbeat, positive energy')
  })

  it('should return specific prompts for satisfied mood', () => {
    const result = getMoodPromptEnhancements('satisfied')
    expect(result).toContain('Content, pleased expression')
    expect(result).toContain('Subtle happiness')
  })

  it('should return specific prompts for candid mood', () => {
    const result = getMoodPromptEnhancements('candid')
    expect(result).toContain('Caught in the moment')
    expect(result).toContain('Natural action or reaction')
  })

  it('should return specific prompts for authentic mood', () => {
    const result = getMoodPromptEnhancements('authentic')
    expect(result).toContain('Real, genuine expression')
    expect(result).toContain('True-to-life atmosphere')
  })

  it('should return specific prompts for genuine mood', () => {
    const result = getMoodPromptEnhancements('genuine')
    expect(result).toContain('Sincere, heartfelt expression')
    expect(result).toContain('Real connection with product/scene')
  })

  it('should return specific prompts for relaxed mood', () => {
    const result = getMoodPromptEnhancements('relaxed')
    expect(result).toContain('Calm, at-ease body language')
    expect(result).toContain('Comfortable, peaceful feel')
  })

  it('should return empty array for unknown mood', () => {
    const result = getMoodPromptEnhancements('unknown' as any)
    expect(result).toEqual([])
  })
})

describe('buildProductPrompt', () => {
  it('should return array with product information', () => {
    const result = buildProductPrompt('Wireless headphones')
    expect(Array.isArray(result)).toBe(true)
    expect(result.length).toBe(5)
  })

  it('should include product description in first prompt', () => {
    const result = buildProductPrompt('Premium coffee mug')
    expect(result[0]).toBe('Product featured: Premium coffee mug')
  })

  it('should include natural integration prompts', () => {
    const result = buildProductPrompt('Smartphone')
    expect(result).toContain('Product naturally integrated into scene')
    expect(result).toContain('Person interacting with or showing product')
    expect(result).toContain('Product visible but not overly staged')
    expect(result).toContain('Real-world product usage context')
  })

  it('should handle complex product descriptions', () => {
    const complexProduct = 'New Apple iPhone 15 Pro Max with titanium finish'
    const result = buildProductPrompt(complexProduct)
    expect(result[0]).toBe(`Product featured: ${complexProduct}`)
    expect(result.length).toBe(5)
  })

  it('should handle empty product description', () => {
    const result = buildProductPrompt('')
    expect(result[0]).toBe('Product featured: ')
    expect(result.length).toBe(5)
  })
})
