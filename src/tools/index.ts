/**
 * Tool Registry
 *
 * Central registry for all MCP tools.
 * Provides tool discovery and handler lookup.
 *
 * @module tools
 */

import type { Tool } from '@modelcontextprotocol/sdk/types.js'
import { type ToolDescriptionConfig, buildToolDescription } from './shared/description-builder'
import { zodToMcpInputSchema } from './shared/schema-utils'
import {
  type ToolDefinition,
  type ToolHandler,
  type ToolName,
  ToolNames,
  isValidToolName,
  validateToolNameFormat,
} from './types'

import { analyzeImageSchema } from './analyze-image/schema'
import { blendImagesSchema } from './blend-images/schema'
import { convertImageSchema } from './convert-image/schema'
import { editImageSchema } from './edit-image/schema'
import { generateCharacterSetSchema } from './generate-character-set/schema'
import { generateIconSchema } from './generate-icon/schema'
import { generateImageProSchema } from './generate-image-pro/schema'
// Import schemas
import { generateImageSchema } from './generate-image/schema'
import { generateInfographicSchema } from './generate-infographic/schema'
import { generateLogoSchema } from './generate-logo/schema'
import { generateProductSchema } from './generate-product/schema'
import { generateSocialMediaSchema } from './generate-social-media/schema'
import { generateUgcSchema } from './generate-ugc/schema'
import { removeBackgroundSchema } from './remove-background/schema'
import { resizeImageSchema } from './resize-image/schema'
import { styleTransferSchema } from './style-transfer/schema'

// Tool description configurations following ADR-003
const toolDescriptions: Record<ToolName, ToolDescriptionConfig> = {
  [ToolNames.GENERATE_IMAGE]: {
    useCase:
      'Generate images from simple text prompts with automatic prompt enhancement for professional results.',
    whenToUse: [
      'User wants a quick image from a simple description',
      'No advanced parameters are needed',
      'User is not a prompt engineering expert',
    ],
    notFor: [
      { scenario: 'Fine-grained control over image parameters', alternative: 'generate_image_pro' },
      { scenario: 'Editing existing images', alternative: 'edit_image' },
      { scenario: 'Format conversion only', alternative: 'convert_image' },
    ],
    example: 'Create a hero image for a coffee shop website',
    chainWith:
      'IMPORTANT: If user requests specific pixel dimensions (e.g., 1080x1350, 800x600), ALWAYS chain with resize_image after generation. Use aspectRatio for proportion control, then resize_image for exact pixel dimensions.',
  },
  [ToolNames.GENERATE_IMAGE_PRO]: {
    useCase:
      'Generate images with full control over all parameters for power users and precise requirements.',
    whenToUse: [
      'Need specific aspect ratio, size, or compression settings',
      'Working with reference images or character consistency',
      'Precise control over output format and quality is required',
      'Professional or technical use requiring all available options',
    ],
    notFor: [
      {
        scenario: 'Simple image generation without specific requirements',
        alternative: 'generate_image',
      },
      { scenario: 'Modifying existing images', alternative: 'edit_image' },
    ],
    example: 'Generate a 4K product photo in 16:9 aspect ratio with WebP lossless output',
    chainWith:
      'IMPORTANT: If user requests specific pixel dimensions (e.g., 1080x1350, 800x600), ALWAYS chain with resize_image after generation. Use aspectRatio for proportion control, then resize_image for exact pixel dimensions.',
  },
  [ToolNames.EDIT_IMAGE]: {
    useCase: 'Edit existing images using natural language instructions.',
    whenToUse: [
      'Modifying an existing image',
      'Adding or removing elements from a photo',
      'Changing backgrounds or styles',
      'Enhancing or retouching images',
    ],
    notFor: [
      { scenario: 'Creating new images from scratch', alternative: 'generate_image' },
      { scenario: 'Format conversion without AI changes', alternative: 'convert_image' },
    ],
    example: 'Remove the background from this product photo',
  },
  [ToolNames.CONVERT_IMAGE]: {
    useCase: 'Convert images between formats without AI processing.',
    whenToUse: [
      'Converting image format (PNG to WebP, JPEG to PNG, etc.)',
      'Optimizing file size with compression settings',
      'Batch format standardization',
    ],
    notFor: [
      { scenario: 'AI-powered image generation', alternative: 'generate_image' },
      { scenario: 'Content modification with AI', alternative: 'edit_image' },
    ],
    example: 'Convert photo.png to WebP format with 80% quality',
  },
  [ToolNames.RESIZE_IMAGE]: {
    useCase: 'Resize images to specific dimensions without AI processing.',
    whenToUse: [
      'Scaling images to specific width/height',
      'Creating thumbnails or previews',
      'Fitting images within size constraints',
      'Batch resizing for web optimization',
    ],
    notFor: [
      { scenario: 'AI-powered image generation', alternative: 'generate_image' },
      { scenario: 'Content modification with AI', alternative: 'edit_image' },
      { scenario: 'Format conversion only', alternative: 'convert_image' },
    ],
    example: "resize_image inputPath='./photo.jpg' width=800 height=600 fit='cover'",
  },
  [ToolNames.GENERATE_LOGO]: {
    useCase:
      'Generate professional logos with text support and multiple style options for branding.',
    whenToUse: [
      'Creating a logo for a business or brand',
      'Need text-integrated logo design',
      'Want specific brand colors in the logo',
      'Need icon-only logo (no text)',
    ],
    notFor: [
      { scenario: 'Simple icons without branding context', alternative: 'generate_image' },
      { scenario: 'General images not for branding', alternative: 'generate_image' },
      { scenario: 'Editing existing logos', alternative: 'edit_image' },
    ],
    example:
      "generate_logo businessName='TechStart' tagline='Innovation Made Simple' style='modern'",
    chainWith:
      'If user requests specific pixel dimensions for the logo, chain with resize_image after generation.',
  },
  [ToolNames.GENERATE_ICON]: {
    useCase:
      'Generate icons, avatars, and stickers - small visual assets optimized for clarity at small sizes.',
    whenToUse: [
      'Creating app or website icons',
      'Generating user avatars or profile pictures',
      'Creating stickers for messaging apps',
      'Need small, recognizable visual assets',
    ],
    notFor: [
      { scenario: 'Logos with text or business branding', alternative: 'generate_logo' },
      { scenario: 'Large detailed images', alternative: 'generate_image' },
      { scenario: 'Editing existing icons', alternative: 'edit_image' },
    ],
    example: "generate_icon description='shopping cart' purpose='icon' style='outlined'",
    chainWith:
      'If user requests specific pixel dimensions for icons (e.g., 512x512, 192x192), chain with resize_image after generation.',
  },
  [ToolNames.GENERATE_PRODUCT]: {
    useCase:
      'Generate professional e-commerce product photography that drives purchases with automatic style optimization.',
    whenToUse: [
      'Creating product photos for online stores',
      'Need marketplace-compliant images (Amazon, Shopee, Tokopedia)',
      'Want consistent catalog photography',
      'Need category-optimized shots (food, fashion, electronics, jewelry, furniture)',
    ],
    notFor: [
      { scenario: 'Artistic or creative images', alternative: 'generate_image' },
      { scenario: 'Logos or branding assets', alternative: 'generate_logo' },
      { scenario: 'Icons or small visual assets', alternative: 'generate_icon' },
      { scenario: 'Editing existing product photos', alternative: 'edit_image' },
    ],
    example: "generate_product productDescription='handmade leather wallet' style='premium'",
    chainWith:
      'If user requests specific pixel dimensions for marketplace requirements, chain with resize_image after generation.',
  },
  [ToolNames.GENERATE_SOCIAL_MEDIA]: {
    useCase:
      'Generate platform-optimized social media content with correct dimensions and engagement-focused styling.',
    whenToUse: [
      'Creating content for Instagram, TikTok, YouTube, Twitter, LinkedIn, Facebook, Pinterest',
      'Need platform-specific aspect ratios automatically applied',
      'Want scroll-stopping, engagement-optimized visuals',
      'Need text-safe zones for overlay design',
    ],
    notFor: [
      { scenario: 'E-commerce product photography', alternative: 'generate_product' },
      { scenario: 'Logos or branding assets', alternative: 'generate_logo' },
      { scenario: 'General artistic images', alternative: 'generate_image' },
      { scenario: 'Editing existing social media images', alternative: 'edit_image' },
    ],
    example: "generate_social_media content='summer sale announcement' platform='instagram-post'",
    chainWith:
      'If user requests specific pixel dimensions beyond platform defaults, chain with resize_image after generation.',
  },
  [ToolNames.GENERATE_UGC]: {
    useCase:
      'Generate authentic user-generated content style images that look natural, relatable, and not AI-generated.',
    whenToUse: [
      'Creating UGC-style content for marketing campaigns',
      'Need authentic, smartphone-quality aesthetic',
      'Want relatable, casual content that connects with audiences',
      'Creating unboxing, lifestyle, review, or testimonial-style visuals',
      'Need diverse, realistic scenarios (home, cafe, gym, outdoor, etc.)',
    ],
    notFor: [
      { scenario: 'Polished product photography', alternative: 'generate_product' },
      { scenario: 'Professional social media graphics', alternative: 'generate_social_media' },
      { scenario: 'Logos or branding assets', alternative: 'generate_logo' },
      { scenario: 'Editing existing UGC images', alternative: 'edit_image' },
    ],
    example:
      "generate_ugc description='person enjoying morning coffee' scenario='lifestyle' setting='home'",
    chainWith:
      'If user requests specific pixel dimensions, chain with resize_image after generation.',
  },
  [ToolNames.REMOVE_BACKGROUND]: {
    useCase:
      'Remove backgrounds from images to create transparent PNGs for product shots, portraits, and design assets.',
    whenToUse: [
      'Creating transparent product images for e-commerce',
      'Removing backgrounds from portraits or headshots',
      'Preparing images for compositing or design work',
      'Converting product photos to transparent PNGs',
    ],
    notFor: [
      { scenario: 'Adding new backgrounds to images', alternative: 'edit_image' },
      { scenario: 'General image editing', alternative: 'edit_image' },
      { scenario: 'Format conversion without background removal', alternative: 'convert_image' },
    ],
    example: "remove_background imagePath='/path/to/product.jpg'",
  },
  [ToolNames.ANALYZE_IMAGE]: {
    useCase:
      'Analyze images using AI vision to generate descriptions, alt-text, tags, or detailed semantic analysis.',
    whenToUse: [
      'Generating accessible alt-text for images',
      'Creating image descriptions for content management',
      'Auto-tagging images for organization and search',
      'Getting detailed semantic analysis of image content',
      'Extracting text from images (OCR)',
    ],
    notFor: [
      { scenario: 'Generating new images', alternative: 'generate_image' },
      { scenario: 'Editing or modifying images', alternative: 'edit_image' },
      { scenario: 'Removing backgrounds', alternative: 'remove_background' },
    ],
    example: "analyze_image imagePath='/path/to/photo.jpg' analysisType='description'",
  },
  [ToolNames.BLEND_IMAGES]: {
    useCase:
      'Blend multiple images together using AI-powered composition with various blend modes (seamless, collage, double-exposure, overlay).',
    whenToUse: [
      'Combining 2-4 images into a single composition',
      'Creating seamless blends or artistic collages',
      'Making double-exposure effects',
      'Overlaying images with natural transitions',
    ],
    notFor: [
      { scenario: 'Editing a single image', alternative: 'edit_image' },
      { scenario: 'Generating images from scratch', alternative: 'generate_image' },
      { scenario: 'Simple format conversion', alternative: 'convert_image' },
      { scenario: 'Removing backgrounds only', alternative: 'remove_background' },
    ],
    example:
      "blend_images imagePaths=['./bg.jpg', './subject.png'] instruction='Place subject on background' blendMode='seamless'",
  },
  [ToolNames.GENERATE_INFOGRAPHIC]: {
    useCase:
      'Generate AI-powered infographic images from content descriptions with customizable styles, layouts, and branding.',
    whenToUse: [
      'Creating visual summaries of data, processes, or concepts',
      'Generating infographics for presentations or social media',
      'Visualizing comparisons, timelines, or step-by-step guides',
      'Creating branded infographics with specific colors and fonts',
    ],
    notFor: [
      { scenario: 'Simple image generation without data/content', alternative: 'generate_image' },
      { scenario: 'Editing existing infographics', alternative: 'edit_image' },
      { scenario: 'Logo or icon creation', alternative: 'generate_logo' },
      { scenario: 'Product photography', alternative: 'generate_product' },
    ],
    example:
      "generate_infographic content='5 steps to improve productivity: 1. Set goals 2. Prioritize tasks 3. Eliminate distractions 4. Take breaks 5. Review progress' style='corporate' layout='vertical'",
    chainWith:
      'If user requests specific pixel dimensions, chain with resize_image after generation.',
  },
  [ToolNames.GENERATE_CHARACTER_SET]: {
    useCase:
      'Generate consistent character images across multiple poses and expressions for character series, mascots, or visual narratives.',
    whenToUse: [
      'Creating character turnarounds (front, side, back views)',
      'Generating expression sheets for the same character',
      'Building consistent mascots or characters across multiple images',
      'Creating sprite sheets for games or animations',
    ],
    notFor: [
      { scenario: 'Single character image without multiple poses', alternative: 'generate_image' },
      { scenario: 'Editing existing character images', alternative: 'edit_image' },
      { scenario: 'Style transfer between images', alternative: 'style_transfer' },
    ],
    example:
      "generate_character_set characterDescription='friendly robot mascot with blue eyes' poses=['front', 'waving', 'thinking'] style='cartoon'",
    chainWith:
      'If user requests specific pixel dimensions for character images, chain with resize_image after generation.',
  },
  [ToolNames.STYLE_TRANSFER]: {
    useCase:
      'Apply artistic style from a reference image to new or existing content while preserving the content structure.',
    whenToUse: [
      'Applying artistic styles to new image generations',
      'Transforming existing images with a reference style',
      'Creating consistent visual aesthetics across multiple images',
      'Blending multiple style references together',
      'Analyzing style characteristics before generation',
    ],
    notFor: [
      { scenario: 'Character consistency across poses', alternative: 'generate_character_set' },
      { scenario: 'Simple image editing', alternative: 'edit_image' },
      {
        scenario: 'Generating images from scratch without style reference',
        alternative: 'generate_image',
      },
    ],
    example:
      "style_transfer referenceStyleImage='./van-gogh.jpg' contentDescription='mountain landscape at sunset' styleStrength=0.8",
    chainWith:
      'If user requests specific pixel dimensions for styled images, chain with resize_image after generation.',
  },
}

/**
 * Placeholder handler for generate_image.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * The placeholder exists to satisfy the registry type requirements.
 * If you see "not initialized" errors, ensure initialize() was called on the MCP server.
 */
const generateImageHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_image_pro.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateImageProHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Stub handler for edit_image - placeholder that gets replaced at runtime.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const editImageHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for convert_image.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const convertImageHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for resize_image.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const resizeImageHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_logo.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateLogoHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_icon.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateIconHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_product.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateProductHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_social_media.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateSocialMediaHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_ugc.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateUgcHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for remove_background.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const removeBackgroundHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for analyze_image.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const analyzeImageHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for blend_images.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const blendImagesHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_infographic.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateInfographicHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for generate_character_set.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const generateCharacterSetHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Placeholder handler for style_transfer.
 * IMPORTANT: This is replaced at runtime by mcpServer.initialize() with the actual handler.
 * See generateImageHandler comment for details.
 */
const styleTransferHandler: ToolHandler = async () => {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          error: 'ServerNotInitializedError',
          message: 'Tool handler not initialized. Call MCPServer.initialize() first.',
          code: 'SERVER_NOT_INITIALIZED',
          suggestion: 'Ensure the MCP server is properly initialized before calling tools.',
          retryable: false,
        }),
      },
    ],
    isError: true,
  }
}

/**
 * Internal tool registry
 */
const toolRegistry: Map<ToolName, ToolDefinition> = new Map([
  [
    ToolNames.GENERATE_IMAGE,
    {
      tool: {
        name: ToolNames.GENERATE_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_IMAGE]),
        inputSchema: zodToMcpInputSchema(generateImageSchema, 'GenerateImageInput'),
      },
      handler: generateImageHandler,
      metadata: {
        category: 'generation',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_IMAGE_PRO,
    {
      tool: {
        name: ToolNames.GENERATE_IMAGE_PRO,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_IMAGE_PRO]),
        inputSchema: zodToMcpInputSchema(generateImageProSchema, 'GenerateImageProInput'),
      },
      handler: generateImageProHandler,
      metadata: {
        category: 'generation',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
  [
    ToolNames.EDIT_IMAGE,
    {
      tool: {
        name: ToolNames.EDIT_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.EDIT_IMAGE]),
        inputSchema: zodToMcpInputSchema(editImageSchema, 'EditImageInput'),
      },
      handler: editImageHandler,
      metadata: {
        category: 'editing',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
  [
    ToolNames.CONVERT_IMAGE,
    {
      tool: {
        name: ToolNames.CONVERT_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.CONVERT_IMAGE]),
        inputSchema: zodToMcpInputSchema(convertImageSchema, 'ConvertImageInput'),
      },
      handler: convertImageHandler,
      metadata: {
        category: 'conversion',
        phase: 1,
        experimental: false,
        addedInVersion: '1.0.0',
      },
    },
  ],
  [
    ToolNames.RESIZE_IMAGE,
    {
      tool: {
        name: ToolNames.RESIZE_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.RESIZE_IMAGE]),
        inputSchema: zodToMcpInputSchema(resizeImageSchema, 'ResizeImageInput'),
      },
      handler: resizeImageHandler,
      metadata: {
        category: 'conversion',
        phase: 1,
        experimental: false,
        addedInVersion: '1.7.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_LOGO,
    {
      tool: {
        name: ToolNames.GENERATE_LOGO,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_LOGO]),
        inputSchema: zodToMcpInputSchema(generateLogoSchema, 'GenerateLogoInput'),
      },
      handler: generateLogoHandler,
      metadata: {
        category: 'generation',
        phase: 2,
        experimental: false,
        addedInVersion: '1.1.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_ICON,
    {
      tool: {
        name: ToolNames.GENERATE_ICON,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_ICON]),
        inputSchema: zodToMcpInputSchema(generateIconSchema, 'GenerateIconInput'),
      },
      handler: generateIconHandler,
      metadata: {
        category: 'generation',
        phase: 2,
        experimental: false,
        addedInVersion: '1.1.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_PRODUCT,
    {
      tool: {
        name: ToolNames.GENERATE_PRODUCT,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_PRODUCT]),
        inputSchema: zodToMcpInputSchema(generateProductSchema, 'GenerateProductInput'),
      },
      handler: generateProductHandler,
      metadata: {
        category: 'generation',
        phase: 2,
        experimental: false,
        addedInVersion: '1.2.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_SOCIAL_MEDIA,
    {
      tool: {
        name: ToolNames.GENERATE_SOCIAL_MEDIA,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_SOCIAL_MEDIA]),
        inputSchema: zodToMcpInputSchema(generateSocialMediaSchema, 'GenerateSocialMediaInput'),
      },
      handler: generateSocialMediaHandler,
      metadata: {
        category: 'generation',
        phase: 2,
        experimental: false,
        addedInVersion: '1.2.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_UGC,
    {
      tool: {
        name: ToolNames.GENERATE_UGC,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_UGC]),
        inputSchema: zodToMcpInputSchema(generateUgcSchema, 'GenerateUgcInput'),
      },
      handler: generateUgcHandler,
      metadata: {
        category: 'generation',
        phase: 2,
        experimental: false,
        addedInVersion: '1.2.0',
      },
    },
  ],
  [
    ToolNames.REMOVE_BACKGROUND,
    {
      tool: {
        name: ToolNames.REMOVE_BACKGROUND,
        description: buildToolDescription(toolDescriptions[ToolNames.REMOVE_BACKGROUND]),
        inputSchema: zodToMcpInputSchema(removeBackgroundSchema, 'RemoveBackgroundInput'),
      },
      handler: removeBackgroundHandler,
      metadata: {
        category: 'editing',
        phase: 3,
        experimental: false,
        addedInVersion: '1.3.0',
      },
    },
  ],
  [
    ToolNames.ANALYZE_IMAGE,
    {
      tool: {
        name: ToolNames.ANALYZE_IMAGE,
        description: buildToolDescription(toolDescriptions[ToolNames.ANALYZE_IMAGE]),
        inputSchema: zodToMcpInputSchema(analyzeImageSchema, 'AnalyzeImageInput'),
      },
      handler: analyzeImageHandler,
      metadata: {
        category: 'utility',
        phase: 3,
        experimental: false,
        addedInVersion: '1.3.0',
      },
    },
  ],
  [
    ToolNames.BLEND_IMAGES,
    {
      tool: {
        name: ToolNames.BLEND_IMAGES,
        description: buildToolDescription(toolDescriptions[ToolNames.BLEND_IMAGES]),
        inputSchema: zodToMcpInputSchema(blendImagesSchema, 'BlendImagesInput'),
      },
      handler: blendImagesHandler,
      metadata: {
        category: 'editing',
        phase: 3,
        experimental: false,
        addedInVersion: '1.4.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_INFOGRAPHIC,
    {
      tool: {
        name: ToolNames.GENERATE_INFOGRAPHIC,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_INFOGRAPHIC]),
        inputSchema: zodToMcpInputSchema(generateInfographicSchema, 'GenerateInfographicInput'),
      },
      handler: generateInfographicHandler,
      metadata: {
        category: 'generation',
        phase: 3,
        experimental: false,
        addedInVersion: '1.5.0',
      },
    },
  ],
  [
    ToolNames.GENERATE_CHARACTER_SET,
    {
      tool: {
        name: ToolNames.GENERATE_CHARACTER_SET,
        description: buildToolDescription(toolDescriptions[ToolNames.GENERATE_CHARACTER_SET]),
        inputSchema: zodToMcpInputSchema(generateCharacterSetSchema, 'GenerateCharacterSetInput'),
      },
      handler: generateCharacterSetHandler,
      metadata: {
        category: 'generation',
        phase: 4,
        experimental: false,
        addedInVersion: '1.6.0',
      },
    },
  ],
  [
    ToolNames.STYLE_TRANSFER,
    {
      tool: {
        name: ToolNames.STYLE_TRANSFER,
        description: buildToolDescription(toolDescriptions[ToolNames.STYLE_TRANSFER]),
        inputSchema: zodToMcpInputSchema(styleTransferSchema, 'StyleTransferInput'),
      },
      handler: styleTransferHandler,
      metadata: {
        category: 'generation',
        phase: 4,
        experimental: false,
        addedInVersion: '1.6.0',
      },
    },
  ],
])

/**
 * Gets all registered tools for MCP ListToolsResult
 *
 * @returns Array of Tool definitions for MCP
 */
export function getRegisteredTools(): Tool[] {
  return Array.from(toolRegistry.values()).map((def) => def.tool)
}

/**
 * Gets a tool handler by name
 *
 * @param name - The tool name to look up
 * @returns The tool handler or undefined if not found
 */
export function getToolHandler(name: string): ToolHandler | undefined {
  // Security: validate tool name format
  if (!validateToolNameFormat(name)) {
    return undefined
  }

  if (!isValidToolName(name)) {
    return undefined
  }

  const definition = toolRegistry.get(name)
  return definition?.handler
}

/**
 * Gets a complete tool definition by name
 *
 * @param name - The tool name to look up
 * @returns The complete tool definition or undefined
 */
export function getToolDefinition(name: string): ToolDefinition | undefined {
  if (!isValidToolName(name)) {
    return undefined
  }
  return toolRegistry.get(name)
}

/**
 * Gets all tool definitions (for testing/inspection)
 *
 * @returns Array of all tool definitions
 */
export function getAllToolDefinitions(): ToolDefinition[] {
  return Array.from(toolRegistry.values())
}

/**
 * Registers a custom tool handler (for testing or dynamic registration)
 *
 * @param name - Tool name (must be valid and already registered)
 * @param handler - New handler to register
 * @returns true if successful, false if tool not found
 */
export function registerToolHandler(name: ToolName, handler: ToolHandler): boolean {
  const definition = toolRegistry.get(name)
  if (!definition) {
    return false
  }

  toolRegistry.set(name, {
    ...definition,
    handler,
  })
  return true
}

// Re-export types and utilities
export {
  type ToolDefinition,
  type ToolHandler,
  type ToolName,
  type ToolCategory,
  type ToolPhase,
  type ToolMetadata,
  ToolNames,
  isValidToolName,
  validateToolNameFormat,
} from './types'

export { buildToolDescription, type ToolDescriptionConfig } from './shared/description-builder'
export { zodToMcpInputSchema } from './shared/schema-utils'
