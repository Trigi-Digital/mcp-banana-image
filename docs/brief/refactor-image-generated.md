# Brief Teknis: Refactor & Konsolidasi Image Generation Tool

> **Status**: Approved  
> **Author**: AI Assistant  
> **Date**: 2026-01-17  
> **Priority**: High  
> **Estimated Effort**: 2-3 days  
> **Breaking Change**: No (with deprecation strategy)

---

## 1. Executive Summary

### Keputusan

| Keputusan | Detail |
|-----------|--------|
| **Keep** | `generate_image` sebagai satu-satunya tool generation |
| **Delete** | `generate_image_pro` (redundant, 100% identical logic) |
| **Enhance** | Tambah integrated resize (`targetWidth`, `targetHeight`) |
| **Cleanup** | Hapus semua dead code terkait `generate_image_pro` |

### Alasan Konsolidasi

```
FAKTA SAAT INI:
├── generate_image_pro/handler.ts
│   └── return handleGenerateImage(rawParams, deps)  // Delegate saja!
├── generate_image_pro/schema.ts
│   └── export const generateImageProSchema = generateImageSchema  // Re-export!
└── KESIMPULAN: 100% IDENTICAL - hanya beda nama & deskripsi
```

**Masalah**:
- 2 tools identik = membingungkan user & AI agent
- Maintenance burden untuk code yang redundant
- Dokumentasi duplikat
- Token waste saat AI harus memilih antara keduanya

### Target Hasil

```
BEFORE:
├── generate_image          (basic, delegates internally)
├── generate_image_pro      (full params, delegates to generate_image)
└── resize_image            (separate tool, manual chain)

AFTER:
├── generate_image          (UNIFIED: full params + integrated resize)
└── resize_image            (tetap ada untuk standalone resize)
```

---

## 2. Scope of Changes

### 2.1 Files to MODIFY

| File | Action |
|------|--------|
| `src/tools/generate-image/schema.ts` | Add resize params |
| `src/tools/generate-image/handler.ts` | Add resize logic |
| `src/tools/index.ts` | Remove `generate_image_pro` entry, update description |
| `src/tools/types.ts` | Remove `GENERATE_IMAGE_PRO` from ToolNames |
| `docs/api/generate-image.md` | Update with new params |

### 2.2 Files to DELETE (Dead Code Cleanup)

| File/Folder | Reason |
|-------------|--------|
| `src/tools/generate-image-pro/` | Entire folder - redundant |
| `src/tools/generate-image-pro/index.ts` | Dead code |
| `src/tools/generate-image-pro/handler.ts` | Only delegates, no unique logic |
| `src/tools/generate-image-pro/schema.ts` | Only re-exports |
| `src/tools/generate-image-pro/__tests__/` | Tests for dead code |
| `docs/api/generate-image-pro.md` | Deprecated doc |

### 2.3 Out of Scope

- Gemini API client (tidak berubah)
- `resize_image` tool (tetap ada sebagai standalone)
- Tools lain (tidak terpengaruh)

---

## 3. Technical Design

### 3.1 New Schema Parameters

**File**: `src/tools/generate-image/schema.ts`

```typescript
// === ADD AFTER LINE 150 (before .refine() calls) ===

/** Target width in pixels for final output (1-16384) */
targetWidth: z
  .number()
  .int('targetWidth validation failed: must be an integer')
  .min(1, 'targetWidth validation failed: minimum is 1 pixel')
  .max(16384, 'targetWidth validation failed: maximum is 16384 pixels')
  .optional(),

/** Target height in pixels for final output (1-16384) */
targetHeight: z
  .number()
  .int('targetHeight validation failed: must be an integer')
  .min(1, 'targetHeight validation failed: minimum is 1 pixel')
  .max(16384, 'targetHeight validation failed: maximum is 16384 pixels')
  .optional(),

/** Resize fit mode: cover, contain, fill, inside, outside */
resizeFit: z
  .enum(['cover', 'contain', 'fill', 'inside', 'outside'], {
    error: 'resizeFit validation failed: must be cover, contain, fill, inside, or outside',
  })
  .optional(),

/** Background color for letterboxing (hex: #RRGGBB or #RRGGBBAA) */
resizeBackground: z
  .string()
  .regex(
    /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/,
    'resizeBackground validation failed: must be hex color (e.g., #FFFFFF)'
  )
  .optional(),
```

### 3.2 Handler Resize Logic

**File**: `src/tools/generate-image/handler.ts`

```typescript
// === ADD IMPORT at top ===
import type { ResizeOptions } from 'src/core/image-processor'

// === ADD AFTER format conversion (around line 358) ===

// Auto-resize if target dimensions specified
if (validatedParams.targetWidth !== undefined || validatedParams.targetHeight !== undefined) {
  const resizeStartTime = Date.now()

  // Build resize options (exactOptionalPropertyTypes compliant)
  const resizeOptions: ResizeOptions = {
    stripMetadata: validatedParams.stripMetadata !== false,
    outputFormat: outputFormat,
  }

  if (validatedParams.targetWidth !== undefined) {
    resizeOptions.width = validatedParams.targetWidth
  }
  if (validatedParams.targetHeight !== undefined) {
    resizeOptions.height = validatedParams.targetHeight
  }
  if (validatedParams.resizeFit !== undefined) {
    resizeOptions.fit = validatedParams.resizeFit
  } else {
    resizeOptions.fit = 'contain' // Default
  }
  if (validatedParams.resizeBackground !== undefined) {
    resizeOptions.background = validatedParams.resizeBackground
  }
  if (validatedParams.compressionPreset !== undefined) {
    resizeOptions.compressionPreset = validatedParams.compressionPreset
  }
  if (validatedParams.quality !== undefined) {
    resizeOptions.quality = validatedParams.quality
  }

  logger.info('generate-image-handler', 'Auto-resize triggered', {
    targetWidth: validatedParams.targetWidth,
    targetHeight: validatedParams.targetHeight,
    fit: resizeOptions.fit,
  })

  const resizeResult = await imageProcessor.resize(finalImageBuffer, resizeOptions)

  if (!resizeResult.success) {
    throw new InputValidationError(
      `Auto-resize failed: ${resizeResult.error.message}`,
      resizeResult.error.suggestion
    )
  }

  finalImageBuffer = resizeResult.data.buffer

  logger.info('generate-image-handler', 'Auto-resize completed', {
    resizeTimeMs: Date.now() - resizeStartTime,
    inputSize: generationResult.data.imageData.length,
    outputSize: finalImageBuffer.length,
    finalWidth: resizeResult.data.width,
    finalHeight: resizeResult.data.height,
  })
}
```

### 3.3 Registry Updates

**File**: `src/tools/index.ts`

```diff
// === REMOVE IMPORT ===
- import { generateImageProSchema } from './generate-image-pro/schema'

// === UPDATE TOOL DESCRIPTION ===
[ToolNames.GENERATE_IMAGE]: {
  useCase:
-   'Generate images from simple text prompts with automatic prompt enhancement for professional results.',
+   'Generate images from text prompts with full control over all parameters and optional auto-resize.',
  whenToUse: [
-   'User wants a quick image from a simple description',
-   'No advanced parameters are needed',
-   'User is not a prompt engineering expert',
+   'Any image generation from text prompts',
+   'Need specific pixel dimensions (use targetWidth/targetHeight)',
+   'Professional use with precise control over all parameters',
+   'Quick generation with sensible defaults',
  ],
  notFor: [
-   { scenario: 'Fine-grained control over image parameters', alternative: 'generate_image_pro' },
    { scenario: 'Editing existing images', alternative: 'edit_image' },
    { scenario: 'Format conversion only', alternative: 'convert_image' },
+   { scenario: 'Resize existing image without regeneration', alternative: 'resize_image' },
  ],
- chainWith: 'IMPORTANT: If user requests specific pixel dimensions...',
  example: 'Generate a 1920x1080 hero image for a coffee shop website',
},

// === DELETE ENTIRE generate_image_pro ENTRY ===
- [ToolNames.GENERATE_IMAGE_PRO]: {
-   tool: { ... },
-   handler: generateImageProHandler,
-   metadata: { ... },
- },
```

### 3.4 Types Updates

**File**: `src/tools/types.ts`

```diff
export const ToolNames = {
  GENERATE_IMAGE: 'generate_image',
- GENERATE_IMAGE_PRO: 'generate_image_pro',
  EDIT_IMAGE: 'edit_image',
  CONVERT_IMAGE: 'convert_image',
  // ... rest unchanged
} as const

export type ToolName =
  | 'generate_image'
- | 'generate_image_pro'
  | 'edit_image'
  | 'convert_image'
  // ... rest unchanged
```

---

## 4. Dead Code Deletion Checklist

### 4.1 Files to Delete

```bash
# Delete entire generate-image-pro folder
rm -rf src/tools/generate-image-pro/

# Files that will be deleted:
# - src/tools/generate-image-pro/index.ts
# - src/tools/generate-image-pro/handler.ts
# - src/tools/generate-image-pro/schema.ts
# - src/tools/generate-image-pro/__tests__/handler.test.ts
# - src/tools/generate-image-pro/__tests__/schema.test.ts

# Delete deprecated documentation
rm docs/api/generate-image-pro.md
```

### 4.2 References to Remove

| File | Reference to Remove |
|------|---------------------|
| `src/tools/index.ts` | Import & registry entry for `generate_image_pro` |
| `src/tools/types.ts` | `GENERATE_IMAGE_PRO` from ToolNames |
| `src/server/mcpServer.ts` | Handler registration for `generate_image_pro` (if exists) |

### 4.3 Verification Commands

```bash
# After deletion, verify no broken references
npm run build                    # Should succeed
npm run test                     # Should pass
npm run check:unused             # Should not report generate_image_pro
grep -r "generate_image_pro" src/  # Should return nothing
grep -r "GENERATE_IMAGE_PRO" src/  # Should return nothing
```

---

## 5. Deprecation Strategy (Optional Safety)

Jika ingin extra safety sebelum hard delete:

### Phase 1: Soft Deprecation (v1.8.0) - OPTIONAL

```typescript
// src/tools/index.ts - Add alias temporarily
[ToolNames.GENERATE_IMAGE_PRO]: {
  tool: {
    name: 'generate_image_pro',
    description: '⚠️ DEPRECATED: Use generate_image instead. This tool will be removed in v2.0.',
    inputSchema: zodToMcpInputSchema(generateImageSchema, 'GenerateImageInput'),
  },
  handler: generateImageHandler, // Points to same handler
  metadata: { deprecated: true, ... },
},
```

### Phase 2: Hard Delete (v2.0.0)

- Remove alias entry
- Delete folder
- Update changelog with breaking change notice

### Rekomendasi

Karena:
1. MCP ini masih dalam development aktif
2. `generate_image_pro` kemungkinan belum banyak dipakai
3. Kedua tool 100% identik

**→ Langsung hard delete di v1.8.0 TANPA soft deprecation phase**

---

## 6. Final Parameter List

Setelah refactor, `generate_image` akan memiliki parameter lengkap:

### Required

| Parameter | Type | Description |
|-----------|------|-------------|
| `prompt` | string | Text prompt (1-4000 chars) |

### Generation Control

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `aspectRatio` | enum | `"1:1"` | 1:1, 2:3, 3:2, 3:4, 4:3, 4:5, 5:4, 9:16, 16:9, 21:9 |
| `imageSize` | enum | - | 2K or 4K resolution |
| `style` | enum | - | photorealistic, illustration, 3d-render, anime, etc. |
| `skipPromptEnhancement` | boolean | `false` | Skip AI prompt enhancement |
| `showEnhancedPrompt` | boolean | `false` | Return enhanced prompt |
| `purpose` | string | - | Intended purpose hint |

### Output Control

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `outputFormat` | enum | `"png"` | png, jpeg, webp, avif |
| `compressionPreset` | enum | - | lossless, high, balanced, maximum |
| `quality` | integer | - | Custom quality 1-100 |
| `fileName` | string | auto | Output filename |
| `stripMetadata` | boolean | `true` | Remove EXIF data |

### Auto-Resize (NEW)

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `targetWidth` | integer | - | Target width in pixels (1-16384) |
| `targetHeight` | integer | - | Target height in pixels (1-16384) |
| `resizeFit` | enum | `"contain"` | cover, contain, fill, inside, outside |
| `resizeBackground` | string | - | Hex color for letterbox (#RRGGBB) |

### Advanced Features

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `inputImagePath` | string | - | Path to input image |
| `inputImage` | string | - | Base64 input image |
| `inputImageMimeType` | enum | - | MIME type of input |
| `blendImages` | boolean | `false` | Multi-image blending |
| `maintainCharacterConsistency` | boolean | `false` | Character consistency |
| `useWorldKnowledge` | boolean | `false` | World knowledge grounding |
| `useGoogleSearch` | boolean | `false` | Google Search grounding |

---

## 7. Usage Examples

### Basic Generation

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "a cute cat sitting on a couch"
  }
}
```

### With Specific Dimensions (NEW - No Chain Needed!)

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "professional headshot portrait",
    "aspectRatio": "3:4",
    "imageSize": "4K",
    "targetWidth": 800,
    "targetHeight": 1067,
    "resizeFit": "cover"
  }
}
```

### Full Control (Previously generate_image_pro)

```json
{
  "tool": "generate_image",
  "arguments": {
    "prompt": "luxury watch on black velvet",
    "aspectRatio": "4:3",
    "imageSize": "4K",
    "style": "photorealistic",
    "outputFormat": "webp",
    "compressionPreset": "high",
    "quality": 95,
    "targetWidth": 1920,
    "targetHeight": 1440,
    "fileName": "watch-hero"
  }
}
```

---

## 8. Testing Requirements

### Unit Tests to Add

| Test Case | File |
|-----------|------|
| Schema accepts targetWidth/targetHeight | `schema.test.ts` |
| Schema rejects invalid dimensions | `schema.test.ts` |
| Schema accepts resizeFit enum values | `schema.test.ts` |
| Handler triggers resize when dimensions set | `handler.test.ts` |
| Handler skips resize when no dimensions | `handler.test.ts` |
| Handler propagates resize errors correctly | `handler.test.ts` |
| Output format preserved through resize | `handler.test.ts` |

### Tests to Delete (Dead Code)

```bash
rm src/tools/generate-image-pro/__tests__/handler.test.ts
rm src/tools/generate-image-pro/__tests__/schema.test.ts
```

### Verification

```bash
npm run test                      # All tests pass
npm run test:coverage             # Coverage > 80%
npm run check:all                 # Full validation
```

---

## 9. Implementation Checklist

### Day 1: Schema & Handler

- [ ] Add 4 new parameters to `src/tools/generate-image/schema.ts`
- [ ] Add resize logic to `src/tools/generate-image/handler.ts`
- [ ] Import `ResizeOptions` type
- [ ] Add unit tests for new parameters
- [ ] Run `npm run build` - verify no errors

### Day 2: Cleanup & Registry

- [ ] Delete `src/tools/generate-image-pro/` folder entirely
- [ ] Delete `docs/api/generate-image-pro.md`
- [ ] Remove `GENERATE_IMAGE_PRO` from `src/tools/types.ts`
- [ ] Remove registry entry from `src/tools/index.ts`
- [ ] Remove import of `generateImageProSchema`
- [ ] Update tool description in registry
- [ ] Run `npm run build` - verify no errors
- [ ] Run `npm run test` - verify all pass
- [ ] Run `grep -r "generate_image_pro" src/` - verify nothing found

### Day 3: Documentation & Release

- [ ] Update `docs/api/generate-image.md` with new parameters
- [ ] Update `docs/quick-start.md` examples
- [ ] Update `README.md` tool list
- [ ] Update `CHANGELOG.md`
- [ ] Run `npm run check:all`
- [ ] Manual test with real Gemini API
- [ ] Create PR

---

## 10. Risks & Mitigations

| Risk | Severity | Mitigation |
|------|----------|------------|
| External users calling `generate_image_pro` | 🟡 Medium | Add clear deprecation notice in release notes |
| Resize adds latency | 🟢 Low | Only triggers when targetWidth/Height set |
| Memory usage for large resizes | 🟢 Low | Sharp handles streaming internally |
| Tests referencing deleted code | 🟢 Low | Delete tests along with code |

---

## 11. Success Criteria

| Criteria | Target |
|----------|--------|
| Build succeeds | ✅ |
| All tests pass | ✅ |
| No grep results for `generate_image_pro` | ✅ |
| Coverage > 80% on modified files | ✅ |
| `npm run check:all` passes | ✅ |
| Manual test with targetWidth works | ✅ |

---

## 12. Summary

```
ACTION ITEMS:
1. MODIFY: generate-image/schema.ts     → Add 4 resize params
2. MODIFY: generate-image/handler.ts    → Add resize logic (~40 lines)
3. DELETE: generate-image-pro/          → Entire folder (dead code)
4. DELETE: docs/api/generate-image-pro.md
5. MODIFY: tools/index.ts               → Remove entry & imports
6. MODIFY: tools/types.ts               → Remove GENERATE_IMAGE_PRO
7. UPDATE: Documentation                → New params & examples
```

**Result**: Single unified `generate_image` tool with full parameters + integrated resize capability.

---

_Document Version: 2.0_  
_Last Updated: 2026-01-17_  
_Approved: Yes_
