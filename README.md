# MCP Banana Image

MCP server for AI image generation using Google Gemini Nano Banana Pro. Generate, edit, convert, and compress images with intelligent prompt enhancement.

## Features

- **AI Image Generation** - Create images from text prompts using Gemini Nano Banana Pro
- **Image Editing** - Transform existing images with natural language instructions
- **Intelligent Prompt Enhancement** - Automatically optimizes prompts using Gemini 3.0 Flash
- **Format Conversion** - Convert output to PNG, JPEG, WebP, or AVIF
- **Smart Compression** - Reduce file size with configurable quality presets
- **High Resolution** - Support for 2K and 4K image generation
- **Flexible Aspect Ratios** - 1:1, 16:9, 9:16, 21:9, and more
- **Docker Support** - Deploy as HTTP server with Docker

## Requirements

- Node.js 20+
- Gemini API Key from [Google AI Studio](https://aistudio.google.com/apikey)

## Installation

### Codex

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.mcp-banana-image]
command = "npx"
args = ["-y", "mcp-banana-image"]

[mcp_servers.mcp-banana-image.env]
GEMINI_API_KEY = "your_api_key"
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com"
IMAGE_OUTPUT_DIR = "/path/to/output"
SKIP_PROMPT_ENHANCEMENT = "false"
```

### Cursor

Add to `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "mcp-banana-image": {
      "command": "npx",
      "args": ["-y", "mcp-banana-image"],
      "env": {
        "GEMINI_API_KEY": "your_api_key",
        "GEMINI_BASE_URL": "https://generativelanguage.googleapis.com",
        "IMAGE_OUTPUT_DIR": "/path/to/output",
        "SKIP_PROMPT_ENHANCEMENT": "false"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add mcp-banana-image \
  --env GEMINI_API_KEY=your_api_key \
  --env GEMINI_BASE_URL=https://generativelanguage.googleapis.com \
  --env IMAGE_OUTPUT_DIR=/path/to/output \
  --env SKIP_PROMPT_ENHANCEMENT=false \
  -- npx -y mcp-banana-image
```

Add `--scope user` for global installation.

## Usage

### Basic Generation

```
"Generate a mountain landscape at sunset"
```

### Image Editing

```
"Make the sky more dramatic"
(with inputImagePath: "/path/to/image.jpg")
```

### Format Conversion

```
"Generate a product photo"
(with outputFormat: "webp", compressionPreset: "balanced")
```

### High Resolution

```
"Generate a detailed cityscape"
(with imageSize: "4K", aspectRatio: "21:9")
```

## API Reference

### generate_image

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `prompt` | string | Yes | Text description for image generation |
| `fileName` | string | No | Custom output filename |
| `inputImagePath` | string | No | Source image path for editing |
| `aspectRatio` | string | No | `1:1`, `2:3`, `3:2`, `3:4`, `4:3`, `4:5`, `5:4`, `9:16`, `16:9`, `21:9` |
| `imageSize` | string | No | `2K` or `4K` for high resolution |
| `outputFormat` | string | No | `png`, `jpeg`, `webp`, `avif` |
| `compressionPreset` | string | No | `lossless`, `high`, `balanced`, `maximum` |
| `quality` | number | No | 1-100, overrides compressionPreset |
| `stripMetadata` | boolean | No | Remove EXIF data (default: true) |
| `blendImages` | boolean | No | Enable multi-image blending |
| `maintainCharacterConsistency` | boolean | No | Keep character appearance consistent |
| `useWorldKnowledge` | boolean | No | Use real-world knowledge for accuracy |
| `useGoogleSearch` | boolean | No | Enable Google Search for current data |
| `purpose` | string | No | Intended use (e.g., "social media post") |

### Compression Presets

| Preset | Description | Use Case |
|--------|-------------|----------|
| `lossless` | No quality loss | Archival, source files |
| `high` | Minimal loss | Professional work |
| `balanced` | Good quality/size ratio | General use |
| `maximum` | Smallest file size | Web optimization |

### Output Formats

| Format | Description |
|--------|-------------|
| `png` | Lossless, supports transparency |
| `jpeg` | Lossy, best for photos |
| `webp` | Modern format, good compression |
| `avif` | Best compression, limited support |

## Environment Variables

### Core Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GEMINI_API_KEY` | Yes | - | Google AI API key |
| `GEMINI_BASE_URL` | No | - | Custom Gemini API endpoint URL (for proxy or alternative endpoints) |
| `IMAGE_OUTPUT_DIR` | No | `./output` | Output directory for generated images |
| `SKIP_PROMPT_ENHANCEMENT` | No | `false` | Disable automatic prompt optimization |

### HTTP Transport Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MCP_TRANSPORT` | No | `stdio` | Transport mode: `stdio` or `http` |
| `MCP_API_KEY` | Yes (http) | - | API key for HTTP authentication |
| `MCP_HTTP_PORT` | No | `3000` | HTTP server port |
| `MCP_HTTP_HOST` | No | `0.0.0.0` | HTTP server bind address |
| `MCP_CORS_ORIGIN` | No | `*` | CORS allowed origins |
| `MCP_HTTP_TIMEOUT` | No | `300000` | HTTP request timeout in ms (5 min) |

## Docker Deployment

### Build and Run

```bash
docker build -t mcp-banana-image .
docker-compose up
```

### Environment Variables (HTTP Mode)

| Variable | Default | Description |
|----------|---------|-------------|
| `MCP_TRANSPORT` | `stdio` | Set to `http` for HTTP mode |
| `MCP_HTTP_PORT` | `3000` | HTTP server port |
| `MCP_API_KEY` | - | API key for authentication |
| `MCP_CORS_ORIGIN` | `*` | CORS allowed origins |

### docker-compose.yml

```yaml
services:
  mcp-banana-image:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - ./output:/app/output
    environment:
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - MCP_API_KEY=${MCP_API_KEY}
      - MCP_TRANSPORT=http
```

### Health Check

```bash
curl http://localhost:3000/health
```

## Troubleshooting

**API key not found**
- Verify `GEMINI_API_KEY` is set correctly
- Check key permissions at Google AI Studio

**Image not saved**
- Ensure `IMAGE_OUTPUT_DIR` is an absolute path
- Check directory write permissions

**Generation timeout**
- High resolution images take longer
- Check network connectivity

## License

MIT
