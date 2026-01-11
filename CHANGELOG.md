# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- This CHANGELOG.md file to track version history
- CONTRIBUTING.md with contributor guidelines
- Architecture Decision Records (ADRs) in docs/adr/

### Changed

- Documentation structure improved with cross-links

---

## [2.0.0] - 2026-01-11

### Added

- **convert_image tool** - Local format conversion without API costs using Sharp
- **Prompt enhancement** with automatic platform detection (social media, print, web)
- **4-layer architecture** (shared → core → server → tools) for better maintainability
- **Comprehensive error responses** with actionable suggestions (ADR-006)
- **Multi-content MCP responses** with text, image, and resource URIs (ADR-005)
- **Image processor module** with Sharp-based operations
- **Security hardening** with 6 defense layers (path validation, SSRF prevention, etc.)

### Changed

- **Parameter naming** to camelCase (e.g., `aspectRatio` instead of `aspect_ratio`)
  - Legacy snake_case parameters still supported via aliases for backward compatibility
- **Response format** to structured multi-content format (ADR-005)
- **Error format** to include code, suggestion, and retryable flag (ADR-006)
- **Project structure** reorganized into 4 layers for clearer boundaries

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

## [1.0.0] - Previous Release

### Features (from v1.x)

- generate_image tool for text-to-image generation
- generate_image_pro tool for advanced generation with all parameters
- edit_image tool for image-to-image editing
- Gemini AI integration for image generation
- Multiple aspect ratios (1:1, 16:9, 9:16, etc.)
- High resolution output (2K, 4K)
- Character consistency mode
- Google Search grounding

---

## Version History

| Version | Date | Highlights |
|---------|------|------------|
| 2.0.0 | 2026-01-11 | 4-layer architecture, convert_image tool, prompt enhancement |
| 1.0.0 | Previous | Initial release with generate/edit tools |

---

[Unreleased]: https://github.com/trigidigital/mcp-banana-image/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/trigidigital/mcp-banana-image/compare/v1.0.0...v2.0.0
[1.0.0]: https://github.com/trigidigital/mcp-banana-image/releases/tag/v1.0.0
