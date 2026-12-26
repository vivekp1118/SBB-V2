---
type: project
repo: 
status: active
stack: next, postgres, docker
uses: 
updated: 2026-12-25
tags: [project]
---
# KACHINS

**What:** Next.js app + PostgreSQL, shipped with Dockerfile and `compose.prod.yml` / `compose.staging.yml`.
**Where:** EC2 `General-Server` (ap-south-1, 13.126.0.218), repo at `~/KECHINS/KACHINS`, compose project `kachins-prod`, port 3300.
**Repo:** (GitHub URL not recorded yet: set `repo:` above so the brain can detect this project)

- [[KACHINS Now]] - what I'm doing now
- [[KACHINS Backlog]] - ready / ideas / blocked
- [[KACHINS Roadmap]] - future plans
- `Docs/deployment/` - [[KACHINS deployment note]] (md, pdf, docx)
- `Docs/patches/kachins-fixes.patch` - AssetLibrary idempotency-key fix and related
- `Log/` - activity per machine per month

## Decisions
- Deploy on IP:3300 as an isolated compose project; no nginx/cert changes (existing sites untouched).
- Subdomain `kachins.tectonniix.in` blocked: no DNS records.

- [[KACHINS Repo]] - GitHub repo metadata (`sbb.mjs meta`)
