/**
 * Tests for Core Module barrel exports
 *
 * Verifies that all expected exports are available from the core module.
 */

import * as Core from '../index'

describe('core module exports', () => {
  describe('contracts exports', () => {
    it('should export ImageProvider type guard', () => {
      expect(typeof Core.isImageProvider).toBe('function')
    })

    it('should export GenerationParams type guard', () => {
      expect(typeof Core.isGenerationParams).toBe('function')
    })

    it('should export GenerationResult type guard', () => {
      expect(typeof Core.isGenerationResult).toBe('function')
    })
  })

  describe('providers exports', () => {
    it('should export createGeminiClient factory', () => {
      expect(typeof Core.createGeminiClient).toBe('function')
    })

    it('should export resetGeminiClient', () => {
      expect(typeof Core.resetGeminiClient).toBe('function')
    })

    it('should export createGeminiTextClient factory', () => {
      expect(typeof Core.createGeminiTextClient).toBe('function')
    })

    it('should export resetGeminiTextClient', () => {
      expect(typeof Core.resetGeminiTextClient).toBe('function')
    })

    it('should export createImageProvider factory', () => {
      expect(typeof Core.createImageProvider).toBe('function')
    })

    it('should export createTextProvider factory', () => {
      expect(typeof Core.createTextProvider).toBe('function')
    })

    it('should export validateEndpointUrl', () => {
      expect(typeof Core.validateEndpointUrl).toBe('function')
    })

    it('should export resetAllProviders', () => {
      expect(typeof Core.resetAllProviders).toBe('function')
    })

    it('should export ProviderValidationError class', () => {
      expect(Core.ProviderValidationError).toBeDefined()
      expect(typeof Core.ProviderValidationError).toBe('function')
    })
  })

  describe('retry handler exports', () => {
    it('should export withRetry', () => {
      expect(typeof Core.withRetry).toBe('function')
    })

    it('should export isRetryableError', () => {
      expect(typeof Core.isRetryableError).toBe('function')
    })

    it('should export calculateBackoffDelay', () => {
      expect(typeof Core.calculateBackoffDelay).toBe('function')
    })

    it('should export sleep', () => {
      expect(typeof Core.sleep).toBe('function')
    })

    it('should export DEFAULT_RETRY_CONFIG', () => {
      expect(Core.DEFAULT_RETRY_CONFIG).toBeDefined()
      expect(Core.DEFAULT_RETRY_CONFIG.maxAttempts).toBe(3)
      expect(Core.DEFAULT_RETRY_CONFIG.baseDelayMs).toBe(1000)
      expect(Core.DEFAULT_RETRY_CONFIG.maxDelayMs).toBe(10000)
    })
  })
})
