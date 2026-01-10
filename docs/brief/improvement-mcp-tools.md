# MCP Image Tools - Strategic Improvement Analysis

> Deep Analysis & Recommendations for Tool Separation and Feature Enhancement
>
> **Analyst**: Mary (Business Analyst)
> **Date**: January 2026
> **Target Audience**: Developers, Product Managers, SaaS Operators
> **Model Focus**: `gemini-3-pro-image-preview` (Banana Pro)

---

## Executive Summary

This document presents a comprehensive analysis of the current `mcp-image` MCP server implementation and provides strategic recommendations for tool separation and feature enhancement. The goal is to transform this MCP server into a **professional-grade, feature-rich image generation platform** that serves both technical users and non-technical audiences with ease.

### Key Findings

1. **Current State**: Single monolithic `generate_image` tool handling all use cases
2. **Opportunity**: Gemini 3 Pro Image Preview offers capabilities that can be better exposed through specialized tools
3. **Gap**: Complex AI context management when all features are bundled into one tool
4. **Solution**: Strategic tool separation based on distinct use cases and user intent

### Model Focus

This analysis focuses exclusively on the **`gemini-3-pro-image-preview`** model (Banana Pro), which provides:
- High-quality text-to-image generation
- Image-to-image editing capabilities
- Multiple aspect ratio support (10 options)
- High-resolution output (2K, 4K)
- Google Search grounding for real-time information
- Professional-grade image quality

---

## Part 1: Current Architecture Analysis

### Current Tool: `generate_image`

**Parameters currently exposed:**
- `prompt` (required)
- `fileName` (optional)
- `inputImagePath` (optional)
- `blendImages` (optional)
- `maintainCharacterConsistency` (optional)
- `useWorldKnowledge` (optional)
- `useGoogleSearch` (optional)
- `aspectRatio` (optional)
- `imageSize` (optional)
- `purpose` (optional)
- `outputFormat` (optional)
- `compressionPreset` (optional)
- `quality` (optional)
- `stripMetadata` (optional)

### Identified Issues with Current Approach

| Issue | Impact | Severity |
|-------|--------|----------|
| **Cognitive Overload** | AI agents struggle to select appropriate parameters for different use cases | High |
| **Context Bloat** | All 14+ parameters listed in every tool call, consuming tokens | Medium |
| **Unclear Intent** | Mixing text-to-image with image-to-image in same tool confuses usage patterns | High |
| **No Specialized Workflows** | Logo, infographic, portrait modes need different optimization | High |
| **Parameter Complexity** | Non-technical users overwhelmed by options | Medium |

---

## Part 2: Gemini 3 Pro Image Preview Capabilities Analysis

### Model: `gemini-3-pro-image-preview`

**Core Capabilities:**
| Feature | Status | Notes |
|---------|--------|-------|
| Text-to-Image Generation | ✅ Available | Primary use case |
| Image-to-Image Editing | ✅ Available | Via inputImagePath |
| Aspect Ratios | ✅ Available | 10 options (1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9) |
| Image Size | ✅ Available | 2K, 4K high-resolution output |
| Google Search Grounding | ✅ Available | Real-time web information |
| Structured Prompt Enhancement | ✅ Implemented | Via Gemini 2.0 Flash |
| Format Conversion | ✅ Implemented | PNG, JPEG, WebP, AVIF |
| Compression Options | ✅ Implemented | Lossless, High, Balanced, Maximum |

### Feature Comparison: Current vs Optimal Usage

| Feature | Currently Implemented | Optimal Exposure | Gap |
|---------|----------------------|------------------|-----|
| Text-to-Image | Yes (bundled) | Dedicated simple tool | UX improvement needed |
| Image-to-Image | Yes (bundled) | Dedicated editing tool | Separation needed |
| Aspect Ratios | Yes (10 options) | Context-aware presets | Enhancement possible |
| Image Size | Yes (2K, 4K) | Purpose-based defaults | Enhancement possible |
| Google Search | Yes | Contextual activation | Already good |
| Prompt Enhancement | Yes | Use-case specific | Enhancement possible |
| Character Consistency | Flag only | Workflow-based tool | Major enhancement |
| Multi-Image Blending | Flag only | Dedicated blending tool | Major enhancement |

---

## Part 3: Recommended Tool Separation Strategy

### Design Philosophy

The tool separation strategy is designed to work optimally with `gemini-3-pro-image-preview` by:
1. **Reducing context overhead** - Fewer parameters per tool = clearer AI understanding
2. **Matching user intent** - Tool names reflect what users want to accomplish
3. **Optimizing prompts** - Each tool can apply domain-specific prompt enhancement
4. **Simplifying choices** - Preset-based options instead of raw parameters

### Proposed Tool Architecture

```
mcp-banana-image-server/
├── CORE GENERATION TOOLS
│   ├── generate_image          (simplified text-to-image)
│   └── generate_image_pro      (professional with all options)
│
├── EDITING TOOLS
│   ├── edit_image              (image-to-image editing)
│   ├── blend_images            (multi-image composition)
│   └── remove_background       (AI background removal → transparent PNG)
│
├── SPECIALIZED GENERATORS
│   ├── generate_logo           (logo & branding)
│   ├── generate_icon           (icons, avatars, stickers with gestures)
│   ├── generate_portrait       (people & headshots)
│   ├── generate_product        (e-commerce & products)
│   ├── generate_ugc            (UGC-style authentic content)
│   ├── generate_infographic    (data visualization)
│   └── generate_social_media   (platform-optimized posts)
│
├── UTILITY TOOLS
│   ├── convert_image           (format conversion only)
│   └── analyze_image           (get image description)
│
└── WORKFLOW TOOLS
    ├── generate_character_set  (consistent character poses)
    └── style_transfer          (apply style from reference)
```

---

## Part 4: Detailed Tool Specifications

### Category 1: Core Generation Tools

#### Tool 1.1: `generate_image` (Simplified)

**Purpose**: Quick, simple text-to-image generation for casual users

**Parameters**:
```typescript
{
  prompt: string;           // Required - what to generate
  style?: 'photo' | 'art' | 'illustration' | 'sketch' | 'digital';
  aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';  // Common presets only
  quality?: 'standard' | 'high';  // Maps to imageSize
}
```

**Model**: `gemini-3-pro-image-preview`

**Internal Logic**:
- `quality: 'standard'` → no imageSize param (default)
- `quality: 'high'` → imageSize: '2K'
- Style presets enhance prompt with style-specific keywords

**Use Cases**:
- Social media content creators
- Quick mockups
- Casual image generation
- Non-technical users

---

#### Tool 1.2: `generate_image_pro` (Professional)

**Purpose**: Professional-grade image generation with full control

**Parameters**:
```typescript
{
  prompt: string;           // Required
  fileName?: string;        // Custom filename
  inputImagePath?: string;  // Source image for editing
  aspectRatio?: AspectRatio; // All 10 options
  imageSize?: '2K' | '4K';
  blendImages?: boolean;
  maintainCharacterConsistency?: boolean;
  useWorldKnowledge?: boolean;
  useGoogleSearch?: boolean;
  purpose?: string;         // For prompt optimization
  outputFormat?: OutputFormat;
  compressionPreset?: CompressionPreset;
  quality?: number;         // 1-100
  stripMetadata?: boolean;
}
```

**Model**: `gemini-3-pro-image-preview`

**Use Cases**:
- Marketing asset creation
- Print-ready materials
- High-fidelity brand assets
- Power users needing full control

---

### Category 2: Editing Tools

#### Tool 2.1: `edit_image`

**Purpose**: Simple single-image editing with text instructions

**Parameters**:
```typescript
{
  inputImagePath: string;   // Required - source image
  instruction: string;      // Required - what to change
  preserveStyle?: boolean;  // Maintain original aesthetics
  aspectRatio?: AspectRatio;
  outputFormat?: OutputFormat;
}
```

**Model**: `gemini-3-pro-image-preview`

**Use Cases**:
- Remove/add elements
- Color adjustments
- Style modifications
- Background changes

---

#### Tool 2.2: `blend_images`

**Purpose**: Combine elements from multiple images

**Parameters**:
```typescript
{
  instruction: string;      // Required - how to blend
  primaryImage: string;     // Main image path
  referenceImages: string[]; // Additional reference paths (max 3)
  aspectRatio?: AspectRatio;
  imageSize?: '2K' | '4K';
}
```

**Model**: `gemini-3-pro-image-preview`

**Implementation Note**: Uses `blendImages: true` flag internally with structured prompt

**Use Cases**:
- Composite image creation
- Character placement in scenes
- Product mockups
- Creative compositing

---

#### Tool 2.3: `remove_background`

**Purpose**: Remove background from images to create transparent PNG output

**Parameters**:
```typescript
{
  inputImagePath: string;     // Required - source image path
  outputFormat?: 'png';       // Always PNG for transparency (locked)
  edgeRefinement?: 'fast' | 'balanced' | 'precise';  // Edge quality level
  returnDataUrl?: boolean;    // Return base64 data URL instead of file
}
```

**Technical Implementation**:
- Uses `@imgly/background-removal-node` library (AGPL-3.0)
- Gemini API does NOT support native transparent background generation
- Sharp library handles alpha channel preservation in output

**Library Details**:
```typescript
// @imgly/background-removal-node (6.9k GitHub stars)
import { removeBackground } from '@imgly/background-removal-node';

const blob = await removeBackground(inputBuffer, {
  model: 'medium',  // 'small' | 'medium' | 'large'
  output: {
    format: 'image/png',
    quality: 1.0,  // PNG is lossless
  }
});
```

**Edge Refinement Mapping**:
| Preset | Model | Processing Time | Quality |
|--------|-------|-----------------|---------|
| fast | small | ~1-2s | Good for simple shapes |
| balanced | medium | ~2-4s | Best for most cases |
| precise | large | ~4-8s | Complex hair/fur edges |

**Use Cases**:
- E-commerce product cutouts
- Profile picture avatars
- Sticker/emoji creation
- Design asset preparation
- Marketing composite materials

---

### Category 3: Specialized Generators

#### Tool 3.1: `generate_logo`

**Purpose**: Generate professional logos with text

**Parameters**:
```typescript
{
  companyName: string;        // Required - text to include
  industry: string;           // Required - business domain
  style: 'minimalist' | 'modern' | 'traditional' | 'playful' | 'luxury';
  colorScheme?: string;       // e.g., "blue and gold"
  tagline?: string;           // Optional slogan
  background?: 'transparent' | 'white' | 'dark';
}
```

**Model**: `gemini-3-pro-image-preview`

**Pre-configured Settings**:
- `aspectRatio`: '1:1' (default)
- `imageSize`: '2K' (for text clarity)
- Structured prompt template optimized for logo generation

**Prompt Template**:
```
Professional {style} logo design for a {industry} company.
Company name: "{companyName}"
{tagline ? `Tagline: "${tagline}"` : ''}
Color scheme: {colorScheme || 'professional colors'}
Background: {background}
Style: clean, scalable, memorable, modern logo design.
```

**Use Cases**:
- Startup branding
- Small business logos
- Event branding
- Social media profiles

---

#### Tool 3.2: `generate_portrait`

**Purpose**: Generate professional portraits and headshots

**Parameters**:
```typescript
{
  description: string;        // Required - person description
  style: 'professional' | 'casual' | 'artistic' | 'cinematic';
  lighting?: 'natural' | 'studio' | 'dramatic' | 'soft';
  background?: 'white' | 'office' | 'outdoor' | 'abstract' | string;
  framing?: 'headshot' | 'half_body' | 'full_body';
}
```

**Model**: `gemini-3-pro-image-preview`

**Pre-configured Settings**:
- `aspectRatio`: '3:4' or '4:5' (portrait-optimized)
- `imageSize`: '2K'
- Prompt enhancement with photography terminology

**Use Cases**:
- LinkedIn profile photos
- Team page avatars
- Marketing personas
- Character design

---

#### Tool 3.3: `generate_product`

**Purpose**: Generate professional product photography

**Parameters**:
```typescript
{
  productDescription: string;   // Required
  setting?: 'studio' | 'lifestyle' | 'flat_lay' | 'contextual';
  background?: 'white' | 'gradient' | 'scene' | string;
  angle?: 'front' | 'side' | 'top' | 'three_quarter' | 'hero';
  lighting?: 'bright' | 'soft' | 'dramatic' | 'natural';
}
```

**Model**: `gemini-3-pro-image-preview`

**Pre-configured Settings**:
- `imageSize`: '4K' (e-commerce needs high-res)
- `aspectRatio`: '1:1' or '4:3' (common for product photos)
- Professional product photography prompt optimization

**Use Cases**:
- E-commerce listings
- Product catalogs
- Marketing materials
- Social media product posts

---

#### Tool 3.4: `generate_infographic`

**Purpose**: Generate informational graphics and diagrams

**Parameters**:
```typescript
{
  topic: string;              // Required - subject matter
  style: 'educational' | 'corporate' | 'playful' | 'minimalist';
  keyPoints?: string[];       // Main information to include
  colorScheme?: string;
  useGoogleSearch?: boolean;  // For factual accuracy
}
```

**Model**: `gemini-3-pro-image-preview`

**Pre-configured Settings**:
- `aspectRatio`: '9:16' (vertical infographic) or '16:9' (horizontal)
- `imageSize`: '2K' for text readability
- `useWorldKnowledge`: true for factual content

**Use Cases**:
- Educational materials
- Process documentation
- Data visualization
- Social media explainers

---

#### Tool 3.5: `generate_social_media`

**Purpose**: Generate platform-optimized social media images

**Parameters**:
```typescript
{
  content: string;            // Required - what to show
  platform: 'instagram_post' | 'instagram_story' | 'twitter' | 'linkedin' | 'youtube_thumbnail' | 'facebook';
  style?: 'minimal' | 'bold' | 'elegant' | 'fun';
  includeText?: string;       // Text overlay to include
}
```

**Model**: `gemini-3-pro-image-preview`

**Pre-configured Settings by Platform**:
| Platform | Aspect Ratio | Notes |
|----------|--------------|-------|
| instagram_post | 1:1 | Square format |
| instagram_story | 9:16 | Vertical full-screen |
| twitter | 16:9 | Timeline optimized |
| linkedin | 1:1 or 4:3 | Professional style |
| youtube_thumbnail | 16:9 | High contrast, readable text |
| facebook | 16:9 | News feed optimized |

**Use Cases**:
- Social media content calendars
- Marketing campaigns
- Personal branding
- Business promotion

---

#### Tool 3.6: `generate_icon`

**Purpose**: Generate icons, avatars, stickers with various gestures and styles

**Parameters**:
```typescript
{
  characterDescription: string;   // Required - character/subject description
  emotion?: 'happy' | 'sad' | 'excited' | 'angry' | 'surprised' | 'cool' | 'thinking' | 'love';
  gesture?: 'wave' | 'thumbs_up' | 'peace' | 'pointing' | 'shrug' | 'celebrate' | 'facepalm';
  style: 'chibi' | 'flat' | '3d' | 'pixel' | 'minimalist' | 'cartoon' | 'realistic';
  background?: 'transparent' | 'solid' | 'gradient';
  backgroundColor?: string;       // For solid background (e.g., "#FF5733")
  size?: 'small' | 'medium' | 'large';  // Complexity level
}
```

**Model**: `gemini-3-pro-image-preview`

**Pre-configured Settings**:
- `aspectRatio`: '1:1' (icons are always square)
- `imageSize`: '2K' (for crisp edges at small display sizes)
- Post-processing: `remove_background` for transparent option

**Prompt Engineering Best Practices**:
```
Profile Picture/Avatar:
- Focus on face/head, clearly visible at small sizes
- Simple, uncluttered background
- Strong, recognizable silhouette
- High contrast colors

Chibi/Sticker Style:
- "Chibi-style character with {emotion} expression"
- "Simplified character model, cute proportions"
- "Single character, isolated, no background elements"
- "Clear outline, vibrant colors, expressive eyes"

Mini-Avatar Template:
"{style} style icon of {characterDescription}, {emotion} expression,
{gesture} gesture, centered composition, clean edges,
suitable for profile picture or app icon"
```

**Use Cases**:
- App/game avatars
- Social media profile pictures
- Chat stickers/emojis
- Notification icons
- Team member illustrations
- Mascot variations

---

#### Tool 3.7: `generate_ugc`

**Purpose**: Generate User-Generated Content (UGC) style authentic-looking images

**Parameters**:
```typescript
{
  content: string;              // Required - what the image shows
  ugcType: 'handheld' | 'unboxing' | 'try_on' | 'lifestyle' | 'before_after' | 'review';
  cameraQuality?: 'iphone' | 'android' | 'dslr_casual';  // Default: iphone
  composition?: 'centered' | 'off_center' | 'pov' | 'mirror_selfie';
  lighting?: 'natural' | 'indoor_warm' | 'outdoor' | 'ring_light';
  imperfections?: boolean;      // Add authentic flaws (default: true)
  includeHands?: boolean;       // Show hands holding product (default: false)
  platform?: 'tiktok' | 'instagram' | 'youtube' | 'generic';
}
```

**Model**: `gemini-3-pro-image-preview`

**Pre-configured Settings**:
- `aspectRatio`: Based on platform (9:16 for TikTok/Stories, 1:1 for Instagram)
- `imageSize`: Standard (UGC shouldn't look too polished)
- Prompt enhancement with authenticity keywords

**UGC Authenticity Elements**:
| Element | Implementation | Example Prompt |
|---------|----------------|----------------|
| Camera Quality | "Shot on iPhone with natural smartphone depth of field" | Adds realistic phone camera look |
| Composition | "Slightly off-center, showing someone's arm extended" | Avoids perfect centering |
| Lighting | "Warm golden hour sunlight coming through a window" | Natural, not studio |
| Authentic Detail | "Thumb partially visible in the lower-left corner" | Human presence |
| Natural Imperfections | "Mild grain and slight motion blur" | Not too perfect |

**UGC Type Templates**:
```
Handheld Product:
"Casual handheld photo of {content}, shot on iPhone,
natural indoor lighting, person's hand visible holding the item,
slightly off-center composition, authentic social media style"

Unboxing:
"First-person POV unboxing moment of {content},
cardboard box partially visible, tissue paper,
excited reveal moment, natural room lighting,
hands reaching into the frame"

Try-On/Review:
"Mirror selfie trying on {content},
casual bedroom background, phone visible in reflection,
natural pose, authentic influencer style"

Lifestyle:
"Candid lifestyle shot featuring {content},
natural home environment, lived-in aesthetic,
warm ambient lighting, Instagram-worthy but authentic"
```

**Use Cases**:
- Social media ad creatives (feels native, not ad-like)
- Influencer-style content for brands
- A/B testing ad variations
- E-commerce social proof imagery
- Product launch teasers
- Testimonial visuals

---

### Category 4: Utility Tools

#### Tool 4.1: `convert_image`

**Purpose**: Convert images between formats with compression options

**Parameters**:
```typescript
{
  inputImagePath: string;     // Required
  outputFormat: 'png' | 'jpeg' | 'webp' | 'avif';
  compressionPreset?: 'lossless' | 'high' | 'balanced' | 'maximum';
  quality?: number;           // 1-100, overrides preset
  stripMetadata?: boolean;
}
```

**Note**: This tool does NOT use Gemini API - it uses Sharp library directly

**Use Cases**:
- Web optimization
- Format standardization
- Size reduction for storage
- Metadata removal for privacy

---

#### Tool 4.2: `analyze_image`

**Purpose**: Get detailed AI description of an image

**Parameters**:
```typescript
{
  imagePath: string;          // Required
  analysisType?: 'description' | 'detailed' | 'technical';
}
```

**Model**: `gemini-3-pro-image-preview` (with text response modality)

**Returns**:
```typescript
{
  description: string;
  subjects: string[];
  style: string;
  colors: string[];
  mood: string;
  technicalDetails?: {
    composition: string;
    lighting: string;
    quality: string;
  };
}
```

**Use Cases**:
- Image cataloging
- Accessibility descriptions
- Content analysis
- Style analysis for reproduction

---

### Category 5: Workflow Tools

#### Tool 5.1: `generate_character_set`

**Purpose**: Generate consistent character in multiple poses/scenes

**Parameters**:
```typescript
{
  characterDescription: string;  // Required - detailed character description
  scenes: string[];              // Required - list of scenarios (max 4)
  style?: 'realistic' | 'illustrated' | 'anime' | 'cartoon';
  aspectRatio?: AspectRatio;
}
```

**Model**: `gemini-3-pro-image-preview`

**Implementation**:
- Uses `maintainCharacterConsistency: true`
- Generates multiple images sequentially with consistent prompt structure
- Returns array of image paths

**Use Cases**:
- Game character design
- Storyboard creation
- Comic/manga panels
- Marketing character consistency

---

#### Tool 5.2: `style_transfer`

**Purpose**: Apply the visual style of one image to new content

**Parameters**:
```typescript
{
  contentDescription: string;   // Required - what to generate
  styleImagePath: string;       // Required - style reference
  styleStrength?: 'subtle' | 'balanced' | 'strong';
  aspectRatio?: AspectRatio;
}
```

**Model**: `gemini-3-pro-image-preview`

**Implementation**:
- Uses inputImagePath as style reference
- Prompt engineering to extract and apply style

**Use Cases**:
- Brand style consistency
- Artistic transformations
- Photo stylization
- Content repurposing

---

## Part 5: Implementation Priority Matrix

### Phase 1: Foundation (High Impact, Low-Medium Effort)

| Tool | Priority | Effort | Impact | Notes |
|------|----------|--------|--------|-------|
| `generate_image` (simplified) | P0 | Low | High | Refactor existing, reduce params |
| `generate_image_pro` | P0 | Low | High | Keep current as "pro" version |
| `edit_image` | P0 | Medium | High | Extract editing logic |
| `convert_image` | P1 | Low | Medium | Already partially implemented |

### Phase 2: Specialization (High User Value)

| Tool | Priority | Effort | Impact | Notes |
|------|----------|--------|--------|-------|
| `generate_logo` | P1 | Medium | High | High market demand |
| `generate_product` | P1 | Medium | High | E-commerce market |
| `generate_social_media` | P1 | Medium | High | Content creators |
| `generate_icon` | P1 | Medium | High | Avatars, stickers, emojis - high demand |
| `generate_ugc` | P1 | Medium | High | Trending for social media marketing |
| `remove_background` | P1 | Medium | High | Required for transparent PNGs, cutouts |
| `generate_portrait` | P2 | Medium | Medium | Personal branding |

### Phase 3: Advanced (Power Users)

| Tool | Priority | Effort | Impact | Notes |
|------|----------|--------|--------|-------|
| `blend_images` | P2 | Medium | Medium | Creative professionals |
| `generate_infographic` | P2 | Medium | Medium | Educational market |
| `analyze_image` | P2 | Low | Medium | Utility feature |

### Phase 4: Workflows (Differentiation)

| Tool | Priority | Effort | Impact | Notes |
|------|----------|--------|--------|-------|
| `generate_character_set` | P3 | High | Medium | Niche but unique |
| `style_transfer` | P3 | Medium | Medium | Artistic feature |

---

## Part 6: Technical Implementation Considerations

### Tool Registration Pattern

```typescript
// Simplified tool registration for specialized tools
const SPECIALIZED_TOOLS = {
  generate_logo: {
    defaults: {
      aspectRatio: '1:1',
      imageSize: '2K',
    },
    promptTemplate: (params) => buildLogoPrompt(params),
  },
  generate_product: {
    defaults: {
      imageSize: '4K',
      aspectRatio: '1:1',
    },
    promptTemplate: (params) => buildProductPrompt(params),
  },
  // ... other specialized tools
};
```

### Context Efficiency Improvements

**Current**: Single tool with 14+ parameters = ~500 tokens per tool listing

**Proposed**:
- `generate_image` (simplified): 4 parameters = ~100 tokens
- Specialized tools: 4-6 parameters each = ~120 tokens

**Benefit**:
- 70-80% reduction in context overhead for simple use cases
- Clearer AI understanding of tool purpose
- Better parameter selection by AI agents

### Shared Infrastructure

All tools share the same underlying infrastructure:
- `gemini-3-pro-image-preview` model
- Structured prompt generator
- Image processor (Sharp)
- File manager
- Response builder
- Error handler

### Background Removal Integration

The `remove_background` tool requires an external library since Gemini API does not support native transparent background generation.

**Recommended Library**: `@imgly/background-removal-node`
- **GitHub Stars**: 6.9k+
- **License**: AGPL-3.0 (important for commercial use considerations)
- **Performance**: Uses ONNX runtime for efficient inference
- **Models**: Small (~30MB), Medium (~80MB), Large (~180MB)

```typescript
// Installation
npm install @imgly/background-removal-node

// Usage pattern for MCP integration
import { removeBackground } from '@imgly/background-removal-node';

async function removeBackgroundFromImage(
  inputBuffer: Buffer,
  model: 'small' | 'medium' | 'large' = 'medium'
): Promise<Buffer> {
  const blob = await removeBackground(inputBuffer, {
    model,
    output: {
      format: 'image/png',
      quality: 1.0,
    }
  });

  // Convert Blob to Buffer
  const arrayBuffer = await blob.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
```

**Integration with Sharp**:
```typescript
// After background removal, Sharp can further process the transparent PNG
import sharp from 'sharp';

// Preserve alpha channel when saving
await sharp(transparentBuffer)
  .png({ compressionLevel: 9 })
  .toFile(outputPath);

// Optional: Add solid background if needed
await sharp(transparentBuffer)
  .flatten({ background: { r: 255, g: 255, b: 255 } }) // White background
  .jpeg({ quality: 90 })
  .toFile(outputPath);
```

### Additional Dependencies Summary

| Tool | External Dependency | License | Notes |
|------|---------------------|---------|-------|
| `remove_background` | @imgly/background-removal-node | AGPL-3.0 | AI background removal |
| All image processing | sharp | Apache-2.0 | Already installed |
| All generation | @google/generative-ai | Apache-2.0 | Already installed |

---

## Part 7: User Experience Improvements

### For Non-Technical Users (Target Audience)

1. **Purpose-Based Tool Names**:
   - ❌ "generate_image with parameters..."
   - ✅ "generate_logo for my business"

2. **Preset-Based Options**:
   - ❌ `aspectRatio: '9:16', imageSize: '2K'`
   - ✅ `platform: 'instagram_story'`

3. **Natural Language Intent Recognition**:
   - "Make me a logo" → Route to `generate_logo`
   - "Edit this photo" → Route to `edit_image`
   - "Create product photos" → Route to `generate_product`

### For AI Agents (Claude, GPT, etc.)

1. **Clear Tool Descriptions**: Each tool has a single, clear purpose
2. **Reduced Parameter Confusion**: Fewer choices = better selection
3. **Contextual Defaults**: Tools apply sensible defaults for their use case

---

## Part 8: Migration Strategy

### Backward Compatibility

The current `generate_image` tool becomes `generate_image_pro`:
- All existing parameters preserved
- No breaking changes for current users
- New simplified `generate_image` added alongside

### Gradual Rollout

```
Phase 1: Add generate_image (simplified) + generate_image_pro
Phase 2: Add specialized generators (logo, product, social_media)
Phase 3: Add editing tools (edit_image, blend_images)
Phase 4: Add workflow tools (character_set, style_transfer)
```

---

## Part 9: Success Metrics

### Key Performance Indicators

| Metric | Current Baseline | Target (3 months) | Target (6 months) |
|--------|------------------|-------------------|-------------------|
| Tool Selection Accuracy | N/A | 85% | 95% |
| Average Prompt to Image Time | ~5s | ~4s | ~3s |
| User Retry Rate | Unknown | <15% | <10% |
| Context Tokens per Call | ~500 | ~150 | ~100 |
| First-Generation Success | Unknown | 80% | 90% |

### User Satisfaction Indicators

- First-generation success rate
- Feature discovery rate
- Return usage rate
- Tool selection accuracy by AI agents

---

## Conclusion

The current `mcp-image` implementation provides a solid foundation with `gemini-3-pro-image-preview`. By strategically separating tools by use case and implementing specialized generators, this MCP server can become a **comprehensive, user-friendly, and powerful image generation platform**.

The proposed tool separation strategy:
1. **Reduces cognitive load** for AI agents selecting appropriate tools
2. **Improves context efficiency** by 70-80% for common use cases
3. **Creates market differentiation** through specialized workflows
4. **Serves non-technical users** through preset-based, intuitive interfaces
5. **Maintains full power** for advanced users via `generate_image_pro`

### Recommended Next Steps

1. **Immediate**: Refactor current tool into `generate_image` (simple) + `generate_image_pro`
2. **Short-term**: Add `generate_logo`, `generate_product`, `generate_social_media`
3. **Short-term**: Add `generate_icon`, `generate_ugc` (high market demand)
4. **Medium-term**: Add `edit_image`, `blend_images`, and `remove_background`
5. **Long-term**: Build workflow tools for advanced use cases

---

*This analysis was prepared based on comprehensive review of the current codebase and Google's official Gemini Image Generation documentation. All recommendations are designed to work with the `gemini-3-pro-image-preview` model while maximizing value for both technical and non-technical users.*
