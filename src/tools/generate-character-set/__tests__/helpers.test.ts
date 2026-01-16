/**
 * Helpers Tests for Generate Character Set Tool
 *
 * @module tools/generate-character-set/__tests__/helpers.test
 */

import {
  PARAMETER_ALIASES,
  allocateTimeoutBudget,
  analyzeTextOnlyResponse,
  buildCharacterPrompt,
  buildExpressionPrompt,
  buildPosePrompt,
  combineResults,
  detectCharacterArchetype,
  formatBytes,
  generateFilenames,
  inferStyle,
  normalizeParams,
  sanitizeFilename,
} from '../helpers'
import { PERFORMANCE_GUARDS } from '../schema'

describe('normalizeParams', () => {
  it('should normalize snake_case to camelCase', () => {
    const params = {
      character_description: 'A robot mascot',
      reference_image: '/path/to/image.png',
      output_format: 'png',
    }
    const normalized = normalizeParams(params)
    expect(normalized).toHaveProperty('characterDescription', 'A robot mascot')
    expect(normalized).toHaveProperty('referenceImage', '/path/to/image.png')
    expect(normalized).toHaveProperty('outputFormat', 'png')
    expect(normalized).not.toHaveProperty('character_description')
  })

  it('should preserve camelCase params', () => {
    const params = {
      characterDescription: 'A robot mascot',
      referenceImage: '/path/to/image.png',
    }
    const normalized = normalizeParams(params)
    expect(normalized).toEqual(params)
  })

  it('should not overwrite existing camelCase params', () => {
    const params = {
      character_description: 'snake case',
      characterDescription: 'camel case',
    }
    const normalized = normalizeParams(params)
    expect(normalized['characterDescription']).toBe('camel case')
  })

  it('should handle all PARAMETER_ALIASES', () => {
    const snakeCaseParams: Record<string, string> = {}
    for (const alias of Object.keys(PARAMETER_ALIASES)) {
      snakeCaseParams[alias] = `value_${alias}`
    }

    const normalized = normalizeParams(snakeCaseParams)

    for (const [alias, canonical] of Object.entries(PARAMETER_ALIASES)) {
      expect(normalized).toHaveProperty(canonical, `value_${alias}`)
      expect(normalized).not.toHaveProperty(alias)
    }
  })
})

describe('sanitizeFilename', () => {
  it('should remove invalid characters', () => {
    const result = sanitizeFilename('file<>:"/\\|?*name.png')
    expect(result).toBe('filename.png')
  })

  it('should remove path traversal sequences', () => {
    const result = sanitizeFilename('../../../file.png')
    expect(result).toBe('file.png')
  })

  it('should remove leading dots', () => {
    const result = sanitizeFilename('...hidden.png')
    expect(result).toBe('hidden.png')
  })

  it('should limit length to 100 characters', () => {
    const longName = 'a'.repeat(150)
    const result = sanitizeFilename(longName)
    expect(result.length).toBe(100)
  })

  it('should handle normal filenames', () => {
    const result = sanitizeFilename('character-front-1.png')
    expect(result).toBe('character-front-1.png')
  })
})

describe('formatBytes', () => {
  it('should format bytes', () => {
    expect(formatBytes(500)).toBe('500 B')
  })

  it('should format kilobytes', () => {
    expect(formatBytes(1536)).toBe('1.5 KB')
  })

  it('should format megabytes', () => {
    expect(formatBytes(1572864)).toBe('1.5 MB')
  })
})

describe('buildCharacterPrompt', () => {
  it('should build a valid character prompt', () => {
    const prompt = buildCharacterPrompt('A friendly robot mascot', 'cartoon', 'front')
    expect(prompt).toContain('A friendly robot mascot')
    expect(prompt).toContain('cartoon')
    expect(prompt).toContain('front')
  })

  it('should include style-specific instructions', () => {
    const animePrompt = buildCharacterPrompt('A warrior', 'anime', 'standing')
    expect(animePrompt).toContain('anime')
    expect(animePrompt).toContain('Large expressive eyes')

    const chibiPrompt = buildCharacterPrompt('A warrior', 'chibi', 'standing')
    expect(chibiPrompt).toContain('chibi')
    expect(chibiPrompt).toContain('Large head')
  })

  it('should include pose-specific instructions', () => {
    const wavingPrompt = buildCharacterPrompt('A mascot', 'cartoon', 'waving')
    expect(wavingPrompt).toContain('waving')
    expect(wavingPrompt).toContain('greeting')
  })
})

describe('buildPosePrompt', () => {
  it('should build a valid pose prompt', () => {
    const prompt = buildPosePrompt('A robot mascot', 'cartoon', 'back')
    expect(prompt).toContain('A robot mascot')
    expect(prompt).toContain('back')
    expect(prompt).toContain('CRITICAL')
    expect(prompt).toContain('same character')
  })

  it('should emphasize consistency', () => {
    const prompt = buildPosePrompt('A robot', 'realistic', 'side-left')
    expect(prompt).toContain('EXACTLY the same character')
    expect(prompt).toContain('Same face shape')
    expect(prompt).toContain('Same clothing')
  })
})

describe('buildExpressionPrompt', () => {
  it('should build a valid expression prompt', () => {
    const prompt = buildExpressionPrompt('A robot mascot', 'cartoon', 'happy')
    expect(prompt).toContain('A robot mascot')
    expect(prompt).toContain('happy')
    expect(prompt).toContain('joyful smile')
  })

  it('should include pose if specified', () => {
    const prompt = buildExpressionPrompt('A robot', 'anime', 'sad', 'sitting')
    expect(prompt).toContain('sad')
    expect(prompt).toContain('sitting')
  })

  it('should default to front pose', () => {
    const prompt = buildExpressionPrompt('A robot', 'chibi', 'surprised')
    expect(prompt).toContain('front')
  })
})

describe('detectCharacterArchetype', () => {
  it('should detect robot archetype', () => {
    expect(detectCharacterArchetype('A friendly robot mascot')).toBe('robot')
    expect(detectCharacterArchetype('An android helper')).toBe('robot')
  })

  it('should detect animal archetype', () => {
    expect(detectCharacterArchetype('A cute cat character')).toBe('animal')
    expect(detectCharacterArchetype('A brave wolf warrior')).toBe('animal')
  })

  it('should detect fantasy archetype', () => {
    expect(detectCharacterArchetype('An elf archer')).toBe('fantasy')
    expect(detectCharacterArchetype('A powerful wizard')).toBe('fantasy')
  })

  it('should detect human archetype', () => {
    expect(detectCharacterArchetype('A young girl')).toBe('human')
    expect(detectCharacterArchetype('A businessman')).toBe('human')
  })

  it('should return null for unknown archetype', () => {
    expect(detectCharacterArchetype('An abstract shape')).toBeNull()
  })
})

describe('inferStyle', () => {
  it('should infer anime style', () => {
    expect(inferStyle('An anime-style warrior')).toBe('anime')
    expect(inferStyle('A manga character')).toBe('anime')
  })

  it('should infer chibi style', () => {
    expect(inferStyle('A kawaii mascot')).toBe('chibi')
    expect(inferStyle('A chibi version of the hero')).toBe('chibi')
  })

  it('should infer pixel-art style', () => {
    expect(inferStyle('A pixel art sprite')).toBe('pixel-art')
    expect(inferStyle('An 8-bit character')).toBe('pixel-art')
  })

  it('should infer realistic style', () => {
    expect(inferStyle('A photorealistic portrait')).toBe('realistic')
    expect(inferStyle('A realistic character design')).toBe('realistic')
  })

  it('should infer cartoon style', () => {
    expect(inferStyle('A cartoon mascot')).toBe('cartoon')
    expect(inferStyle('A Disney-style character')).toBe('cartoon')
  })

  it('should return null for no style keywords', () => {
    expect(inferStyle('A simple character')).toBeNull()
  })
})

describe('allocateTimeoutBudget', () => {
  it('should return empty array for 0 items', () => {
    expect(allocateTimeoutBudget(0, 300000)).toEqual([])
  })

  it('should return full timeout for 1 item', () => {
    expect(allocateTimeoutBudget(1, 300000)).toEqual([300000])
  })

  it('should allocate 25% to first image for multiple items', () => {
    const budgets = allocateTimeoutBudget(5, 300000)
    expect(budgets[0]).toBe(300000 * PERFORMANCE_GUARDS.firstImageBudgetRatio)
    expect(budgets.length).toBe(5)
  })

  it('should distribute remaining budget evenly', () => {
    const budgets = allocateTimeoutBudget(5, 300000)
    const firstBudget = 300000 * 0.25 // 75000
    const remainingBudget = 300000 - firstBudget // 225000
    const perItemBudget = remainingBudget / 4 // 56250

    expect(budgets[1]).toBe(perItemBudget)
    expect(budgets[2]).toBe(perItemBudget)
    expect(budgets[3]).toBe(perItemBudget)
    expect(budgets[4]).toBe(perItemBudget)
  })
})

describe('generateFilenames', () => {
  it('should generate filenames with prefix', () => {
    const items = [
      { name: 'front', type: 'pose' as const, index: 0 },
      { name: 'back', type: 'pose' as const, index: 1 },
    ]
    const filenames = generateFilenames('robot', items, 'png')

    expect(filenames.length).toBe(2)
    expect(filenames[0]).toContain('robot')
    expect(filenames[0]).toContain('pose')
    expect(filenames[0]).toContain('front')
    expect(filenames[0]).toContain('.png')
  })

  it('should use default prefix when not provided', () => {
    const items = [{ name: 'happy', type: 'expression' as const, index: 0 }]
    const filenames = generateFilenames(undefined, items, 'jpeg')

    expect(filenames[0]).toContain('character')
    expect(filenames[0]).toContain('expression')
    expect(filenames[0]).toContain('happy')
  })

  it('should sanitize prefix', () => {
    const items = [{ name: 'front', type: 'pose' as const, index: 0 }]
    const filenames = generateFilenames('../evil/path', items, 'png')

    expect(filenames[0]).not.toContain('..')
    expect(filenames[0]).not.toContain('/')
  })
})

describe('combineResults', () => {
  it('should separate successful and failed results', () => {
    const results = [
      {
        name: 'front',
        type: 'pose' as const,
        buffer: Buffer.from('a'),
        outputPath: '/a.png',
        success: true,
      },
      {
        name: 'back',
        type: 'pose' as const,
        buffer: Buffer.alloc(0),
        outputPath: '',
        success: false,
        error: 'Failed',
      },
      {
        name: 'side',
        type: 'pose' as const,
        buffer: Buffer.from('c'),
        outputPath: '/c.png',
        success: true,
      },
    ]

    const { successful, failed, warnings } = combineResults(results, '/output')

    expect(successful.length).toBe(2)
    expect(failed.length).toBe(1)
    expect(warnings.length).toBe(1)
    expect(warnings[0]).toContain('1 of 3')
  })

  it('should return empty warnings when all succeed', () => {
    const results = [
      {
        name: 'front',
        type: 'pose' as const,
        buffer: Buffer.from('a'),
        outputPath: '/a.png',
        success: true,
      },
    ]

    const { successful, failed, warnings } = combineResults(results, '/output')

    expect(successful.length).toBe(1)
    expect(failed.length).toBe(0)
    expect(warnings.length).toBe(0)
  })
})

describe('analyzeTextOnlyResponse', () => {
  it('should detect content policy restriction', () => {
    const result = analyzeTextOnlyResponse('I cannot generate this image due to policy')
    expect(result.reason).toBe('Content policy restriction')
    expect(result.retryable).toBe(false)
  })

  it('should detect technical error', () => {
    const result = analyzeTextOnlyResponse('An error occurred processing your request')
    expect(result.reason).toBe('Technical error')
    expect(result.retryable).toBe(true)
  })

  it('should detect rate limiting', () => {
    const result = analyzeTextOnlyResponse('Rate limit exceeded, please wait')
    expect(result.reason).toBe('Rate limit exceeded')
    expect(result.retryable).toBe(true)
  })

  it('should return unknown for unrecognized responses', () => {
    const result = analyzeTextOnlyResponse('Some random text')
    expect(result.reason).toBe('Unknown API response')
    expect(result.retryable).toBe(true)
  })
})
