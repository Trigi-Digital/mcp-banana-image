# ADR-008: Semantic Release Strategy

## Status

Accepted

## Date

2026-01-09

## Context

The project needs automated versioning and release management. We considered:

1. **Manual versioning** - Developer updates version in package.json
2. **Date-based versioning** - Version based on release date
3. **Semantic versioning** - Version based on change type

### Requirements

- Automatic version bumps based on commit types
- Changelog generation
- npm publishing
- Git tagging
- Minimal manual intervention

## Decision

We will use **semantic-release** with conventional commits for automated
versioning and releases.

### Commit Format

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

### Version Bump Rules

| Commit Type | Version Bump | Example |
|-------------|--------------|---------|
| `feat:` | Minor (1.x.0) | feat(convert): add AVIF support |
| `fix:` | Patch (1.0.x) | fix(generate): handle timeout |
| `BREAKING CHANGE:` | Major (x.0.0) | feat!: change response format |
| `docs:`, `chore:`, etc. | No bump | docs: update README |

### Commit Types

| Type | Description | Triggers Release? |
|------|-------------|-------------------|
| `feat` | New feature | Yes (minor) |
| `fix` | Bug fix | Yes (patch) |
| `docs` | Documentation | No |
| `chore` | Maintenance | No |
| `ci` | CI/CD changes | No |
| `refactor` | Code refactoring | No |
| `test` | Test changes | No |
| `style` | Code style | No |
| `perf` | Performance | Yes (patch) |

### Release Flow

```
1. Developer commits with conventional format
2. CI/CD runs on main branch push
3. semantic-release analyzes commits since last release
4. Version bump determined from commit types
5. CHANGELOG.md updated automatically
6. Git tag created (e.g., v2.1.0)
7. npm package published
8. GitHub release created
```

### Configuration

```json
// package.json
{
  "release": {
    "branches": ["main"],
    "plugins": [
      "@semantic-release/commit-analyzer",
      "@semantic-release/release-notes-generator",
      "@semantic-release/changelog",
      "@semantic-release/npm",
      "@semantic-release/git",
      "@semantic-release/github"
    ]
  }
}
```

## Consequences

### Positive

- **Automatic versions** - No manual version management
- **Consistent changelog** - Generated from commits
- **Clear history** - Commit types indicate change nature
- **CI/CD integration** - Fully automated releases

### Negative

- **Commit discipline** - Requires conventional commit format
- **Learning curve** - Team must learn commit conventions
- **CI dependency** - Releases only happen through CI

### Neutral

- Pre-commit hooks can enforce commit format
- Breaking changes require explicit marker
- Patch releases happen automatically for fixes
