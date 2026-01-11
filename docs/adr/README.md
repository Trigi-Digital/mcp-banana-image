# Architecture Decision Records (ADRs)

This directory contains Architecture Decision Records (ADRs) for the MCP Image
project. ADRs document significant architectural decisions made during development.

## What is an ADR?

An Architecture Decision Record (ADR) is a document that captures an important
architectural decision made along with its context and consequences.

## ADR Index

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| [ADR-001](./ADR-001-incremental-refactoring.md) | Incremental Refactoring Strategy | Accepted | 2026-01-09 |
| [ADR-002](./ADR-002-four-layer-architecture.md) | Four-Layer Architecture | Accepted | 2026-01-09 |
| [ADR-003](./ADR-003-tool-description-standard.md) | Tool Description Standard | Accepted | 2026-01-09 |
| [ADR-004](./ADR-004-hybrid-tool-registration.md) | Hybrid Tool Registration Pattern | Accepted | 2026-01-09 |
| [ADR-005](./ADR-005-enhanced-response-format.md) | Enhanced Response Format Standard | Accepted | 2026-01-09 |
| [ADR-006](./ADR-006-extended-error-response.md) | Extended Error Response Standard | Accepted | 2026-01-09 |
| [ADR-007](./ADR-007-multi-stage-docker.md) | Multi-Stage Docker Strategy | Accepted | 2026-01-09 |
| [ADR-008](./ADR-008-semantic-release.md) | Semantic Release Strategy | Accepted | 2026-01-09 |

## ADR Categories

### Architecture & Structure
- ADR-001: Incremental Refactoring Strategy
- ADR-002: Four-Layer Architecture

### Developer Experience
- ADR-003: Tool Description Standard
- ADR-004: Hybrid Tool Registration Pattern

### API & Response Format
- ADR-005: Enhanced Response Format Standard
- ADR-006: Extended Error Response Standard

### Infrastructure
- ADR-007: Multi-Stage Docker Strategy
- ADR-008: Semantic Release Strategy

## Creating a New ADR

When creating a new ADR, use this template:

```markdown
# ADR-XXX: Title

## Status

Proposed | Accepted | Deprecated | Superseded by [ADR-XXX]

## Context

What is the issue that we're seeing that is motivating this decision?

## Decision

What is the change that we're proposing and/or doing?

## Consequences

### Positive
- What becomes easier?

### Negative
- What becomes harder?

### Neutral
- What other effects does this have?
```

## References

- [Michael Nygard's ADR Article](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- [ADR GitHub Organization](https://adr.github.io/)
