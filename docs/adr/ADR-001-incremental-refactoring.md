# ADR-001: Incremental Refactoring Strategy

## Status

Accepted

## Date

2026-01-09

## Context

The MCP Image project started as a monolithic codebase with all functionality
in a single file structure. As the project grew with multiple tools and features,
we needed to decide how to improve the architecture:

1. **Option A: Complete Rewrite** - Start fresh with a new architecture
2. **Option B: Incremental Refactoring** - Refactor in-place while maintaining functionality

### Considerations

- Working codebase already exists with 730+ tests passing
- CI/CD pipeline is functional
- Users depend on current functionality
- Risk of regression during rewrite is high
- Team is familiar with existing codebase

## Decision

We will **refactor in-place** rather than rewrite from scratch.

### Key Principles

1. **Every PR must pass Biome + tests** (zero tolerance for regressions)
2. **Track refactoring progress via compliance metrics**
3. **Rollback strategy required for major changes**
4. **Refactor one layer at a time** (shared → core → server → tools)

## Consequences

### Positive

- **Zero migration risk** - Users experience no disruption
- **Preserves working functionality** - Tests continue to pass
- **Incremental validation** - Each change can be verified
- **Lower risk** - Can stop at any point with working code
- **Team continuity** - No need to relearn entire codebase

### Negative

- **Slower transformation** - Takes longer than a rewrite might
- **Legacy code coexistence** - Old and new patterns may coexist temporarily
- **Discipline required** - Must maintain strict quality gates

### Neutral

- CI/CD pipeline remains unchanged
- Documentation updates can happen incrementally
