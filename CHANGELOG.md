# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- **BREAKING**: `remove_background` tool now requires `GEMINI_API_KEY` environment variable
  - Removed `@imgly/background-removal-node` dependency (~311 MB reduction)
  - Background removal now uses Gemini API exclusively
  - Docker image size reduced from ~923 MB to ~150-200 MB

### Removed

- `@imgly/background-removal-node` dependency (AGPL-3.0 licensed, 311 MB)
- `onnxruntime-node` transitive dependency
- Local ONNX model downloads for background removal

### Added

- This CHANGELOG.md file to track version history
- CONTRIBUTING.md with contributor guidelines
- Architecture Decision Records (ADRs) in docs/adr/

### Changed

- Documentation structure improved with cross-links

---

## [2.0.0] - 2026-01-17

### Major Release - 16 Specialized Tools

This is a major release that expands MCP Banana Image from 3 tools to **16 specialized tools** covering image generation, editing, analysis, and processing.

### Added - New Tools (12 new tools)

#### Image Generation Tools

- **`generate_logo`** - Professional logo generation
  - Business name and tagline support
  - 8 style presets: minimalist, vintage, modern, playful, corporate, elegant, bold, handwritten
  - Transparent background support
  - Primary/secondary brand colors
  - Multiple aspect ratio variants output

- **`generate_icon`** - Icon, avatar, and sticker generation
  - 3 purposes: icon, avatar, sticker
  - 6 styles: flat, outlined, filled, gradient, 3d, hand-drawn
  - Sizes: 16, 32, 64, 128, 256, 512px
  - Transparent background support

- **`generate_product`** - E-commerce product photography
  - 5 style presets: clean, warm, premium, rustic, minimal
  - 4 backgrounds: white, gradient, lifestyle, contextual
  - 4 lighting options: soft, dramatic, natural, studio
  - Platform compliance: Amazon, Shopee, Tokopedia
  - 6 product categories: food, fashion, electronics, jewelry, furniture, general

- **`generate_social_media`** - Platform-optimized social content
  - 9 platforms: Instagram (post/story/reel), TikTok, YouTube thumbnail, Twitter, LinkedIn, Facebook, Pinterest
  - Auto aspect ratio based on platform
  - Platform aliases (ig, fb, yt, etc.)
  - Text position for overlay safe zones
  - 5 visual styles: vibrant, minimal, professional, playful, bold

- **`generate_ugc`** - Authentic user-generated content
  - 7 scenarios: unboxing, lifestyle, review, testimonial, haul, tutorial, first-impression
  - 10 settings: home, outdoor, cafe, gym, office, kitchen, bedroom, street, park, restaurant
  - 7 moods: casual, excited, satisfied, candid, authentic, genuine, relaxed
  - Smartphone camera aesthetic
  - Product-in-scene integration

- **`generate_infographic`** - AI-powered infographics
  - 4 styles: minimal, colorful, corporate, playful
  - 4 layouts: vertical, horizontal, grid, timeline
  - Brand colors support (up to 5 hex colors)
  - Icon hints for visual elements
  - Layout-aspect ratio compatibility warnings

- **`generate_character_set`** - Consistent character series
  - 14 poses: front, back, side-left/right, three-quarter, sitting, standing, walking, running, waving, pointing, thinking, celebrating
  - 13 expressions: neutral, happy, sad, angry, surprised, thinking, confused, excited, worried, laughing, crying, determined, peaceful
  - 5 art styles: cartoon, realistic, anime, chibi, pixel-art
  - Reference image support for consistency
  - Individual images or sprite sheet output
  - Preview mode for quick iterations

#### Image Editing Tools

- **`remove_background`** - Background removal
  - AI-powered segmentation
  - Transparent PNG output
  - Alpha channel verification
  - 10MB file size limit

- **`blend_images`** - Multi-image blending
  - 4 blend modes: seamless, collage, double-exposure, overlay
  - 2-4 images support
  - Opacity control (0.0-1.0)
  - Resize behavior: stretch, contain, cover, none
  - Natural language blending instructions

- **`style_transfer`** - Artistic style transfer
  - Single or multiple style references (up to 3)
  - Style strength control (0.1-1.0)
  - 6 style aspects: color, texture, brushwork, lighting, composition, mood
  - 5 preservable elements: colors, composition, subject, background, lighting
  - Analyze-only mode for style inspection
  - Content from description or image

#### Image Processing Tools

- **`convert_image`** - Format conversion without AI
  - PNG, JPEG, WebP, AVIF output
  - 4 compression presets: lossless, high, balanced, maximum
  - Custom quality (1-100)
  - Metadata stripping
  - Sharp-based processing (no API costs)

- **`resize_image`** - Image resizing
  - Width and height controls
  - 5 fit modes: cover, contain, fill, inside, outside
  - Background color for padding
  - Without enlargement/reduction options
  - Chain with generation tools for exact dimensions

#### Analysis Tools

- **`analyze_image`** - AI-powered image analysis
  - 4 analysis types: description, alt-text, tags, detailed
  - Multi-type analysis in single call
  - OCR text extraction
  - Content moderation check
  - Focus-on specific aspects
  - Result caching (1 hour TTL)
  - Model selection: gemini-3-flash-preview, gemini-3-pro-preview

### Added - Features

- **Custom API Endpoint Support** - Use with Cliproxy or other Gemini API proxies via `GEMINI_BASE_URL`
- **OpenCode Integration** - Configuration support for OpenCode MCP client
- **4-layer architecture** (shared → core → server → tools) for better maintainability
- **Comprehensive error responses** with actionable suggestions (ADR-006)
- **Multi-content MCP responses** with text, image, and resource URIs (ADR-005)
- **Image processor module** with Sharp-based operations
- **Security hardening** with 6 defense layers:
  - Path validation
  - Path traversal prevention
  - SSRF prevention (block URLs in file paths)
  - Prompt sanitization
  - API key protection
  - Resource limits
- **Tool description builder** following ADR-003 template
- **Deprecation handler** for legacy parameter support

### Changed

- **Parameter naming** to camelCase (e.g., `aspectRatio` instead of `aspect_ratio`)
  - Legacy snake_case parameters still supported via aliases for backward compatibility
- **Response format** to structured multi-content format (ADR-005)
- **Error format** to include code, suggestion, and retryable flag (ADR-006)
- **Project structure** reorganized into 4 layers for clearer boundaries
- **README.md** completely rewritten with all 16 tools documented

### Deprecated

- **snake_case parameter names** - Use camelCase instead (e.g., `inputImagePath` not `input_image_path`)
  - Still supported via aliases but will be removed in v3.0.0

### Migration Guide

See [Migration Guide](./docs/migration-guide.md) for detailed upgrade instructions.

#### Quick Migration

1. Update parameter names to camelCase:
   - `input_image_path` → `inputImagePath`
   - `aspect_ratio` → `aspectRatio`
   - `output_format` → `outputFormat`

2. Handle new response format:
   ```typescript
   // v2.0 response structure
   {
     content: [
       { type: "text", text: "..." },
       { type: "image", data: "base64...", mimeType: "image/png" },
       { type: "resource", resource: { uri: "file:///..." } }
     ],
     isError: false
   }
   ```

3. Handle new error format:
   ```typescript
   // v2.0 error structure (in content[0].text)
   {
     error: "ValidationError",
     message: "Human readable message",
     code: "INVALID_ASPECT_RATIO",
     suggestion: "Use one of: 1:1, 16:9, 9:16",
     retryable: false,
     correlationId: "uuid"
   }
   ```

---

## [1.0.3] - 2026-01-XX

### Fixed

- Minor bug fixes and stability improvements

---

## [1.0.2] - 2026-01-XX

### Fixed

- Bug fixes for image generation

---

## [1.0.1] - 2026-01-XX

### Fixed

- Initial patch release with minor fixes

---

## [1.0.0] - 2026-01-XX

### Initial Release

Core features for AI-powered image generation:

- **`generate_image`** - Text-to-image generation with automatic prompt enhancement
- **`generate_image_pro`** - Advanced generation with all parameters exposed
- **`edit_image`** - Image-to-image editing with natural language instructions

### Features

- Gemini AI integration (Gemini 2.0 Flash for prompts, Gemini 3 Pro for images)
- 10 aspect ratios: 1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9
- High resolution output (2K, 4K)
- 8 style presets: photorealistic, illustration, 3d-render, anime, watercolor, oil-painting, sketch, pixel-art
- 4 output formats: PNG, JPEG, WebP, AVIF
- 4 compression presets: lossless, high, balanced, maximum
- Character consistency mode
- Google Search grounding for real-time data
- World knowledge integration
- Image blending support
- STDIO transport for MCP clients
- HTTP transport with Docker support

---

## Version History

| Version | Date | Highlights |
|---------|------|------------|
| 2.0.0 | 2026-01-17 | **Major release**: 16 tools, custom API endpoint, OpenCode support |
| 1.0.3 | 2026-01-XX | Bug fixes and stability improvements |
| 1.0.2 | 2026-01-XX | Bug fixes for image generation |
| 1.0.1 | 2026-01-XX | Initial patch release |
| 1.0.0 | 2026-01-XX | Initial release with generate/edit tools |

---

## Tool Summary by Version

### v2.0.0 (16 tools)

| Category | Tools |
|----------|-------|
| **Generation** | `generate_image`, `generate_image_pro`, `generate_logo`, `generate_icon`, `generate_product`, `generate_social_media`, `generate_ugc`, `generate_infographic`, `generate_character_set` |
| **Editing** | `edit_image`, `remove_background`, `blend_images`, `style_transfer` |
| **Processing** | `convert_image`, `resize_image` |
| **Analysis** | `analyze_image` |

### v1.x (3 tools)

| Category | Tools |
|----------|-------|
| **Generation** | `generate_image`, `generate_image_pro` |
| **Editing** | `edit_image` |

---

[Unreleased]: https://github.com/trigidigital/mcp-banana-image/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/trigidigital/mcp-banana-image/compare/v1.0.3...v2.0.0
[1.0.3]: https://github.com/trigidigital/mcp-banana-image/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/trigidigital/mcp-banana-image/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/trigidigital/mcp-banana-image/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/trigidigital/mcp-banana-image/releases/tag/v1.0.0
