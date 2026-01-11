/**
 * Generate Character Set Tool Constants
 *
 * Constants for poses, expressions, and style prompts.
 *
 * @module tools/generate-character-set/constants
 */

import type { CharacterExpression, CharacterPose, CharacterStyle } from './types'

/**
 * Supported poses for character generation
 */
export const SUPPORTED_POSES: readonly CharacterPose[] = [
  'front',
  'back',
  'side-left',
  'side-right',
  'three-quarter-left',
  'three-quarter-right',
  'sitting',
  'standing',
  'walking',
  'running',
  'waving',
  'pointing',
  'thinking',
  'celebrating',
] as const

/**
 * Supported expressions for character generation
 */
export const SUPPORTED_EXPRESSIONS: readonly CharacterExpression[] = [
  'neutral',
  'happy',
  'sad',
  'angry',
  'surprised',
  'thinking',
  'confused',
  'excited',
  'worried',
  'laughing',
  'crying',
  'determined',
  'peaceful',
] as const

/**
 * Art style prompt templates for consistent character generation
 */
export const STYLE_PROMPTS: Record<CharacterStyle, string> = {
  cartoon: `Create in cartoon style with:
- Bold outlines and clean shapes
- Vibrant, saturated colors
- Exaggerated proportions
- Simplified features
- Smooth gradients`,

  realistic: `Create in photorealistic style with:
- Detailed textures and lighting
- Natural proportions
- Subtle shadows and highlights
- Realistic skin tones
- Accurate anatomy`,

  anime: `Create in anime/manga style with:
- Large expressive eyes
- Stylized hair with volume
- Clean line art
- Subtle color gradients
- Dramatic expressions`,

  chibi: `Create in chibi style with:
- Large head, small body (2-3 head ratio)
- Oversized eyes
- Simplified hands and feet
- Cute, rounded features
- Playful expressions`,

  'pixel-art': `Create in pixel art style with:
- Clear pixel boundaries
- Limited color palette
- Retro game aesthetic
- Clean pixel edges
- 8-bit or 16-bit styling`,
}

/**
 * Pose-specific prompt additions
 */
export const POSE_PROMPTS: Record<CharacterPose, string> = {
  front: 'facing directly forward, symmetrical pose, full front view',
  back: 'facing away, showing back view, full back perspective',
  'side-left': 'profile view facing left, full side perspective',
  'side-right': 'profile view facing right, full side perspective',
  'three-quarter-left': 'three-quarter view angled to the left',
  'three-quarter-right': 'three-quarter view angled to the right',
  sitting: 'in a relaxed sitting position',
  standing: 'standing upright in a neutral pose',
  walking: 'mid-stride walking pose, natural movement',
  running: 'dynamic running pose, showing motion',
  waving: 'waving hand in friendly greeting',
  pointing: 'pointing with arm extended',
  thinking: 'thoughtful pose, hand on chin or head tilted',
  celebrating: 'celebratory pose, arms raised or jumping',
}

/**
 * Expression-specific prompt additions
 */
export const EXPRESSION_PROMPTS: Record<CharacterExpression, string> = {
  neutral: 'neutral, calm facial expression',
  happy: 'happy, joyful smile, bright eyes',
  sad: 'sad, downcast expression, slightly frowning',
  angry: 'angry, furrowed brows, stern expression',
  surprised: 'surprised, wide eyes, raised eyebrows',
  thinking: 'thoughtful expression, contemplative look',
  confused: 'confused, puzzled expression, tilted head',
  excited: 'excited, enthusiastic expression, energetic',
  worried: 'worried, concerned expression, slight frown',
  laughing: 'laughing, open mouth, joyful expression',
  crying: 'crying, tears, emotional distress',
  determined: 'determined, focused, resolute expression',
  peaceful: 'peaceful, serene, calm expression',
}

/**
 * Character archetype detection keywords
 */
export const CHARACTER_ARCHETYPES: Record<string, string[]> = {
  robot: ['robot', 'android', 'mech', 'mechanical', 'cyborg', 'automaton'],
  animal: ['cat', 'dog', 'fox', 'bunny', 'rabbit', 'bear', 'wolf', 'bird'],
  fantasy: ['elf', 'dwarf', 'fairy', 'dragon', 'wizard', 'witch', 'knight'],
  human: ['person', 'man', 'woman', 'boy', 'girl', 'child', 'human'],
  mascot: ['mascot', 'logo', 'brand', 'character', 'icon'],
}

/**
 * Style inference keywords
 */
export const STYLE_KEYWORDS: Record<CharacterStyle, string[]> = {
  cartoon: ['cartoon', 'toon', 'animated', 'disney', 'pixar', 'cute'],
  realistic: ['realistic', 'photorealistic', 'real', 'lifelike', 'detailed'],
  anime: ['anime', 'manga', 'japanese', 'otaku', 'shounen', 'shoujo'],
  chibi: ['chibi', 'kawaii', 'super-deformed', 'sd', 'tiny', 'mini'],
  'pixel-art': ['pixel', '8-bit', '16-bit', 'retro', 'game', 'sprite'],
}
