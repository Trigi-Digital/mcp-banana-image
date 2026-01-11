# Final Refactor & Migration Brief

**Project:** mcp-image
**Date:** 2026-01-11
**Status:** IMPLEMENTATION REQUIRED
**Priority:** HIGH - Must complete before Phase 2

---

## Executive Summary

Audit mendalam terhadap codebase mcp-image mengungkapkan bahwa **arsitektur 4-layer belum sepenuhnya diterapkan**. Meskipun Epic 1-3 Phase 1 telah selesai dengan 4 tools dan 730+ tests, masih terdapat **legacy code yang harus dihapus dan dimigrasikan** untuk mencapai arsitektur target sesuai ADR-001 dan ADR-002.

### Key Findings

| Area | Status | Action Required |
|------|--------|-----------------|
| `src/business/` folder | ❌ LEGACY | Migrate to `src/core/`, then DELETE |
| `src/api/` folder | ⚠️ COMPATIBILITY SHIM | DELETE after import updates |
| `src/types/mcp.ts` | ⚠️ LEGACY | Move to proper location |
| Tool handlers imports | ❌ USING LEGACY PATHS | Update to `src/core/` |
| `src/server/mcpServer.ts` | ❌ USING LEGACY PATHS | Update to `src/core/` |

---

## Section 1: Legacy Files to DELETE

### 1.1 Files for Complete Removal (After Migration)

These files should be **DELETED** once their functionality is migrated or imports are updated:

| File | Lines | Reason | Replacement |
|------|-------|--------|-------------|
| `src/business/imageProcessor.ts` | 303 | Superseded by core module | `src/core/image-processor/` |
| `src/api/geminiClient.ts` | 36 | Compatibility shim only | `src/core/providers/gemini/` |
| `src/api/geminiTextClient.ts` | 18 | Compatibility shim only | `src/core/providers/gemini/` |

**Total: 3 files (~357 lines)**

### 1.2 Files Requiring Migration Then Deletion

These files contain **active logic** that needs to be migrated to `src/core/` before deletion:

| File | Lines | Target Location | Status |
|------|-------|-----------------|--------|
| `src/business/fileManager.ts` | 509 | `src/core/file-manager/` | TO CREATE |
| `src/business/responseBuilder.ts` | 430 | `src/core/response-builder/` | TO CREATE |
| `src/business/__tests__/fileManager.test.ts` | N/A | `src/core/file-manager/__tests__/` | MIGRATE WITH SOURCE |
| `src/business/__tests__/responseBuilder.test.ts` | N/A | `src/core/response-builder/__tests__/` | MIGRATE WITH SOURCE |

**Total: 4 files (~939+ lines to migrate)**

### 1.3 Type File Requiring Relocation

| File | Lines | Target Location | Notes |
|------|-------|-----------------|-------|
| `src/types/mcp.ts` | 124 | `src/shared/types/mcp.ts` | Contains shared MCP types |

---

## Section 2: Imports Requiring Update

### 2.1 Tool Handler Import Updates

**File: `src/tools/generate-image/handler.ts` (Lines 13-18)**

```typescript
// ❌ CURRENT (Legacy)
import type { FileManager } from 'src/business/fileManager'
import { createFileManager } from 'src/business/fileManager'
import type { ImageProcessingOptions, ImageProcessor } from 'src/business/imageProcessor'
import { createImageProcessor } from 'src/business/imageProcessor'
import type { ResponseBuilder } from 'src/business/responseBuilder'
import { createResponseBuilder } from 'src/business/responseBuilder'

// ✅ TARGET (New Architecture)
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
// Note: generate-image uses Gemini API, not local ImageProcessor
```

**File: `src/tools/edit-image/handler.ts` (Lines 12-15)**

```typescript
// ❌ CURRENT (Legacy)
import type { FileManager } from 'src/business/fileManager'
import { createFileManager } from 'src/business/fileManager'
import type { ResponseBuilder } from 'src/business/responseBuilder'
import { createResponseBuilder } from 'src/business/responseBuilder'

// ✅ TARGET (New Architecture)
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
```

**File: `src/tools/convert-image/handler.ts` (Lines 13-18)**

```typescript
// ❌ CURRENT (Legacy)
import type { FileManager } from 'src/business/fileManager'
import { createFileManager } from 'src/business/fileManager'
import type { ResponseBuilder } from 'src/business/responseBuilder'
import { createResponseBuilder } from 'src/business/responseBuilder'

// ✅ TARGET (New Architecture)
import type { FileManager } from 'src/core/file-manager'
import { createFileManager } from 'src/core/file-manager'
import type { ResponseBuilder } from 'src/core/response-builder'
import { createResponseBuilder } from 'src/core/response-builder'
```

### 2.2 Server Import Updates

**File: `src/server/mcpServer.ts` (Lines 15, 19-25)**

```typescript
// ❌ CURRENT (Legacy)
import type { MCPServerConfig } from '../types/mcp'
import { type FileManager, createFileManager } from '../business/fileManager'
import { type ImageProcessor, createImageProcessor } from '../business/imageProcessor'
import { type ResponseBuilder, createResponseBuilder } from '../business/responseBuilder'
import type { GeminiClient } from '../api/geminiClient'
import type { GeminiTextClient } from '../api/geminiTextClient'

// ✅ TARGET (New Architecture)
import type { MCPServerConfig } from 'src/shared/types/mcp'
import { type FileManager, createFileManager } from 'src/core/file-manager'
import { type ResponseBuilder, createResponseBuilder } from 'src/core/response-builder'
import type { ImageProvider as GeminiClient } from 'src/core/providers'
import type { TextProvider as GeminiTextClient } from 'src/core/providers'
```

### 2.3 Error Handler Import Updates

**File: `src/server/errorHandler.ts` (Line 14)**

```typescript
// ❌ CURRENT (Legacy)
import type { McpToolResponse } from '../types/mcp'

// ✅ TARGET (New Architecture)
import type { McpToolResponse } from 'src/shared/types/mcp'
```

### 2.4 Response Builder Internal Imports (Will be addressed during migration)

**File: `src/business/responseBuilder.ts` (Lines 20-21)**

```typescript
// ❌ CURRENT (Legacy)
import type { GeneratedImageResult } from '../api/geminiClient'
import type { McpToolResponse } from '../types/mcp'

// ✅ TARGET (After migration to src/core/response-builder/)
import type { GenerationResult } from 'src/core/providers'
import type { McpToolResponse } from 'src/shared/types/mcp'
```

### 2.5 Test File Import Updates

**File: `src/server/__tests__/mcpServer.test.ts` (Lines 41, 60, 83)**

```typescript
// ❌ CURRENT (Legacy - relative paths)
vi.mock('../../business/fileManager', () => { ... })
vi.mock('../../business/imageGenerator', () => { ... })
vi.mock('../../business/responseBuilder', () => { ... })

// ✅ TARGET (New Architecture - path aliases)
vi.mock('src/core/file-manager', () => { ... })
vi.mock('src/core/response-builder', () => { ... })
```

---

## Section 3: Core Modules to Create

### 3.1 `src/core/file-manager/` Module

**Structure:**
```
src/core/file-manager/
├── index.ts              # Public exports
├── file-manager.ts       # Implementation (migrate from business/)
├── types.ts              # FileManager, SaveImageOptions, SaveImageResult
└── __tests__/
    └── file-manager.test.ts  # Migrate from business/__tests__/
```

**Implementation Notes:**
- Migrate `FileManagerImpl` class from `src/business/fileManager.ts`
- Keep `createFileManager()` factory function
- Remove dependency on `src/business/imageProcessor` (FORMAT_EXTENSIONS)
- Add FORMAT_EXTENSIONS locally or import from `src/core/image-processor/types`

### 3.2 `src/core/response-builder/` Module

**Structure:**
```
src/core/response-builder/
├── index.ts              # Public exports
├── response-builder.ts   # Implementation (migrate from business/)
├── types.ts              # ResponseBuilder, MCPResponse types
└── __tests__/
    └── response-builder.test.ts  # Migrate from business/__tests__/
```

**Implementation Notes:**
- Migrate `ResponseBuilderImpl` class from `src/business/responseBuilder.ts`
- Update imports to use `src/core/providers` for `GenerationResult`
- Update imports to use `src/shared/types/mcp` for `McpToolResponse`
- Keep legacy method `buildSuccessResponse()` marked as `@deprecated`

### 3.3 `src/shared/types/mcp.ts` Module

**Action:** Move `src/types/mcp.ts` to `src/shared/types/mcp.ts`

**Structure:**
```
src/shared/types/
├── mcp.ts                # Moved from src/types/mcp.ts
└── index.ts              # Re-export
```

---

## Section 4: Legacy Code Analysis

### 4.1 `src/business/imageProcessor.ts` - SUPERSEDED

**Status:** Can be DELETED immediately

**Reason:** Functionality fully replaced by `src/core/image-processor/image-processor.ts`

**Comparison:**

| Feature | Legacy (`src/business/`) | New (`src/core/image-processor/`) |
|---------|--------------------------|-----------------------------------|
| Format conversion | ✅ | ✅ |
| Compression presets | ✅ | ✅ |
| Quality control | ✅ | ✅ |
| Metadata stripping | ✅ | ✅ |
| Sharp memory management | ❌ No explicit destroy | ✅ `finally { image.destroy() }` |
| Error handling | Basic | ✅ ProcessError with codes |
| Input validation | Basic size check | ✅ Comprehensive validation |

**Action:** DELETE `src/business/imageProcessor.ts` after verifying no direct imports remain.

### 4.2 `src/api/geminiClient.ts` - COMPATIBILITY SHIM

**Status:** Can be DELETED after import updates

**Current Content:** Pure re-exports from `src/core/providers`

```typescript
// Line 9: @deprecated Import from 'src/core/providers' instead
export {
  createGeminiClient,
  resetGeminiClient,
  type GenerationParams as GeminiApiParams,
  type GenerationResult as GeneratedImageResult,
  type ImageProvider as GeminiClient,
} from 'src/core/providers'
```

**Action:** Update all imports to `src/core/providers`, then DELETE.

### 4.3 `src/api/geminiTextClient.ts` - COMPATIBILITY SHIM

**Status:** Can be DELETED after import updates

**Current Content:** Pure re-exports from `src/core/providers`

```typescript
// Line 8: @deprecated Import from 'src/core/providers' instead
export {
  createGeminiTextClient,
  resetGeminiTextClient,
  type GenerationConfig,
  type TextProvider as GeminiTextClient,
} from 'src/core/providers'
```

**Action:** Update all imports to `src/core/providers`, then DELETE.

---

## Section 5: Deprecated Functions & Variables

### 5.1 Legacy Functions to Remove

| Location | Function | Replacement |
|----------|----------|-------------|
| `src/business/fileManager.ts:497` | `ensureDirectoryExists()` (standalone) | Use `fileManager.ensureDirectoryExists()` instance method |
| `src/business/responseBuilder.ts:366` | `buildSuccessResponse()` | Use `buildSuccess()` (ADR-005) |
| `src/business/responseBuilder.ts:400` | `buildErrorResponse()` | Use `buildError()` (ADR-006) |

### 5.2 Legacy Type Aliases

| Location | Type | Replacement |
|----------|------|-------------|
| `src/api/geminiClient.ts:13` | `GeminiApiParams` | `GenerationParams` from `src/core/providers` |
| `src/api/geminiClient.ts:14` | `GeneratedImageResult` | `GenerationResult` from `src/core/providers` |
| `src/api/geminiClient.ts:15` | `GeminiClient` | `ImageProvider` from `src/core/providers` |
| `src/api/geminiClient.ts:27` | `GeminiGenerationMetadata` | Inline in `GenerationResult` |
| `src/api/geminiTextClient.ts:16` | `GeminiTextClient` | `TextProvider` from `src/core/providers` |

### 5.3 Unused Exports to Remove (After Migration)

| Location | Export | Reason |
|----------|--------|--------|
| `src/business/imageProcessor.ts:11` | `OutputFormat` (re-export) | Use `src/types/mcp` directly |
| `src/business/imageProcessor.ts:73` | `FORMAT_EXTENSIONS` | Move to `src/core/image-processor/types` if needed |
| `src/business/imageProcessor.ts:83` | `FORMAT_MIME_TYPES` | Already in `src/core/image-processor/types` |

---

## Section 6: Migration Execution Plan

### Phase 1: Prepare Core Modules (Non-Breaking)

1. **Create `src/core/file-manager/`**
   - Copy `fileManager.ts` → `src/core/file-manager/file-manager.ts`
   - Create `index.ts` with re-exports
   - Create `types.ts` with interfaces
   - Migrate tests
   - Update internal imports to use path aliases

2. **Create `src/core/response-builder/`**
   - Copy `responseBuilder.ts` → `src/core/response-builder/response-builder.ts`
   - Create `index.ts` with re-exports
   - Create `types.ts` with interfaces
   - Migrate tests
   - Update internal imports

3. **Move `src/types/mcp.ts`**
   - Move to `src/shared/types/mcp.ts`
   - Create `src/shared/types/index.ts` if not exists
   - Keep original as re-export (temporary)

### Phase 2: Update Imports (Breaking - One Commit)

4. **Update all tool handler imports**
   - `src/tools/generate-image/handler.ts`
   - `src/tools/edit-image/handler.ts`
   - `src/tools/convert-image/handler.ts`

5. **Update server imports**
   - `src/server/mcpServer.ts`
   - `src/server/errorHandler.ts`

6. **Update test imports**
   - `src/server/__tests__/mcpServer.test.ts`

### Phase 3: Delete Legacy (Final Cleanup)

7. **Delete legacy files**
   - `rm -rf src/business/`
   - `rm -rf src/api/`
   - `rm src/types/mcp.ts` (if moved to shared)

8. **Run full validation**
   ```bash
   npm run build
   npm run test
   npm run check:all
   ```

---

## Section 7: Validation Checklist

### Pre-Migration Checks

- [ ] All 730+ tests passing
- [ ] Build successful
- [ ] Biome lint clean

### Post-Migration Checks

- [ ] `src/business/` folder deleted
- [ ] `src/api/` folder deleted
- [ ] No imports from `src/business/` in codebase
- [ ] No imports from `src/api/` in codebase
- [ ] No relative imports `../business/` in codebase
- [ ] No relative imports `../api/` in codebase
- [ ] All 730+ tests still passing
- [ ] Build successful
- [ ] Biome lint clean

### CI Enforcement (AI-2 from Retrospective)

Add to CI pipeline:
```bash
# Check for legacy imports
if grep -r "from.*['\"]src/business" src/; then
  echo "ERROR: Legacy imports from src/business/ detected"
  exit 1
fi

if grep -r "from.*['\"]src/api" src/; then
  echo "ERROR: Legacy imports from src/api/ detected"
  exit 1
fi

if grep -r "from.*['\"]\.\./business" src/; then
  echo "ERROR: Relative imports from ../business/ detected"
  exit 1
fi
```

---

## Section 8: Risk Mitigation

### Rollback Strategy

1. Create git branch before migration: `git checkout -b refactor/complete-4-layer-arch`
2. Commit each phase separately
3. If issues arise, revert to previous commit

### Testing Strategy

1. Run tests after each file migration
2. Run full test suite after each phase
3. Manual smoke test of all 4 tools after completion

### Breaking Change Assessment

| Change | Risk | Mitigation |
|--------|------|------------|
| Import path changes | LOW | Internal only, no public API |
| File deletions | LOW | Covered by comprehensive tests |
| Type renames | LOW | All internal, aliases maintained |

---

## Section 9: Architecture Compliance Summary

### Target Architecture (ADR-002)

```
src/
├── shared/     # Layer 0: No internal dependencies ✅ COMPLETE
├── core/       # Layer 1: Depends on shared/ only  ⚠️ NEEDS file-manager, response-builder
├── server/     # Layer 2: Depends on core/, shared/ ⚠️ NEEDS import updates
└── tools/      # Layer 3: Depends on all layers    ⚠️ NEEDS import updates
```

### Current State vs Target

| Component | Current Location | Target Location | Status |
|-----------|------------------|-----------------|--------|
| Logger | `src/shared/logger/` | `src/shared/logger/` | ✅ |
| Config | `src/shared/config/` | `src/shared/config/` | ✅ |
| Security | `src/shared/security/` | `src/shared/security/` | ✅ |
| Result Types | `src/shared/result-types.ts` | `src/shared/result-types.ts` | ✅ |
| Image Processor | `src/core/image-processor/` | `src/core/image-processor/` | ✅ |
| Prompt Enhancer | `src/core/prompt-enhancer/` | `src/core/prompt-enhancer/` | ✅ |
| Providers | `src/core/providers/` | `src/core/providers/` | ✅ |
| Validation | `src/core/validation/` | `src/core/validation/` | ✅ |
| File Manager | `src/business/fileManager.ts` | `src/core/file-manager/` | ❌ MIGRATE |
| Response Builder | `src/business/responseBuilder.ts` | `src/core/response-builder/` | ❌ MIGRATE |
| MCP Types | `src/types/mcp.ts` | `src/shared/types/mcp.ts` | ❌ MOVE |

---

## Appendix A: Complete File Impact List

### Files to DELETE

```
src/business/imageProcessor.ts
src/business/fileManager.ts
src/business/responseBuilder.ts
src/business/__tests__/fileManager.test.ts
src/business/__tests__/responseBuilder.test.ts
src/api/geminiClient.ts
src/api/geminiTextClient.ts
src/types/mcp.ts (after move)
```

### Files to CREATE

```
src/core/file-manager/index.ts
src/core/file-manager/file-manager.ts
src/core/file-manager/types.ts
src/core/file-manager/__tests__/file-manager.test.ts
src/core/response-builder/index.ts
src/core/response-builder/response-builder.ts
src/core/response-builder/types.ts
src/core/response-builder/__tests__/response-builder.test.ts
src/shared/types/mcp.ts
src/shared/types/index.ts
```

### Files to MODIFY

```
src/tools/generate-image/handler.ts
src/tools/edit-image/handler.ts
src/tools/convert-image/handler.ts
src/server/mcpServer.ts
src/server/errorHandler.ts
src/server/__tests__/mcpServer.test.ts
src/core/index.ts (add new exports)
src/shared/index.ts (add types export)
```

---

## Appendix B: Estimated Effort

| Task | Estimated Time | Complexity |
|------|----------------|------------|
| Create file-manager module | 1-2 hours | Medium |
| Create response-builder module | 1-2 hours | Medium |
| Move MCP types | 30 mins | Low |
| Update all imports | 1 hour | Low |
| Delete legacy files | 15 mins | Low |
| Update tests | 1 hour | Medium |
| Full validation | 30 mins | Low |
| **Total** | **5-7 hours** | Medium |

---

*Generated by: Business Analyst Agent (Mary)*
*Date: 2026-01-11*
*Reference: Epic 3 Retrospective AI-1*
