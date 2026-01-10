# Quick start guide

> Get started with mcp-banana-image in 30 seconds

## Your first image (30 seconds)

**Want a simple image?**

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "a cute cat sitting on a couch"
  }
}
```

**Want full control?**

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "professional product photo on white background",
    "imageSize": "4K",
    "quality": 95,
    "aspectRatio": "16:9"
  }
}
```

## Which tool should I use?

```mermaid
flowchart TD
    A[User Request] --> B{Need 4K resolution?}
    B -->|Yes| PRO[generate_image_pro]
    B -->|No| C{Need character consistency?}
    C -->|Yes| PRO
    C -->|No| D{Need image blending?}
    D -->|Yes| PRO
    D -->|No| E{User said 'full control'?}
    E -->|Yes| PRO
    E -->|No| STD[generate_image]

    style STD fill:#90EE90
    style PRO fill:#87CEEB
```

### Quick decision rules

| Your need | Tool to use |
|-----------|-------------|
| Simple image from text prompt | `generate_image` |
| 4K resolution output | `generate_image_pro` |
| Character consistency | `generate_image_pro` |
| Image blending | `generate_image_pro` |
| Specific aspect ratio/quality | `generate_image_pro` |
| Not sure what you need | `generate_image` (start simple) |

## AI agent routing rules

For AI agents selecting tools automatically:

| User trigger keywords | Route to | Confidence | Rationale |
|-----------------------|----------|------------|-----------|
| "simple", "quick", "just generate" | `generate_image` | High | Simplicity implied |
| "4K", "high resolution", "high res" | `generate_image_pro` | High | Size control needed |
| "full control", "all options", "advanced" | `generate_image_pro` | High | Explicit request |
| "product photo", "professional" | `generate_image_pro` | Medium | Quality implied |
| "character consistency", "blend images" | `generate_image_pro` | High | Feature-specific |
| Default (no specific trigger) | `generate_image` | High | Simpler is better |

**Target accuracy:** >85% correct tool selection

## Golden path: Fastest route to success

### Step 1: Set up your environment

```bash
# Install via NPM
npm install -g mcp-banana-image

# Set your API key
export GEMINI_API_KEY="your-api-key-here"
```

### Step 2: Configure your MCP client

Add to your MCP client configuration:

```json
{
  "mcpServers": {
    "mcp-banana-image": {
      "command": "npx",
      "args": ["-y", "mcp-banana-image"],
      "env": {
        "GEMINI_API_KEY": "<YOUR_API_KEY>"
      }
    }
  }
}
```

### Step 3: Generate your first image

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "a sunset over mountains with vibrant orange and purple colors"
  }
}
```

**Expected result:** PNG image saved to output directory (default: `./output/`)

### Step 4: Try advanced features

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "professional headshot of a business executive",
    "imageSize": "4K",
    "aspectRatio": "1:1",
    "style": "photorealistic",
    "quality": 95
  }
}
```

## Common quick examples

### Social media post

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "minimalist flat design illustration of a coffee cup",
    "aspectRatio": "1:1"
  }
}
```

### Website hero image

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "modern tech startup office with diverse team collaborating",
    "aspectRatio": "16:9",
    "imageSize": "4K"
  }
}
```

### Product photo

```json
{
  "tool": "generate_image_pro",
  "arguments": {
    "prompt": "sleek wireless headphones on clean white background",
    "aspectRatio": "4:3",
    "style": "photorealistic",
    "quality": 95
  }
}
```

## What's next?

| Resource | Description |
|----------|-------------|
| [API Reference: generate_image](./api/generate-image.md) | Complete parameter documentation |
| [API Reference: generate_image_pro](./api/generate-image-pro.md) | Advanced options documentation |
| [Error Reference](./troubleshooting/errors.md) | Common errors and solutions |
| [Architecture Guide](./architecture.md) | System design for contributors |

---

*Last verified: 2026-01-10*
