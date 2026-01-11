/**
 * Generate Character Set Tool Types
 *
 * Type definitions specific to the generate_character_set tool.
 *
 * @module tools/generate-character-set/types
 */

/**
 * Character art style options
 */
export type CharacterStyle = 'cartoon' | 'realistic' | 'anime' | 'chibi' | 'pixel-art'

/**
 * Supported pose options
 */
export type CharacterPose =
  | 'front'
  | 'back'
  | 'side-left'
  | 'side-right'
  | 'three-quarter-left'
  | 'three-quarter-right'
  | 'sitting'
  | 'standing'
  | 'walking'
  | 'running'
  | 'waving'
  | 'pointing'
  | 'thinking'
  | 'celebrating'

/**
 * Supported expression options
 */
export type CharacterExpression =
  | 'neutral'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'surprised'
  | 'thinking'
  | 'confused'
  | 'excited'
  | 'worried'
  | 'laughing'
  | 'crying'
  | 'determined'
  | 'peaceful'

/**
 * Output format options
 */
export type OutputFormat = 'png' | 'jpeg' | 'webp'

/**
 * Aspect ratio options
 */
export type AspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4'

/**
 * Output resolution options
 */
export type OutputSize = '2k' | '4k'

/**
 * Output mode options
 */
export type OutputMode = 'individual' | 'sprite-sheet'

/**
 * Performance guards for character set generation
 */
export interface PerformanceGuards {
  /** Minimum character description length */
  minDescriptionLength: number
  /** Maximum character description length */
  maxDescriptionLength: number
  /** Maximum total items (poses + expressions) */
  maxTotalItems: number
  /** Total timeout in milliseconds */
  totalTimeout: number
  /** First image budget ratio (gets 25% of total) */
  firstImageBudgetRatio: number
  /** Delay between API calls in milliseconds */
  apiCallDelay: number
  /** Supported output formats */
  supportedFormats: readonly OutputFormat[]
  /** Default style */
  defaultStyle: CharacterStyle
  /** Default aspect ratio */
  defaultAspectRatio: AspectRatio
  /** Default size */
  defaultSize: OutputSize
  /** Default quality for JPEG/WebP */
  defaultQuality: number
  /** Default output format */
  defaultOutputFormat: OutputFormat
  /** Preview size in pixels */
  previewSize: number
  /** Maximum image dimensions */
  maxImageDimensions: number
  /** Maximum reference file size in bytes */
  maxReferenceFileSize: number
}

/**
 * Generated image result
 */
export interface GeneratedImage {
  /** Pose or expression name */
  name: string
  /** Type of generation */
  type: 'pose' | 'expression'
  /** Generated image buffer */
  buffer: Buffer
  /** Output file path */
  outputPath: string
  /** Whether generation succeeded */
  success: boolean
  /** Error message if failed */
  error?: string
}

/**
 * Character set response metadata
 */
export interface CharacterSetMetadata {
  processingTime: string
  characterDescription: string
  style: CharacterStyle
  totalGenerated: number
  totalFailed: number
  poses: string[]
  expressions: string[]
  outputPaths: string[]
  aspectRatio: AspectRatio
  size: OutputSize
  outputFormat: OutputFormat
  warnings?: string[]
  failedItems?: Record<string, string>
  schemaVersion: '1.0.0'
}

/**
 * Character set response structure
 */
export interface CharacterSetResponse {
  schemaVersion: '1.0.0'
  success: boolean
  partial?: boolean
  metadata: CharacterSetMetadata
  warnings?: string[]
}

/**
 * Preview response structure
 */
export interface PreviewResponse {
  schemaVersion: '1.0.0'
  success: boolean
  preview: true
  confirmationToken: string
  previewImagePath: string
  estimatedFullGenerationTime: string
  totalImages: number
}

/**
 * Character set error codes
 */
export type CharacterSetErrorCode =
  | 'CHARACTER_SET_DESCRIPTION_TOO_SHORT'
  | 'CHARACTER_SET_DESCRIPTION_TOO_LONG'
  | 'CHARACTER_SET_MAX_ITEMS_EXCEEDED'
  | 'CHARACTER_SET_INVALID_STYLE'
  | 'CHARACTER_SET_INVALID_POSE'
  | 'CHARACTER_SET_INVALID_EXPRESSION'
  | 'CHARACTER_SET_REFERENCE_NOT_FOUND'
  | 'CHARACTER_SET_REFERENCE_TOO_LARGE'
  | 'CHARACTER_SET_REFERENCE_INVALID_FORMAT'
  | 'CHARACTER_SET_REFERENCE_URL_NOT_ALLOWED'
  | 'CHARACTER_SET_REFERENCE_PATH_TRAVERSAL'
  | 'CHARACTER_SET_FIRST_IMAGE_FAILED'
  | 'CHARACTER_SET_API_ERROR'
  | 'CHARACTER_SET_TIMEOUT'
  | 'CHARACTER_SET_TEXT_ONLY_RESPONSE'
  | 'CHARACTER_SET_RATE_LIMIT'
  | 'CHARACTER_SET_CONTENT_BLOCKED'
