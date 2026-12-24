---
type: library
status: v1.0.0, partly tested
updated: 2026-12-24
tags: [library]
---
# API Keys

**What:** `apikeys` library: core, PostgreSQL + MongoDB adapters, extension points, contract test suite, docs.
**Package:** `package/apikeys-complete.zip` (library, docs walkthrough, notes, prototype v0 history). Needs Node 22.6+, ESM only.

## Status
- PostgreSQL: 13 contract tests pass on PGlite; example ran end to end.
- **Untested:** MongoDB on a real replica set; PostgreSQL under concurrent load on a real server.

## Open
- [ ] Run tests on Mongo replica set (`MONGO_URL=... npm test`)
- [ ] Run tests on real Postgres (`PG_URL=... npm test`)
- [ ] Set licence (`package.json` says `UNLICENSED`)

## Docs (inside the zip)
`notes/status-and-next-steps.md`, `notes/multi-repo-libraries.md`, `apikeys/docs/` site, `START-HERE.html`

## Log
- 2026-12-24 - filed into Libraries
