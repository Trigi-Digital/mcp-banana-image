/**
 * Sensitive data redaction utilities
 *
 * Provides functions to redact sensitive information from logs
 */

/**
 * Patterns for detecting sensitive data in strings
 */
const SENSITIVE_PATTERNS = [
  /GEMINI_API_KEY=([^\s]+)/gi,
  /api[_-]?key[^\s]*[:=]\s*([^\s]+)/gi,
  /password[^\s]*[:=]\s*([^\s]+)/gi,
  /bearer\s+([a-zA-Z0-9\-._~+/]+=*)/gi,
  /secret[^\s]*[:=]\s*([^\s]+)/gi,
  /token[^\s]*[:=]\s*([^\s]+)/gi,
  /authorization[^\s]*[:=]\s*([^\s]+)/gi,
  /auth[^\s]*[:=]\s*([^\s]+)/gi,
  /credential[^\s]*[:=]\s*([^\s]+)/gi,
]

/**
 * URL patterns to redact
 */
const URL_PATTERNS = [/(https?:\/\/[^\s]+)/gi]

/**
 * Personal information patterns to filter
 */
const FILTER_PATTERNS = [
  /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, // Credit card numbers
  /\b\d{3}-\d{2}-\d{4}\b/g, // SSN
  /\b(?:\+?1[-.]?)?\(?\d{3}\)?[-.]?\d{3}[-.]?\d{4}\b/g, // Phone numbers
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/gi, // Emails
]

/**
 * Keys that indicate sensitive data (case-insensitive)
 */
const SENSITIVE_KEYS = [
  'apikey',
  'api_key',
  'api-key',
  'token',
  'secret',
  'password',
  'credential',
  'authorization',
  'auth',
  'gemini_api_key',
  'gemini-api-key',
  'bearer',
]

/**
 * Sanitize a string by redacting sensitive information
 * @param input String to sanitize
 * @returns Sanitized string with sensitive data redacted
 */
export function sanitizeString(input: string): string {
  let sanitized = input

  // Redact sensitive data patterns (API keys, passwords, etc.)
  for (const pattern of SENSITIVE_PATTERNS) {
    sanitized = sanitized.replace(pattern, (match, group1) => match.replace(group1, '[REDACTED]'))
  }

  // Additional broad filter for API key-like strings in text
  sanitized = sanitized.replace(/\bapi[_-]?key\b/gi, '[REDACTED]')
  sanitized = sanitized.replace(/\bgemini[_-]?api[_-]?key\b/gi, '[REDACTED]')

  // Remove long alphanumeric strings that might be API keys or secrets
  sanitized = sanitized.replace(/\b[A-Za-z0-9]{20,}\b/g, '[REDACTED]')

  // Redact URLs with specific label
  for (const pattern of URL_PATTERNS) {
    sanitized = sanitized.replace(pattern, '[URL_REDACTED]')
  }

  // Filter personal information patterns
  for (const pattern of FILTER_PATTERNS) {
    sanitized = sanitized.replace(pattern, '[FILTERED]')
  }

  return sanitized
}

/**
 * Check if a key name indicates sensitive data
 * @param key Object key to check
 * @returns True if the key indicates sensitive data
 */
export function isSensitiveKey(key: string): boolean {
  const lowerKey = key.toLowerCase()
  return SENSITIVE_KEYS.some((sensitiveKey) => lowerKey.includes(sensitiveKey))
}

/**
 * Sanitize metadata object by redacting sensitive information
 * @param metadata Metadata object to sanitize
 * @returns Sanitized metadata object
 */
export function sanitizeMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(metadata)) {
    if (isSensitiveKey(key)) {
      sanitized[key] = '[REDACTED]'
    } else if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value)
    } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      sanitized[key] = sanitizeMetadata(value as Record<string, unknown>)
    } else {
      sanitized[key] = value
    }
  }

  return sanitized
}
