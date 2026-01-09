/**
 * Backward-compatible re-export from src/core/providers
 *
 * This file provides backward compatibility for existing code that imports
 * from src/api/geminiTextClient. All functionality is now implemented in
 * src/core/providers/gemini/gemini-text.ts
 *
 * @deprecated Import from 'src/core/providers' instead
 */

// Re-export types with old names as aliases
export {
  createGeminiTextClient,
  resetGeminiTextClient,
  type GenerationConfig,
  type TextProvider as GeminiTextClient,
} from 'src/core/providers'
