/**
 * Generate UGC Tool Helpers
 *
 * Pure helper functions for prompt building.
 * Extracted from handler.ts to maintain file size limits (500 lines max).
 *
 * @module tools/generate-ugc/helpers
 */

import type { UgcMood, UgcScenario, UgcSetting } from './types'

/**
 * Returns scenario-specific prompt enhancements
 */
export function getScenarioPromptEnhancements(scenario: UgcScenario): string[] {
  switch (scenario) {
    case 'unboxing':
      return [
        'Person opening a package or box',
        'Excited discovery moment',
        'Cardboard box or packaging visible',
        'Hands-on interaction with product',
      ]
    case 'lifestyle':
      return [
        'Casual, everyday moment',
        'Natural integration of product in daily life',
        'Relaxed, authentic atmosphere',
        'Real-world setting',
      ]
    case 'review':
      return [
        'Person examining or showcasing product',
        'Thoughtful, evaluative expression',
        'Product as focal point with person visible',
        'Honest, genuine assessment vibe',
      ]
    case 'testimonial':
      return [
        'Person showing satisfaction or recommendation',
        'Confident, positive body language',
        'Direct engagement with camera/viewer',
        'Authentic endorsement feeling',
      ]
    case 'haul':
      return [
        'Multiple products or items displayed',
        'Excitement about purchases',
        'Shopping bags or multiple packages',
        'Show-and-tell atmosphere',
      ]
    case 'tutorial':
      return [
        'Person demonstrating or explaining',
        'Step-by-step instructional feel',
        'Hands-on interaction',
        'Educational but casual tone',
      ]
    case 'first-impression':
      return [
        'Person trying product for first time',
        'Genuine reaction captured',
        'Fresh, unscripted feeling',
        'Discovery and surprise elements',
      ]
    default:
      return []
  }
}

/**
 * Returns setting-specific prompt enhancements
 */
export function getSettingPromptEnhancements(setting: UgcSetting): string[] {
  switch (setting) {
    case 'home':
      return [
        'Cozy home environment',
        'Living room or comfortable space',
        'Personal, intimate setting',
        'Warm, inviting atmosphere',
      ]
    case 'outdoor':
      return [
        'Natural outdoor lighting',
        'Open air environment',
        'Nature or urban outdoor space',
        'Fresh, airy feeling',
      ]
    case 'cafe':
      return [
        'Coffee shop or cafe setting',
        'Casual, social atmosphere',
        'Coffee cups or cafe elements visible',
        'Relaxed, conversational vibe',
      ]
    case 'gym':
      return [
        'Fitness or workout environment',
        'Athletic, energetic atmosphere',
        'Gym equipment in background',
        'Active, healthy lifestyle feel',
      ]
    case 'office':
      return [
        'Workplace or home office setting',
        'Professional but casual',
        'Desk, computer, or work elements',
        'Productive atmosphere',
      ]
    case 'kitchen':
      return [
        'Kitchen or cooking space',
        'Culinary, domestic setting',
        'Kitchen appliances or ingredients visible',
        'Homey, practical atmosphere',
      ]
    case 'bedroom':
      return [
        'Personal bedroom space',
        'Intimate, private setting',
        'Comfortable, relaxed atmosphere',
        'Soft, personal lighting',
      ]
    case 'street':
      return [
        'Urban street setting',
        'City or neighborhood backdrop',
        'Pedestrian, everyday life',
        'Casual, on-the-go vibe',
      ]
    case 'park':
      return [
        'Public park setting',
        'Green space, trees, nature',
        'Leisure, recreational atmosphere',
        'Natural daylight',
      ]
    case 'restaurant':
      return [
        'Dining or restaurant setting',
        'Food, table, dining elements',
        'Social, meal-time atmosphere',
        'Warm, ambient lighting',
      ]
    default:
      return []
  }
}

/**
 * Returns mood-specific prompt enhancements
 */
export function getMoodPromptEnhancements(mood: UgcMood): string[] {
  switch (mood) {
    case 'casual':
      return [
        'Relaxed, informal body language',
        'Natural, unstaged expression',
        'Everyday, comfortable feel',
      ]
    case 'excited':
      return [
        'Enthusiastic, energetic expression',
        'Visible joy or excitement',
        'Upbeat, positive energy',
      ]
    case 'satisfied':
      return ['Content, pleased expression', 'Comfortable enjoyment', 'Subtle happiness']
    case 'candid':
      return ['Caught in the moment', 'Unstaged, spontaneous feel', 'Natural action or reaction']
    case 'authentic':
      return ['Real, genuine expression', 'Unpolished, honest feel', 'True-to-life atmosphere']
    case 'genuine':
      return [
        'Sincere, heartfelt expression',
        'Believable, trustworthy vibe',
        'Real connection with product/scene',
      ]
    case 'relaxed':
      return ['Calm, at-ease body language', 'Stress-free atmosphere', 'Comfortable, peaceful feel']
    default:
      return []
  }
}

/**
 * Builds product integration prompts
 */
export function buildProductPrompt(productInScene: string): string[] {
  return [
    `Product featured: ${productInScene}`,
    'Product naturally integrated into scene',
    'Person interacting with or showing product',
    'Product visible but not overly staged',
    'Real-world product usage context',
  ]
}
