/**
 * Documentation validation script
 *
 * Validates that documentation matches current schema definitions.
 * Run with: npx tsx scripts/validate-docs.ts
 *
 * @module scripts/validate-docs
 */

import * as fs from 'node:fs'
import * as path from 'node:path'

// Schema constants from generate-image/schema.ts
const EXPECTED_ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
]

const EXPECTED_OUTPUT_FORMATS = ['png', 'jpeg', 'webp', 'avif']

const EXPECTED_COMPRESSION_PRESETS = ['lossless', 'high', 'balanced', 'maximum']

const EXPECTED_IMAGE_SIZES = ['2K', '4K']

const EXPECTED_STYLE_PRESETS = [
  'photorealistic',
  'illustration',
  '3d-render',
  'anime',
  'watercolor',
  'oil-painting',
  'sketch',
  'pixel-art',
]

const EXPECTED_ERROR_CODES = [
  // Core error codes from src/shared/result-types.ts
  'INPUT_VALIDATION_ERROR',
  'SECURITY_ERROR',
  'FILE_OPERATION_ERROR',
  'GEMINI_API_ERROR',
  'NETWORK_ERROR',
  'CONFIG_ERROR',
  // HTTP Transport error codes
  'SESSION_NOT_FOUND',
  'SESSION_LIMIT_EXCEEDED',
  'AUTHENTICATION_FAILED',
  'PORT_IN_USE',
  'HTTP_TRANSPORT_ERROR',
]

interface ValidationResult {
  file: string
  passed: boolean
  errors: string[]
  warnings: string[]
}

function validateDocFile(filePath: string): ValidationResult {
  const result: ValidationResult = {
    file: filePath,
    passed: true,
    errors: [],
    warnings: [],
  }

  if (!fs.existsSync(filePath)) {
    result.passed = false
    result.errors.push(`File not found: ${filePath}`)
    return result
  }

  const content = fs.readFileSync(filePath, 'utf-8')

  // Check for "Last verified" date
  if (!content.includes('Last verified:')) {
    result.warnings.push('Missing "Last verified" date')
  }

  // Check aspect ratios in API docs
  if (filePath.includes('generate-image')) {
    for (const ratio of EXPECTED_ASPECT_RATIOS) {
      if (!content.includes(ratio)) {
        result.warnings.push(`Missing aspect ratio: ${ratio}`)
      }
    }

    for (const format of EXPECTED_OUTPUT_FORMATS) {
      if (!content.includes(format)) {
        result.warnings.push(`Missing output format: ${format}`)
      }
    }
  }

  // Check error codes in error reference
  if (filePath.includes('errors.md')) {
    for (const code of EXPECTED_ERROR_CODES) {
      if (!content.includes(code)) {
        result.errors.push(`Missing error code: ${code}`)
        result.passed = false
      }
    }
  }

  return result
}

function main(): void {
  const docsDir = path.join(process.cwd(), 'docs')

  const filesToValidate = [
    path.join(docsDir, 'quick-start.md'),
    path.join(docsDir, 'api', 'README.md'),
    path.join(docsDir, 'api', 'generate-image.md'),
    path.join(docsDir, 'api', 'generate-image-pro.md'),
    path.join(docsDir, 'troubleshooting', 'errors.md'),
  ]

  console.log('Documentation Validation')
  console.log('========================\n')

  let allPassed = true
  const results: ValidationResult[] = []

  for (const file of filesToValidate) {
    const result = validateDocFile(file)
    results.push(result)

    const status = result.passed ? '✓' : '✗'
    const relativePath = path.relative(process.cwd(), file)
    console.log(`${status} ${relativePath}`)

    if (result.errors.length > 0) {
      allPassed = false
      for (const error of result.errors) {
        console.log(`  ✗ ERROR: ${error}`)
      }
    }

    if (result.warnings.length > 0) {
      for (const warning of result.warnings) {
        console.log(`  ⚠ WARNING: ${warning}`)
      }
    }
  }

  console.log('\n------------------------')
  console.log(`Validation ${allPassed ? 'PASSED' : 'FAILED'}`)

  if (!allPassed) {
    process.exit(1)
  }
}

main()
