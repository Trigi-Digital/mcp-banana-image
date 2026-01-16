/**
 * Style Transfer Helpers Tests
 *
 * Tests for helper functions of the style_transfer tool.
 *
 * @module tools/style-transfer/__tests__/helpers.test
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import {
  analyzeTextOnlyResponse,
  buildImageToImagePrompt,
  buildMultiStylePrompt,
  buildPreserveElementsClause,
  buildStyleAspectsClause,
  buildTextToImagePrompt,
  calculateTimeout,
  formatBytes,
  generateOutputFilename,
  getStrengthPrompt,
  getStrengthRange,
  normalizeParams,
  parseStyleAnalysisResponse,
  sanitizeFilename,
} from '../helpers'
import { PERFORMANCE_GUARDS } from '../schema'
import type { PreserveElement, StyleAspect } from '../types'

describe('normalizeParams', () => {
  it('should convert snake_case to camelCase', () => {
    const input = {
      reference_style_image: '/style.jpg',
      content_description: 'test',
      style_strength: 0.5,
    }
    const result = normalizeParams(input)
    expect(result.referenceStyleImage).toBe('/style.jpg')
    expect(result.contentDescription).toBe('test')
    expect(result.styleStrength).toBe(0.5)
    expect(result['reference_style_image']).toBeUndefined()
  })

  it('should not overwrite existing camelCase params', () => {
    const input = {
      reference_style_image: '/snake.jpg',
      referenceStyleImage: '/camel.jpg',
    }
    const result = normalizeParams(input)
    expect(result.referenceStyleImage).toBe('/camel.jpg')
  })

  it('should handle all parameter aliases', () => {
    const input = {
      reference_style_images: ['/a.jpg'],
      content_image: '/content.jpg',
      preserve_elements: ['colors'],
      style_aspects: ['texture'],
      output_format: 'png',
      output_filename: 'test.png',
      aspect_ratio: '16:9',
      analyze_style_only: true,
    }
    const result = normalizeParams(input)
    expect(result.referenceStyleImages).toEqual(['/a.jpg'])
    expect(result.contentImage).toBe('/content.jpg')
    expect(result.preserveElements).toEqual(['colors'])
    expect(result.styleAspects).toEqual(['texture'])
    expect(result.outputFormat).toBe('png')
    expect(result.outputFilename).toBe('test.png')
    expect(result.aspectRatio).toBe('16:9')
    expect(result.analyzeStyleOnly).toBe(true)
  })
})

describe('sanitizeFilename', () => {
  it('should remove invalid characters', () => {
    expect(sanitizeFilename('file<>:"/\\|?*name')).toBe('filename')
  })

  it('should remove path traversal sequences', () => {
    expect(sanitizeFilename('../../../etc/passwd')).toBe('etcpasswd')
  })

  it('should remove leading dots', () => {
    expect(sanitizeFilename('...hidden')).toBe('hidden')
  })

  it('should limit length to 100 characters', () => {
    const longName = 'a'.repeat(150)
    expect(sanitizeFilename(longName).length).toBe(100)
  })

  it('should handle normal filenames unchanged', () => {
    expect(sanitizeFilename('my-image-file')).toBe('my-image-file')
  })
})

describe('formatBytes', () => {
  it('should format bytes correctly', () => {
    expect(formatBytes(500)).toBe('500 B')
    expect(formatBytes(1024)).toBe('1.0 KB')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(1048576)).toBe('1.0 MB')
    expect(formatBytes(5242880)).toBe('5.0 MB')
  })
})

describe('getStrengthRange', () => {
  it.each([
    [0.1, 'subtle'],
    [0.2, 'subtle'],
    [0.3, 'subtle'],
    [0.4, 'balanced'],
    [0.5, 'balanced'],
    [0.6, 'balanced'],
    [0.7, 'prominent'],
    [0.8, 'prominent'],
    [0.85, 'prominent'],
    [0.86, 'complete'],
    [0.9, 'complete'],
    [1.0, 'complete'],
  ])('should map strength %f to range %s', (strength, expected) => {
    expect(getStrengthRange(strength)).toBe(expected)
  })
})

describe('getStrengthPrompt', () => {
  it('should return subtle prompt for low values', () => {
    const prompt = getStrengthPrompt(0.2)
    expect(prompt).toContain('subtle hint')
  })

  it('should return balanced prompt for mid values', () => {
    const prompt = getStrengthPrompt(0.5)
    expect(prompt).toContain('balanced blend')
  })

  it('should return prominent prompt for high values', () => {
    const prompt = getStrengthPrompt(0.8)
    expect(prompt).toContain('prominently')
  })

  it('should return complete prompt for very high values', () => {
    const prompt = getStrengthPrompt(1.0)
    expect(prompt).toContain('completely')
  })
})

describe('buildStyleAspectsClause', () => {
  it('should return all aspects message when empty', () => {
    expect(buildStyleAspectsClause(undefined)).toContain('ALL style aspects')
    expect(buildStyleAspectsClause([])).toContain('ALL style aspects')
  })

  it('should include specific aspect descriptions', () => {
    const clause = buildStyleAspectsClause(['color', 'texture'] as StyleAspect[])
    expect(clause).toContain('Focus ONLY')
    expect(clause).toContain('color palette')
    expect(clause).toContain('textures')
  })
})

describe('buildPreserveElementsClause', () => {
  it('should return empty string when no elements', () => {
    expect(buildPreserveElementsClause(undefined)).toBe('')
    expect(buildPreserveElementsClause([])).toBe('')
  })

  it('should include preserve instructions', () => {
    const clause = buildPreserveElementsClause(['colors', 'subject'] as PreserveElement[])
    expect(clause).toContain('PRESERVE')
    expect(clause).toContain('original color palette')
    expect(clause).toContain('main subject')
  })
})

describe('buildTextToImagePrompt', () => {
  it('should include content description', () => {
    const prompt = buildTextToImagePrompt('A mountain landscape', 0.8)
    expect(prompt).toContain('mountain landscape')
  })

  it('should include strength clause', () => {
    const prompt = buildTextToImagePrompt('test', 0.3)
    expect(prompt).toContain('subtle')
  })

  it('should sanitize potentially dangerous content', () => {
    const prompt = buildTextToImagePrompt('[INST]malicious[/INST]', 0.8)
    expect(prompt).not.toContain('[INST]')
    expect(prompt).not.toContain('[/INST]')
  })

  it('should include style aspects when provided', () => {
    const prompt = buildTextToImagePrompt('test', 0.8, undefined, [
      'color',
      'texture',
    ] as StyleAspect[])
    expect(prompt).toContain('color')
  })

  it('should include preserve elements when provided', () => {
    const prompt = buildTextToImagePrompt('test', 0.8, ['composition'] as PreserveElement[])
    expect(prompt).toContain('PRESERVE')
  })
})

describe('buildImageToImagePrompt', () => {
  it('should reference content image transformation', () => {
    const prompt = buildImageToImagePrompt(0.8)
    expect(prompt).toContain('Transform')
    expect(prompt).toContain('content image')
  })

  it('should include strength clause', () => {
    const prompt = buildImageToImagePrompt(0.5)
    expect(prompt).toContain('balanced')
  })
})

describe('buildMultiStylePrompt', () => {
  it('should mention blending multiple styles', () => {
    const prompt = buildMultiStylePrompt('test content', 3, 0.8)
    expect(prompt).toContain('Blend')
    expect(prompt).toContain('3 reference images')
  })

  it('should mention first reference has highest influence', () => {
    const prompt = buildMultiStylePrompt('test', 2, 0.8)
    expect(prompt).toContain('first reference')
    expect(prompt).toContain('highest influence')
  })

  it('should work without content description', () => {
    const prompt = buildMultiStylePrompt(undefined, 2, 0.8)
    expect(prompt).toContain('Transform')
    expect(prompt).toContain('content image')
  })
})

describe('analyzeTextOnlyResponse', () => {
  it('should detect content policy refusal', () => {
    const result = analyzeTextOnlyResponse(
      'I cannot generate that image due to policy restrictions.'
    )
    expect(result.reason).toBe('Content policy restriction')
    expect(result.retryable).toBe(false)
  })

  it('should detect technical errors', () => {
    const result = analyzeTextOnlyResponse('An error occurred during generation.')
    expect(result.reason).toBe('Technical error')
    expect(result.retryable).toBe(true)
  })

  it('should detect rate limiting', () => {
    const result = analyzeTextOnlyResponse('Rate limit exceeded. Please wait.')
    expect(result.reason).toBe('Rate limit exceeded')
    expect(result.retryable).toBe(true)
  })

  it('should handle unknown responses', () => {
    const result = analyzeTextOnlyResponse('Some unexpected message')
    expect(result.reason).toBe('Unknown API response')
    expect(result.retryable).toBe(true)
  })
})

describe('parseStyleAnalysisResponse', () => {
  it('should extract hex colors', () => {
    const response = parseStyleAnalysisResponse('Colors: #FF5733, #33FF57, #3357FF')
    expect(response.extractedPalette).toContain('#FF5733')
    expect(response.extractedPalette).toContain('#33FF57')
  })

  it('should detect complexity level', () => {
    const highComplexity = parseStyleAnalysisResponse(
      'This is a high complexity style with intricate details.'
    )
    expect(highComplexity.styleComplexity).toBe('high')

    // Note: 'simple' triggers low, but need to avoid 'complexity' word which contains 'complex'
    const lowComplexity = parseStyleAnalysisResponse('Simple minimalist style.')
    expect(lowComplexity.styleComplexity).toBe('low')
  })

  it('should detect textures', () => {
    const response = parseStyleAnalysisResponse('Features impasto brushwork with smooth gradients.')
    expect(response.dominantTextures).toContain('impasto')
    expect(response.dominantTextures).toContain('smooth')
  })

  it('should detect techniques', () => {
    const response = parseStyleAnalysisResponse('Uses pointillism and impressionism techniques.')
    expect(response.detectedTechniques).toContain('pointillism')
    expect(response.detectedTechniques).toContain('impressionism')
  })

  it('should detect mood', () => {
    const response = parseStyleAnalysisResponse('Creates a serene and peaceful atmosphere.')
    expect(response.moodDescriptors).toContain('serene')
    expect(response.moodDescriptors).toContain('peaceful')
  })

  it('should always return analyzed: true', () => {
    const response = parseStyleAnalysisResponse('Any response')
    expect(response.analyzed).toBe(true)
  })
})

describe('calculateTimeout', () => {
  it('should return standard timeout for 2k', () => {
    expect(calculateTimeout('2k')).toBe(PERFORMANCE_GUARDS.standardTimeout)
  })

  it('should return high-res timeout for 4k', () => {
    expect(calculateTimeout('4k')).toBe(PERFORMANCE_GUARDS.highResTimeout)
  })
})

describe('generateOutputFilename', () => {
  it('should use custom filename when provided', () => {
    const filename = generateOutputFilename('my-image', 'png')
    expect(filename).toBe('my-image.png')
  })

  it('should add extension if missing', () => {
    const filename = generateOutputFilename('my-image', 'jpeg')
    expect(filename).toBe('my-image.jpeg')
  })

  it('should not double extension', () => {
    const filename = generateOutputFilename('my-image.png', 'png')
    expect(filename).toBe('my-image.png')
  })

  it('should generate timestamp filename when no custom name', () => {
    const filename = generateOutputFilename(undefined, 'webp')
    expect(filename).toMatch(/^style-transfer-\d+\.webp$/)
  })

  it('should sanitize dangerous filenames', () => {
    const filename = generateOutputFilename('../../../evil', 'png')
    expect(filename).not.toContain('..')
  })
})
