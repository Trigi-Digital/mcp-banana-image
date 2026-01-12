# MCP Image Generator - User Documentation

> Complete guide for setting up and using MCP Image Generator with all advanced features

**Version:** 0.5.3
**Last Updated:** 2026-01-05

---

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Installation & Setup](#installation--setup)
   - [Quick Start](#quick-start)
   - [MCP Configuration by Platform](#mcp-configuration-by-platform)
4. [Environment Variables](#environment-variables)
   - [Required Variables](#required-variables)
   - [Optional Variables](#optional-variables)
   - [Custom API Endpoint](#custom-api-endpoint-advanced)
5. [User Journey](#user-journey)
6. [API Reference](#api-reference)
   - [generate_image Tool](#generate_image-tool)
   - [Parameters](#parameters)
7. [Prompt Examples](#prompt-examples)
   - [Basic Image Generation](#basic-image-generation)
   - [Image Editing](#image-editing)
   - [Advanced Features](#advanced-features)
   - [Format Conversion & Compression](#format-conversion--compression)
8. [Output Format Options](#output-format-options)
9. [Compression Presets](#compression-presets)
10. [Troubleshooting](#troubleshooting)
11. [Performance Tips](#performance-tips)
12. [Security Considerations](#security-considerations)

---

## Overview

MCP Image Generator is a powerful Model Context Protocol (MCP) server that enables AI assistants to generate and edit images using Google's **Gemini 3 Pro Image (Nano Banana Pro)**. The server provides:

- **AI-Powered Image Generation**: Create images from text prompts
- **Intelligent Prompt Enhancement**: Automatically optimizes prompts using Gemini 2.0 Flash
- **Image Editing**: Transform existing images with natural language
- **High-Resolution Output**: Support for 2K and 4K generation
- **Format Conversion**: PNG, JPEG, WebP, AVIF support with compression
- **Multiple Aspect Ratios**: 1:1, 16:9, 9:16, 21:9, and more

### Architecture Flow

```
User Prompt → Prompt Enhancement (Gemini 2.0 Flash) → Image Generation (Gemini 3 Pro)
                                                              ↓
                                              Image Processing (Sharp)
                                                              ↓
                                              Output File (PNG/JPEG/WebP/AVIF)
```

---

## Prerequisites

Before installing MCP Image Generator, ensure you have:

| Requirement | Version | Notes |
|-------------|---------|-------|
| **Node.js** | 20 or higher | Check with `node --version` |
| **Gemini API Key** | - | Get from [Google AI Studio](https://aistudio.google.com/apikey) |
| **MCP Client** | - | Codex, Cursor, or Claude Code |

---

## Installation & Setup

### Quick Start

1. **Get your Gemini API Key** from [Google AI Studio](https://aistudio.google.com/apikey)
2. **Configure your MCP client** (see platform-specific instructions below)
3. **Start using** with prompts like: *"Generate a serene mountain landscape at sunset"*

### MCP Configuration by Platform

#### For Codex

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.mcp-image]
command = "npx"
args = ["-y", "mcp-image"]

[mcp_servers.mcp-image.env]
GEMINI_API_KEY = "your_gemini_api_key_here"
IMAGE_OUTPUT_DIR = "/absolute/path/to/images"
```

#### For Cursor

Add to your Cursor settings:
- **Global** (all projects): `~/.cursor/mcp.json`
- **Project-specific**: `.cursor/mcp.json` in your project root

```json
{
  "mcpServers": {
    "mcp-image": {
      "command": "npx",
      "args": ["-y", "mcp-image"],
      "env": {
        "GEMINI_API_KEY": "your_gemini_api_key_here",
        "IMAGE_OUTPUT_DIR": "/absolute/path/to/images"
      }
    }
  }
}
```

#### For Claude Code

**Project-specific setup** (recommended):
```bash
cd /path/to/your/project
claude mcp add mcp-image \
  --env GEMINI_API_KEY=your-api-key \
  --env IMAGE_OUTPUT_DIR=/absolute/path/to/images \
  -- npx -y mcp-image
```

**Global setup** (all projects):
```bash
claude mcp add mcp-image --scope user \
  --env GEMINI_API_KEY=your-api-key \
  --env IMAGE_OUTPUT_DIR=/absolute/path/to/images \
  -- npx -y mcp-image
```

---

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `GEMINI_API_KEY` | Your Google AI API key | `AIzaSyB...` |

### Optional Variables

| Variable | Description | Default | Example |
|----------|-------------|---------|---------|
| `IMAGE_OUTPUT_DIR` | Absolute path for saving images | `./output` | `/Users/name/images` |
| `SKIP_PROMPT_ENHANCEMENT` | Skip automatic prompt optimization | `false` | `true` |
| `GEMINI_BASE_URL` | Custom API endpoint URL | Google's default | `https://custom.endpoint.com/v1` |

### Custom API Endpoint (Advanced)

MCP Image Generator supports custom Gemini API endpoints for:
- **Enterprise/Private deployments**
- **Proxy configurations**
- **Regional endpoints**
- **Testing environments**

#### Configuration Examples

**Codex:**
```toml
[mcp_servers.mcp-image.env]
GEMINI_API_KEY = "your_gemini_api_key_here"
GEMINI_BASE_URL = "https://your-custom-endpoint.com/v1"
IMAGE_OUTPUT_DIR = "/absolute/path/to/images"
```

**Cursor:**
```json
{
  "mcpServers": {
    "mcp-image": {
      "command": "npx",
      "args": ["-y", "mcp-image"],
      "env": {
        "GEMINI_API_KEY": "your_gemini_api_key_here",
        "GEMINI_BASE_URL": "https://your-custom-endpoint.com/v1",
        "IMAGE_OUTPUT_DIR": "/absolute/path/to/images"
      }
    }
  }
}
```

**Claude Code:**
```bash
claude mcp add mcp-image \
  --env GEMINI_API_KEY=your-api-key \
  --env GEMINI_BASE_URL=https://your-custom-endpoint.com/v1 \
  --env IMAGE_OUTPUT_DIR=/absolute/path/to/images \
  -- npx -y mcp-image
```

#### How Custom Endpoint Works

The custom endpoint is applied to both API clients:
1. **GeminiClient** (Image Generation) - `gemini-3-pro-image-preview`
2. **GeminiTextClient** (Prompt Enhancement) - `gemini-3-flash-preview`

Implementation in `src/api/geminiClient.ts:501-512`:
```typescript
const genai = new GoogleGenAI({
  apiKey: config.geminiApiKey,
  ...(config.geminiBaseUrl
    ? {
        httpOptions: {
          baseUrl: config.geminiBaseUrl,
        },
      }
    : {}),
})
```

---

## User Journey

### Step 1: Initial Setup

1. Install and configure MCP client (Codex, Cursor, or Claude Code)
2. Add MCP Image configuration with your API key
3. Restart your MCP client to load the new server

### Step 2: Basic Usage

Ask your AI assistant to generate an image:
```
"Generate a serene mountain landscape at sunset with a lake reflection"
```

The system will:
1. Enhance your prompt automatically (unless disabled)
2. Generate the image using Gemini 3 Pro
3. Save to your configured output directory
4. Return the file path

### Step 3: Advanced Usage

Explore advanced features:
- Use aspect ratios for specific dimensions
- Enable 2K/4K for high-resolution output
- Apply format conversion and compression
- Edit existing images with natural language

### Step 4: Optimization

Fine-tune your workflow:
- Use `SKIP_PROMPT_ENHANCEMENT=true` for direct control
- Choose appropriate output formats for your use case
- Apply compression presets for optimized file sizes

---

## API Reference

### generate_image Tool

The MCP server exposes a single tool for all image operations.

#### Processing Pipeline

1. **Input Validation** - Validates all parameters
2. **Prompt Enhancement** - Gemini 2.0 Flash optimizes your prompt (optional)
3. **Image Generation** - Gemini 3 Pro creates the image
4. **Format Processing** - Sharp converts and compresses (optional)
5. **File Saving** - Saves to output directory

### Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `prompt` | string | Yes | - | Text description or editing instruction (1-4000 chars) |
| `fileName` | string | No | Auto-generated | Custom filename (without extension) |
| `inputImagePath` | string | No | - | Absolute path to source image for editing |
| `aspectRatio` | string | No | `1:1` | Image aspect ratio |
| `imageSize` | string | No | Standard | Resolution (`2K` or `4K`) |
| `outputFormat` | string | No | `png` | Output format (`png`, `jpeg`, `webp`, `avif`) |
| `compressionPreset` | string | No | `balanced` | Compression level |
| `quality` | number | No | Preset value | Custom quality (1-100) |
| `stripMetadata` | boolean | No | `true` | Remove EXIF/metadata |
| `blendImages` | boolean | No | `false` | Enable multi-image blending |
| `maintainCharacterConsistency` | boolean | No | `false` | Maintain character appearance |
| `useWorldKnowledge` | boolean | No | `false` | Use real-world knowledge |
| `useGoogleSearch` | boolean | No | `false` | Enable Google Search grounding |
| `purpose` | string | No | - | Intended use (helps tailor style) |

#### Supported Aspect Ratios

| Ratio | Description | Use Case |
|-------|-------------|----------|
| `1:1` | Square (default) | Profile pictures, icons |
| `2:3` | Portrait | Book covers, phone wallpapers |
| `3:2` | Landscape | Photography, prints |
| `3:4` | Portrait | Social media posts |
| `4:3` | Landscape | Presentations |
| `4:5` | Portrait | Instagram posts |
| `5:4` | Landscape | Desktop wallpapers |
| `9:16` | Vertical | Stories, reels |
| `16:9` | Horizontal | YouTube thumbnails |
| `21:9` | Ultra-wide | Cinematic, banners |

#### Response Format

```json
{
  "content": [{
    "type": "text",
    "text": "Image generated successfully..."
  }],
  "structuredContent": {
    "type": "resource",
    "resource": {
      "uri": "file:///path/to/generated/image.png",
      "name": "image-filename.png",
      "mimeType": "image/png"
    },
    "metadata": {
      "model": "gemini-3-pro-image-preview",
      "processingTime": 5000,
      "timestamp": "2026-01-05T12:00:00.000Z"
    }
  }
}
```

---

## Prompt Examples

Bagian ini berisi contoh prompt lengkap untuk semua fitur yang tersedia. Anda bisa langsung copy-paste prompt ini ke AI assistant Anda.

### Basic Image Generation

#### 1. Simple Text-to-Image
```
Buatkan gambar kucing orange yang sedang tidur di sofa
```

#### 2. Dengan Custom Filename
```
Generate a beautiful sunset over the ocean, save it as "sunset-beach"
```
> AI akan menggunakan parameter: `fileName: "sunset-beach"`

#### 3. Prompt Bahasa Inggris (Recommended)
```
Generate a happy golden retriever playing fetch in a sunny park with green grass
```

---

### Aspect Ratio Examples

#### Square (1:1) - Default
```
Generate a profile picture of a professional businesswoman, square format
```
> Parameter: `aspectRatio: "1:1"`

#### Portrait (2:3) - Book Covers
```
Buatkan cover buku fantasy dengan kastil megah di pegunungan, format portrait 2:3
```
> Parameter: `aspectRatio: "2:3"`

#### Portrait (3:4) - Social Media
```
Generate an Instagram post image of coffee and croissant on marble table, use 3:4 ratio
```
> Parameter: `aspectRatio: "3:4"`

#### Portrait (4:5) - Instagram Feed
```
Create a fashion photo of a model in streetwear style, aspect ratio 4:5 for Instagram
```
> Parameter: `aspectRatio: "4:5"`

#### Portrait (9:16) - Stories/Reels
```
Generate a vertical image for Instagram story showing a motivational quote with mountain background, 9:16 format
```
> Parameter: `aspectRatio: "9:16"`

#### Landscape (3:2) - Photography
```
Create a landscape photograph of lavender fields in Provence at golden hour, 3:2 ratio
```
> Parameter: `aspectRatio: "3:2"`

#### Landscape (4:3) - Presentations
```
Generate a professional presentation background with abstract blue waves, 4:3 format
```
> Parameter: `aspectRatio: "4:3"`

#### Landscape (5:4) - Desktop Wallpaper
```
Buatkan wallpaper desktop dengan tema cyberpunk city at night, rasio 5:4
```
> Parameter: `aspectRatio: "5:4"`

#### Widescreen (16:9) - YouTube Thumbnails
```
Generate a YouTube thumbnail for a cooking video showing delicious ramen, 16:9 widescreen
```
> Parameter: `aspectRatio: "16:9"`

#### Ultra-wide (21:9) - Cinematic Banners
```
Create a cinematic banner of a epic battle scene in a fantasy world, ultra-wide 21:9 format
```
> Parameter: `aspectRatio: "21:9"`

---

### High Resolution (2K/4K)

#### 2K Resolution
```
Generate a detailed architectural visualization of a modern minimalist house, use 2K resolution for better details
```
> Parameter: `imageSize: "2K"`

#### 4K Resolution - Best for Text
```
Create a professional infographic poster with clear readable text about climate change, 4K resolution
```
> Parameter: `imageSize: "4K"`

#### 4K Product Photography
```
Generate a 4K product photo of a luxury watch with visible details and text on the dial
```
> Parameter: `imageSize: "4K"`

---

### Image Editing (with inputImagePath)

#### Basic Edit - Change Direction
```
Edit this image: make the person face to the right instead of left
```
> Parameter: `inputImagePath: "/absolute/path/to/photo.jpg"`

#### Style Transfer
```
Transform this photo into Studio Ghibli anime style while keeping the composition
```
> Parameter: `inputImagePath: "/path/to/original.jpg"`

#### Add Elements
```
Add a beautiful rainbow in the sky of this landscape photo
```
> Parameter: `inputImagePath: "/path/to/landscape.jpg"`

#### Remove Elements
```
Remove the person in the background and fill with natural scenery
```
> Parameter: `inputImagePath: "/path/to/photo.jpg"`

#### Change Background
```
Replace the background with a professional studio backdrop, keep the subject intact
```
> Parameter: `inputImagePath: "/path/to/portrait.jpg"`

#### Color Correction
```
Make this photo more vibrant with warmer tones, enhance the sunset colors
```
> Parameter: `inputImagePath: "/path/to/sunset.jpg"`

#### Season Change
```
Transform this summer garden photo into a winter scene with snow
```
> Parameter: `inputImagePath: "/path/to/garden.jpg"`

#### Time of Day Change
```
Change this daytime cityscape to a night scene with city lights
```
> Parameter: `inputImagePath: "/path/to/city.jpg"`

---

### Character Consistency (maintainCharacterConsistency)

Gunakan untuk membuat karakter yang konsisten di berbagai pose/scene.

#### Create Consistent Character
```
Generate a portrait of a female warrior with red hair, green eyes, scar on left cheek, wearing silver armor. Enable character consistency for future variations.
```
> Parameter: `maintainCharacterConsistency: true`

#### Character in Different Poses
```
Generate the same medieval knight character now riding a horse into battle, maintain character consistency
```
> Parameter: `maintainCharacterConsistency: true`

#### Character Series
```
Create an illustration of a young wizard with distinctive round glasses and lightning scar, this will be used for a series of images, enable character consistency
```
> Parameter: `maintainCharacterConsistency: true`

---

### Multi-Image Blending (blendImages)

Gunakan untuk menggabungkan multiple elemen visual secara natural.

#### Composite Scene
```
Create a composite scene with a majestic dragon flying over a medieval castle at sunset, blend multiple elements naturally
```
> Parameter: `blendImages: true`

#### Fantasy Landscape
```
Generate a fantasy landscape blending a floating island, waterfall, and aurora borealis in one cohesive scene
```
> Parameter: `blendImages: true`

#### Product Composite
```
Create a product shot blending a smartphone, wireless earbuds, and smartwatch on a minimalist desk setup
```
> Parameter: `blendImages: true`

#### Surreal Art
```
Blend a giant whale swimming through clouds above a city, surrealist style composition
```
> Parameter: `blendImages: true`

---

### World Knowledge (useWorldKnowledge)

Gunakan untuk akurasi faktual pada subjek nyata.

#### Historical Accuracy
```
Generate an accurate depiction of the Roman Colosseum as it looked in 80 AD during a gladiator fight, use world knowledge for historical accuracy
```
> Parameter: `useWorldKnowledge: true`

#### Famous Landmarks
```
Create an image of the Eiffel Tower with accurate architectural details, use real-world knowledge
```
> Parameter: `useWorldKnowledge: true`

#### Cultural Authenticity
```
Generate a traditional Japanese tea ceremony scene with accurate cultural details, kimono patterns, and tatami room setup, enable world knowledge
```
> Parameter: `useWorldKnowledge: true`

#### Scientific Accuracy
```
Create an accurate illustration of the solar system with correct planet sizes and positions, use world knowledge
```
> Parameter: `useWorldKnowledge: true`

#### Traditional Costume
```
Generate a person wearing authentic traditional Balinese ceremonial attire with accurate details, use world knowledge
```
> Parameter: `useWorldKnowledge: true`

---

### Google Search Grounding (useGoogleSearch)

Gunakan untuk informasi real-time dan event terkini.

#### Current Events
```
Generate an image of the latest iPhone model with accurate design, use Google Search for current information
```
> Parameter: `useGoogleSearch: true`

#### Latest Design
```
Create an image of the 2025 Tesla Cybertruck with accurate current design, enable Google Search grounding
```
> Parameter: `useGoogleSearch: true`

#### Recent Architecture
```
Generate the new Apple Park headquarters with current accurate details, use Google Search
```
> Parameter: `useGoogleSearch: true`

#### Current Fashion Trends
```
Create a fashion illustration showing current 2026 spring fashion trends, use Google Search for latest styles
```
> Parameter: `useGoogleSearch: true`

---

### Purpose-Driven Generation (purpose)

Tentukan tujuan penggunaan untuk hasil yang lebih sesuai.

#### Cookbook Cover
```
Generate a beautiful photo of homemade pasta with fresh tomato sauce and basil
```
> Parameter: `purpose: "cookbook cover"`

#### Social Media Post
```
Create an eye-catching image of a tropical smoothie bowl
```
> Parameter: `purpose: "Instagram post"`

#### Presentation Slide
```
Generate a professional background image with abstract technology theme
```
> Parameter: `purpose: "PowerPoint presentation slide"`

#### Website Hero Image
```
Create a hero image for a travel website showing Bali rice terraces
```
> Parameter: `purpose: "website hero section"`

#### YouTube Thumbnail
```
Generate an exciting thumbnail for a gaming video
```
> Parameter: `purpose: "YouTube thumbnail"`

#### Book Cover
```
Create a mysterious dark forest scene with glowing elements
```
> Parameter: `purpose: "fantasy novel cover"`

#### Product Advertisement
```
Generate a premium looking image of a perfume bottle with elegant lighting
```
> Parameter: `purpose: "luxury product advertisement"`

#### Children's Book Illustration
```
Create a friendly cartoon dragon in a magical garden
```
> Parameter: `purpose: "children's book illustration"`

---

### Output Format Conversion

#### PNG - Lossless Quality
```
Generate a logo design with transparent background, save as PNG
```
> Parameter: `outputFormat: "png"`

#### JPEG - Photos
```
Create a portrait photo and save as JPEG for smaller file size
```
> Parameter: `outputFormat: "jpeg"`

#### WebP - Web Optimized
```
Generate a website banner image, use WebP format for web optimization
```
> Parameter: `outputFormat: "webp"`

#### AVIF - Maximum Compression
```
Create a landscape photo, save as AVIF for maximum compression
```
> Parameter: `outputFormat: "avif"`

---

### Compression Presets

#### Lossless - Archival Quality
```
Generate artwork for print, use lossless compression to preserve all details
```
> Parameters: `outputFormat: "png"`, `compressionPreset: "lossless"`

#### High Quality - Professional
```
Create a professional headshot photo with high quality compression
```
> Parameters: `outputFormat: "jpeg"`, `compressionPreset: "high"`

#### Balanced - General Use (Default)
```
Generate a social media image with balanced quality and size
```
> Parameters: `outputFormat: "webp"`, `compressionPreset: "balanced"`

#### Maximum Compression - Web
```
Create a thumbnail image with maximum compression for fast loading
```
> Parameters: `outputFormat: "avif"`, `compressionPreset: "maximum"`

---

### Custom Quality Control

#### High Quality JPEG (95%)
```
Generate a wedding photo with very high quality, 95% quality setting
```
> Parameters: `outputFormat: "jpeg"`, `quality: 95`

#### Medium Quality WebP (70%)
```
Create a blog post image with 70% quality for faster loading
```
> Parameters: `outputFormat: "webp"`, `quality: 70`

#### Low Quality AVIF (40%)
```
Generate a preview thumbnail with 40% quality
```
> Parameters: `outputFormat: "avif"`, `quality: 40`

---

### Metadata Control

#### Strip Metadata (Default)
```
Generate a photo and remove all EXIF data for privacy
```
> Parameter: `stripMetadata: true` (default)

#### Preserve Metadata
```
Create an image and keep all metadata intact for archival purposes
```
> Parameter: `stripMetadata: false`

---

### Combined Advanced Examples

#### Example 1: Professional Product Photo
```
Generate a 4K product photo of a luxury leather bag on white background, save as high quality JPEG for e-commerce
```
> Parameters:
> - `imageSize: "4K"`
> - `outputFormat: "jpeg"`
> - `compressionPreset: "high"`
> - `purpose: "e-commerce product listing"`

#### Example 2: Social Media Story
```
Create a vertical food photography of sushi platter for Instagram story, use WebP format with balanced compression
```
> Parameters:
> - `aspectRatio: "9:16"`
> - `outputFormat: "webp"`
> - `compressionPreset: "balanced"`
> - `purpose: "Instagram story"`

#### Example 3: Consistent Character Series
```
Generate a cyberpunk female character with neon blue hair, cybernetic eye implant, and leather jacket. This is for a comic series so maintain character consistency. Use 4:5 ratio and high quality PNG.
```
> Parameters:
> - `maintainCharacterConsistency: true`
> - `aspectRatio: "4:5"`
> - `outputFormat: "png"`
> - `compressionPreset: "high"`

#### Example 4: Historical Accurate Scene
```
Create an accurate depiction of ancient Egyptian pharaoh's throne room with hieroglyphics, use world knowledge for historical accuracy, cinematic 21:9 ratio, save as 4K
```
> Parameters:
> - `useWorldKnowledge: true`
> - `aspectRatio: "21:9"`
> - `imageSize: "4K"`
> - `outputFormat: "png"`

#### Example 5: Image Edit with Format Conversion
```
Transform this photo into oil painting style and save as WebP with maximum compression
```
> Parameters:
> - `inputImagePath: "/path/to/photo.jpg"`
> - `outputFormat: "webp"`
> - `compressionPreset: "maximum"`

#### Example 6: Fantasy Composite Scene
```
Create an epic fantasy scene blending a giant tree of life, floating crystals, and a mystical portal. Use character consistency for any beings, world knowledge for mythological accuracy. Save as 4K PNG.
```
> Parameters:
> - `blendImages: true`
> - `maintainCharacterConsistency: true`
> - `useWorldKnowledge: true`
> - `imageSize: "4K"`
> - `outputFormat: "png"`
> - `compressionPreset: "lossless"`

#### Example 7: Current Event with Specific Format
```
Generate the latest SpaceX Starship rocket with accurate current design, use Google Search for latest info, 16:9 ratio for presentation
```
> Parameters:
> - `useGoogleSearch: true`
> - `aspectRatio: "16:9"`
> - `outputFormat: "jpeg"`
> - `quality: 90`
> - `purpose: "presentation slide"`

---

### Natural Language Prompts (AI akan auto-detect parameters)

Anda juga bisa menggunakan natural language dan AI akan otomatis mendeteksi parameter:

```
Buatkan gambar pemandangan gunung dengan format landscape 16:9, resolusi 4K, simpan dalam format WebP dengan kompresi balanced
```

```
Generate a portrait photo of a CEO for LinkedIn, square format, high quality JPEG, remove metadata for privacy
```

```
Edit foto ini menjadi gaya anime, simpan sebagai PNG lossless
```

```
Create a YouTube thumbnail 16:9 with maximum compression AVIF format showing an exciting gaming moment
```

---

## Output Format Options

| Format | Best For | Compression | Notes |
|--------|----------|-------------|-------|
| **PNG** | Graphics, logos, screenshots | Lossless | Larger files, best quality |
| **JPEG** | Photos, realistic images | Lossy | Good balance, no transparency |
| **WebP** | Web content | Both | Excellent compression, wide support |
| **AVIF** | Maximum compression | Both | Best compression, growing support |

### Format Comparison (Typical Photo)

| Format | Preset | Quality | File Size | Compression Ratio |
|--------|--------|---------|-----------|-------------------|
| PNG | lossless | 100% | ~5MB | 0% |
| JPEG | high | 92% | ~800KB | ~84% |
| WebP | balanced | 80% | ~400KB | ~92% |
| AVIF | maximum | 40% | ~200KB | ~96% |

---

## Compression Presets

| Preset | Quality Impact | File Size | Use Case |
|--------|----------------|-----------|----------|
| `lossless` | No loss | Largest | Archival, editing |
| `high` | Minimal loss | Large | Professional work |
| `balanced` | Good quality | Medium | General use (default) |
| `maximum` | Visible loss | Smallest | Web optimization |

### Quality Values by Preset

| Preset | JPEG | WebP | AVIF |
|--------|------|------|------|
| lossless | 100 | 100 | 100 |
| high | 92 | 90 | 80 |
| balanced | 85 | 80 | 60 |
| maximum | 70 | 60 | 40 |

> **Note:** PNG is always lossless. The `maximum` preset for PNG enables palette mode (256 colors) for smaller files.

---

## Troubleshooting

### Common Errors

#### "GEMINI_API_KEY is required"
- Ensure the environment variable is set correctly
- Check for typos in the variable name
- Verify the API key is valid (at least 10 characters)

#### "Input image file not found"
- Use absolute paths, not relative paths
- Verify the file exists and is accessible
- Supported formats: PNG, JPEG, WebP, GIF, BMP (max 10MB)

#### "No image data in response"
- Try rephrasing your prompt with more specific details
- Ensure content is appropriate (not blocked by safety filters)
- Check API quota limits

#### "JPEG does not support lossless"
- Use PNG or WebP for lossless compression
- Or choose a different compression preset for JPEG

#### "Cannot specify quality with lossless preset"
- Remove `quality` parameter when using `compressionPreset: "lossless"`
- Or use a different preset (`high`, `balanced`, `maximum`)

#### "Image too large"
- Input images must be under 50MB
- Image dimensions limited to 100 megapixels
- Consider resizing before processing

### Network Issues

| Error | Cause | Solution |
|-------|-------|----------|
| ECONNREFUSED | Service unavailable | Retry later |
| ETIMEDOUT | Connection timeout | Check network |
| ENOTFOUND | DNS resolution failed | Check internet |

### API Errors

| Error | Cause | Solution |
|-------|-------|----------|
| 401 Unauthorized | Invalid API key | Check GEMINI_API_KEY |
| 429 Rate Limited | Too many requests | Wait and retry |
| 503 Service Unavailable | API overloaded | Retry later |

---

## Performance Tips

### Processing Times

| Operation | Typical Duration |
|-----------|-----------------|
| Image generation | 30-60 seconds |
| Image editing | 15-45 seconds |
| Format conversion | 1-5 seconds |
| 4K resolution | May take longer |

### Optimization Strategies

1. **Use appropriate resolution** - Standard quality is often sufficient
2. **Choose efficient formats** - WebP/AVIF for web, JPEG for photos
3. **Enable prompt enhancement** - Improves quality without extra API calls
4. **Batch similar requests** - Maintain character consistency across images

### Memory Considerations

- Maximum input size: 50MB
- Maximum dimensions: 100 megapixels
- Processing timeout: 30 seconds per format conversion

---

## Security Considerations

### Data Privacy

- **Metadata stripping** is enabled by default (`stripMetadata: true`)
- EXIF location data is removed automatically
- Set `stripMetadata: false` to preserve metadata if needed

### Path Security

- File paths are sanitized to prevent directory traversal attacks
- Only allowed extensions: `.png`, `.jpg`, `.jpeg`, `.webp`, `.avif`
- Null byte injection is blocked

### API Key Security

- Never commit API keys to version control
- Use environment variables or secure secret management
- API keys are redacted from logs

### Input Validation

| Validation | Limit |
|------------|-------|
| Prompt length | 1-4000 characters |
| Input image size | Max 10MB |
| Processing buffer | Max 50MB |
| Image dimensions | Max 100 megapixels |

---

## Implementation Details

### Key Source Files

| File | Purpose |
|------|---------|
| `src/utils/config.ts` | Configuration management |
| `src/api/geminiClient.ts` | Image generation API |
| `src/api/geminiTextClient.ts` | Prompt enhancement API |
| `src/business/imageProcessor.ts` | Format conversion (Sharp) |
| `src/business/structuredPromptGenerator.ts` | Prompt optimization |
| `src/server/mcpServer.ts` | MCP server implementation |
| `src/business/inputValidator.ts` | Input validation |
| `src/utils/security.ts` | Security validation |

### Technology Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js 20+ |
| MCP SDK | @modelcontextprotocol/sdk |
| AI API | @google/genai (Gemini) |
| Image Processing | Sharp 0.34.5 |
| Testing | Vitest |

### Design Patterns

- **Result Type Pattern**: All operations return `Result<T, E>` for explicit error handling
- **Factory Functions**: Use `createXxx()` for module instantiation
- **Lazy Initialization**: Clients initialized on first use
- **Interface-First Design**: Clear contracts between components

---

## Version History

### v0.5.3 (Current)
- Image format conversion & compression (PNG, JPEG, WebP, AVIF)
- Custom quality control (1-100)
- Compression presets (lossless, high, balanced, maximum)
- Metadata stripping for privacy
- Custom API endpoint support (GEMINI_BASE_URL)
- Enhanced security validations

### Previous Versions
- See [CHANGELOG](../CHANGELOG.md) for full history

---

## Support

- **GitHub Issues**: [Report bugs or request features](https://github.com/shinpr/mcp-image/issues)
- **Documentation**: [Full API reference](./api-reference.md)
- **Architecture**: [Technical architecture](./architecture.md)

---

*Generated by MCP Image Generator v0.5.3*
