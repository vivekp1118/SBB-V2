---
type: library
repo: 
status: active
version: 1.0.0
package: apikeys
stack: typescript, postgres, mongodb
updated: 2026-12-25
tags: [library]
---
# API Keys

**What:** `apikeys` library: core, PostgreSQL + MongoDB adapters, extension points, contract test suite, docs.
**Used by:** see [[Libraries]]
**Repo:** (not recorded yet; the zip bundles library, docs walkthrough, notes and prototype history)

- [[API Keys Now]]
- [[API Keys Backlog]]
- [[API Keys Roadmap]]
- `Docs/package/apikeys-complete.zip` - Node 22.6+, ESM only. Inside: `notes/status-and-next-steps.md`, `notes/multi-repo-libraries.md`, docs site, `START-HERE.html`

## Status
PostgreSQL: 13 contract tests pass on PGlite; example ran end to end. **Untested:** MongoDB on a real replica set; PostgreSQL under concurrent load.

- [[API Keys Repo]] - GitHub repo metadata (`sbb.mjs meta`)
