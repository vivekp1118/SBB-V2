---
type: project
status: deploying
updated: 2026-12-24
tags: [project]
---
# KACHINS

**What:** Next.js app + PostgreSQL, shipped with Dockerfile and `compose.prod.yml` / `compose.staging.yml`.
**Where:** EC2 `General-Server` (ap-south-1, 13.126.0.218), repo at `~/KECHINS/KACHINS`, compose project `kachins-prod`, port 3300.

## Status
Stack runs (`app`, `db`, `migrate` up; `/studio` answered 200 on loopback). Public IP access unverified.

## Docs
- [[KACHINS deployment note]] (also `.pdf`, `.docx` in `deployment/`)
- [[DRYRUN kachins seed notes]] - seed finished, port 3300 bound to 0.0.0.0
- `patches/kachins-fixes.patch` - AssetLibrary idempotency-key fix and related

## Decisions
- Deploy on IP:3300, isolated compose project; no nginx/cert changes (existing sites untouched).
- Subdomain `kachins.tectonniix.in` blocked: no DNS records.

## Open
- [x] Confirm seed finished and `0.0.0.0:3300` is bound (per seed notes)
- [ ] Open port 3300 in the security group (restrict to own IP)
- [ ] Plain HTTP breaks admin login and quote form: use SSH tunnel, or get a domain + HTTPS
- [ ] Rotate Postgres password (shown on screen)

## Log
- 2026-12-24 - first deployment attempt, docs written
- 2026-12-24 - filed seed notes (seed done, 3300 bound)
