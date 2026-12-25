---
name: sbb-track-it
description: Use when the user says "track it", "track this", "log this", "idea:" or wants to record progress, a blocker, a fix, or a brainstorm point mid-day without ending the day. Appends concise entries to today's Obsidian daily note, project hubs and brainstorm notes, tracks only what is new since the last run, and makes a structured git commit. Does not close the day.
---

# Track it

**Find the vault first:** `<vault>` = `vault` in `~/.sbb/config.json` (Windows: `%USERPROFILE%\.sbb\config.json`). Missing -> tell the user to run `node <clone>/scripts/bootstrap.mjs`.

Quick, append-only capture into the self-management journal. Never closes the day (that is `/sbb-wind-up-day`). Read `<vault>/RULES.md` first; it defines the day boundary, commit protocol, open-items rule, secrets rule and watermark.

**Vault:** `<vault>/Notes/Journal` - `Daily/<day>/<machine>.md`, `Brainstorms/<Topic>.md`, `Inbox/<machine>.md`, `~/.sbb/track-state.json`. Templates are in `../sbb-wind-up-day/SKILL.md`.

## Steps

1. **Quick idea?** If the user just gives a raw thought ("idea: ...") with no work context, append `- <day> <idea>` to `Inbox/<machine>.md`, commit (`track(<day>): +1 inbox idea`), reply in one line, stop.
2. **Watermark** (RULES section 7): find where the last run stopped; only what follows is new. Nothing new -> reply "Nothing new since last track." and stop, touching no files.
3. Decide what to track from the new part only (or what the user pointed at). Ask only if truly unclear. Content is dated by today's day boundary, never back-filled onto older days.
4. Snapshot per RULES section 2 if dirty. Create today's daily note from the template if missing (`status: open`).
5. **Find the project:** run `node <vault>/scripts/sbb.mjs whoami` (current directory). Route each item (dedupe by meaning against existing lines), per RULES section 3:
   - project work (matched project, or one named by the user) -> its files: new/changed work items to `<Name> Backlog.md`, current focus to `<Name> Now.md` (overwrite), what happened to `Log/YYYY-MM <machine>.md` (`- YYYY-MM-DD HH:MM text`), plans to `<Name> Roadmap.md`. The daily note gets only a `[[Name]]` mention under Actions/Done. Then run `node <vault>/scripts/sbb.mjs dashboard`.
   - project-less -> daily `Tasks` (`- [ ]`), `Actions`, `Blockers`, `Patched` (problem -> fix), `Done`.
   - a topic being explored -> create/update `Brainstorms/<Topic>.md`: set `level`, add a Level log row, link from daily `Brainstorms` as `[[Topic]] - L<n>`.
   - Redact secrets (RULES section 4).
6. Update `~/.sbb/track-state.json` (new anchor with `anchor`, `anchor2`, `covered`) once the notes are written, then commit per RULES: `track(<day>): <+N actions, N blockers, ...>`, body one line per file touched with what was added, `Skill: sbb-track-it`.
7. Reply with 1-3 lines: what was added and where.
