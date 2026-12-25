---
name: weekly-review
description: Use when the user says "weekly review", "review the week", or "weekly wind up". Rolls the last 7 days of daily notes into one weekly note, triages the Inbox, reviews stale open items and brainstorms, collapses old days in the Index, and makes a structured git commit.
---

# Weekly review

**Find the vault first:** `<vault>` = `vault` in `~/.sbb/config.json` (Windows: `%USERPROFILE%\.sbb\config.json`). Missing -> tell the user to run `node <clone>/scripts/bootstrap.mjs`.

Keeps the journal from growing unbounded. Read `<vault>/RULES.md` first. Vault: `<vault>/Notes/Journal`.

## Steps

1. Week = ISO week of the current day (RULES section 1), e.g. `2026-W52`. Snapshot per RULES section 2 if dirty.
2. Read that week's `Daily/**/*.md`, `Inbox.md`, active `Brainstorms/*`, and every hub's `Open` section (`Projects/*/*.md`, `Libraries/*/*.md` matching the folder name).
3. Write `Weekly/<week>.md` (frontmatter `week`, `tags: [weekly]`): **Shipped** (from Done/Patched), **Progress by project** (one line each, `[[Name]]`), **Brainstorm movement** (topic: Lx -> Ly), **Carried over** (still-open items, oldest first), **Stuck > 7 days** (items with `(since ...)` older than 7 days, or blockers repeated all week), **Next week** (max 5).
4. **Inbox:** for each idea, either route it (to a hub `Open`, a brainstorm note, `Notes/Diary`) or leave it with `(keep)`. Remove routed lines from `Inbox.md`. Ask once, batched, if unsure.
5. **Index:** add the week to `Weeks`; move days older than 14 days out of `Days` (their notes stay untouched). Refresh the brainstorm table; mark brainstorms untouched for 14+ days `parked` only if the user agrees.
6. Commit per RULES: `weekly(<week>): review, collapse N days`, body one line per file touched, `Skill: weekly-review`.
7. Reply: 5-line summary and the weekly note path.