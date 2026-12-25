---
name: sbn-wind-up-day
description: Use when the user says "wind up", "wind up the day", "wrap up the day", or "end of day". Reads what has not been tracked yet (plus today's git commits), finalizes today's concise Obsidian daily note, updates project hubs and brainstorm notes with problem and level, and makes a structured git commit. Merges anything /sbn-track-it already logged.
---

# Wind up the day

**Find the vault first:** `<vault>` = `vault` in `~/.sbb/config.json` (Windows: `%USERPROFILE%\.sbb\config.json`). Missing -> tell the user to run `node <clone>/scripts/bootstrap.mjs`.

Turns what happened into a minimal, structured journal note (Obsidian markdown). Re-runnable: running twice updates, never duplicates. Read `<vault>/RULES.md` first (day boundary 04:00, commit protocol, open-items rule, secrets, watermark).

**Vault:** `<vault>/Notes/Journal` - `Daily/<day>/<machine>.md`, `Brainstorms/<Topic>.md`, `Inbox/<machine>.md`, `Index.md` (generated), `~/.sbb/track-state.json`.

## Steps

1. Day = RULES section 1. Snapshot per RULES section 2 if dirty. Read today's note (it may hold `/sbn-track-it` entries), touched brainstorms and hubs.
2. Scan only what is **after the watermark** (RULES section 7; never re-process tracked parts): what was the user working on, the problem, what was tried, fixed, stuck, next.
3. If the current directory is a git repo, add that day's commits as Actions: `git log --since="<day> 04:00" --author=<git user.name> --oneline` (one line each, linked to the project). Skip silently otherwise.
4. Write/merge `Daily/<day>/<machine>.md` (template below). Keep tracked entries, add missing ones, merge near-duplicates, drop noise. Set `status: wound-up`. Project work follows RULES section 3: find the project with `node <vault>/scripts/sbb.mjs whoami`, update its `Now` (what is in progress/next), `Backlog` (tick done, add new), `Roadmap` if plans changed, and append `Log` lines; the daily note only mentions `[[Name]]`. Then run `node <vault>/scripts/sbb.mjs dashboard`.
5. Brainstorms: create/update `Brainstorms/<Topic>.md`; bump `level` only if it truly advanced; add a Level log row.
6. Regenerate the index: `node <vault>/scripts/sbb.mjs index` (it builds `Index.md` from the notes; never edit it by hand).
7. Update `~/.sbb/track-state.json` (RULES section 7), then commit per RULES: `windup(<day>): finalize day, N brainstorms`, body one line per file touched, `Skill: sbn-wind-up-day`.
8. Reply with a 3-5 line summary (done / blocked / next) and the daily note path.

## Daily template

```
---
date: YYYY-MM-DD
machine: <machine>
status: open | wound-up
tags: [daily]
projects: [KACHINS]
---
# YYYY-MM-DD

**Focus:** one line, the main problem/goal of the day.

## Tasks
- [ ] project-less, day-scoped tasks only
## Actions
- what was done; project work as "[[KACHINS]] - ..."
## Blockers
- project-less blockers only (why, what unblocks)
## Patched
- problem -> fix
## Done
- ...
## Brainstorms
- [[Topic]] - L3 - one-line state
## Next
- ...
```

## Brainstorm template (`Brainstorms/<Topic>.md`)

```
---
topic: Topic
level: 1-5
status: active | parked | decided | shipped
updated: YYYY-MM-DD
tags: [brainstorm]
---
# Topic
**Problem:** one or two lines.
**Now:** where we are, one line.

## Decisions
- ...
## Open questions
- ...
## Level log
| Date | Level | Note |
|---|---|---|
```
Levels: **L1 Framing** -> **L2 Exploring** -> **L3 Narrowing** -> **L4 Decided** -> **L5 Executing/Shipped**.

## Index
Generated; see step 6.
