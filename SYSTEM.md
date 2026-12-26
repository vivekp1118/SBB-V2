# System - how Claude Compile works

A personal self-management system for daily software-engineering work: **dump -> organize -> track -> wind up**. Obsidian-compatible markdown throughout.

## Flow

```
anything, anywhere --/sbn-move-to-staging-bucket--> _Staging/ --/sbn-organize--> Projects | Libraries | Notes
conversation ------/sbn-track-it (anytime)-------\
                                              +--> Notes/Journal/Daily + Brainstorms
conversation ------/sbn-wind-up-day (end of day)-/
```

## Folders

| Path | Holds |
|---|---|
| `_Staging/` | The dump. Everything lands here first, unsorted. |
| `Projects/<Name>/<kind>/` | Work tied to one project: `deployment`, `patches`, `design`, `docs`... (KACHINS, Campus Poker) |
| `Libraries/<Name>/<kind>/` | Reusable utils/libs: `package`, `docs`... (API Keys) |
| `Notes/Guides/<Topic>/` | Reference material (Networking & DNS, Email, Security) |
| `Notes/Diary/` | Personal diaries and journals |
| `Notes/Journal/` | Self-management log (see below). |
| `_Duplicates-to-review/` | Identical copies set aside by `/sbn-organize`. Delete when sure. |
| `README.md` | Short index of what lives where. Kept current by `/sbn-organize`. |

## Skills

| Skill | Scope | Does |
|---|---|---|
| `/sbn-move-to-staging-bucket` | **Global** (`~/.claude/skills`) | Moves files/folders from anywhere into `_Staging/`. Never overwrites (` (2)` suffix). Doesn't sort. |
| `/sbn-organize` | **Here only** (`.claude/skills`) | Reads each staged item, files it per the folders above, sets duplicates aside, updates `README.md`. Asks once if unsure; never deletes. |
| `/sbn-track-it` | **Global** | Mid-day capture (new content only) into hubs, today's note, brainstorms, or `Inbox/<machine>.md` for raw ideas. Doesn't close the day. |
| `/sbn-wind-up-day` | **Global** | End-of-day: finalizes today's note (+ today's git commits), hubs, brainstorms. Re-runnable. |
| `/sbn-register-project` | **Global** | Registers the current repo as a project or shared library: folder, hub, backlog, now, roadmap, log; records this machine's path. |
| `/sbn-weekly-review` | **Global** | Weekly roll-up, Inbox triage, stale-item review, Index collapse. |

## Journal (`Notes/Journal/`)

```
Daily/YYYY-MM-DD/<machine>.md   one note per day per machine (no write conflicts)
Brainstorms/<Topic>.md   one note per topic, ever
Index.md                 Dataview note: active brainstorms + recent days (static, never edited)
Inbox/<machine>.md       raw ideas, one file per machine
```

**Daily note:** Focus, Tasks, Actions, Blockers, Patched (problem -> fix), Done, Brainstorms, Next. `status: open` until wound up.

**Brainstorm levels:** L1 Framing -> L2 Exploring -> L3 Narrowing -> L4 Decided -> L5 Executing/Shipped. Status: active, parked, decided, shipped. Each note has Problem, Now, Decisions, Open questions, and a dated level log.

**Watermark:** after each run an anchor (time + first ~80 chars of the last message covered) is saved. The next run reads only what follows it, so long, multi-day conversations are never re-processed. No anchor found -> dedupe against existing notes instead. New content is dated the day of the run.

## Project and library folders (the central point per project)

Every project and shared library is registered by its git `repo:` URL (so any machine recognises it) and has five parts: **Docs**, **Backlog**, **Now**, **Roadmap**, **Activity (Log)**. See RULES section 3.

```
Projects/<Name>/  (or Libraries/<Name>/)
  <Name>.md             hub: what, repo, stack, status, uses/version, decisions, links
  Docs/                 design, runbooks, learnings, artifacts
  <Name> Backlog.md     Doing / Ready / Ideas / Blocked
  <Name> Now.md         what I'm doing right now
  <Name> Roadmap.md     next milestone, later
  Log/YYYY-MM <machine>.md   append-only activity, one file per machine per month
Machines/<machine>.md   where this machine keeps each project's code
Projects/Projects.md, Libraries/Libraries.md   Dataview dashboards (status, stack, libs; used-by matrix). Static notes
```

- **Self-aware:** the startup hook runs `sbb.mjs start`: sync, then a briefing for the repo you opened Claude in (status, Now, next 3 backlog items, blockers, recent log, libs). Unregistered repos are flagged. `/sbn-register-project` adds one.
- **Shared libs:** one git repo per lib, released as semver tags and installed with `git+ssh://...#semver:^x.y.z` (see the API Keys `multi-repo-libraries.md`). The brain catalogues them: hub `version:`/`package:`, projects' `uses:`; the dashboard derives "Used by".
- **Three machines:** each writes only its own files (daily note, inbox, log, machine file); the dashboards are static Dataview notes, never regenerated. See "GitHub sync".
## Rules, commits and safety

All skills follow [[RULES]]: 04:00 day boundary, open items only in the project hub, no secrets in notes (scan before filing), and **every run ends in one structured git commit** (`<type>(<scope>): <summary>` with a body listing each change; types `stage`, `organize`, `track`, `windup`, `weekly`, `chore`, `sys`). A snapshot commit precedes any run on a dirty tree, so every skill run can be undone with `git revert`. Runs pull first and push after (plain push, never force); `origin/main` on GitHub (`vivekp1118/SBB-V2`) is the source of truth.

New files: `Journal/Inbox/<machine>.md` (raw ideas), `Journal/Weekly/` (weekly notes), `Guides/Guides.md` (what each guide answers).

## Quality rules

- One line per item, ~20 words max, verbs first, no narration.
- Facts only; never invent progress.
- Link, don't copy: `[[Project]]`, `[[Topic]]`, paths in backticks.
- No duplicates; update the existing line. One note per topic.
- Past days are never rewritten.
- Nothing is deleted automatically. Duplicates go to `_Duplicates-to-review/`.

## Daily routine

1. Park anything new: `/sbn-move-to-staging-bucket` (from any project).
2. In `<vault>`: `/sbn-organize`.
3. During the day: `/sbn-track-it` whenever something worth keeping happens.
4. End of day: `/sbn-wind-up-day`.

## Where things live

- Skill sources: `system/skills/<name>/SKILL.md` in this repo; `bootstrap` links them into `~/.claude/skills` (junction on Windows, symlink elsewhere)
- Local skill: `<vault>/.claude/skills/sbn-organize/SKILL.md`
- Skills load at session start; restart a session after editing them.
- Limit: skills only see the current conversation. Run `/sbn-track-it` in each session of a multi-session day.

## GitHub sync

- Remote `origin` = `ssh://git@ssh.github.com:443/vivekp1118/SBB-V2.git`. Uses the SSH key in `~/.ssh`; port 443 because port 22 times out on this network.
- **Startup sync:** a global `SessionStart` hook (matcher `startup`, in `~/.claude/settings.json`) runs `node scripts/sbb.mjs sync`. It fetches, then: pulls (rebase, autostash) if behind, pushes if ahead, reports if in sync, dirty, offline or diverged. It never merges, discards or force-pushes, and its one-line result is shown at session start.
- Each skill runs `node scripts/sbb.mjs sync` before and after its commit. Sync **rebases** (autostash) onto origin/main, so machines editing different files never diverge; a real same-line conflict aborts the rebase and is reported. The watermark lives in `~/.sbb/track-state.json`, per machine and never committed.
- Not covered by the hook: `resume`/`clear` sessions. Run `node scripts/sbb.mjs sync` by hand any time.

## New machine

1. Install git and Node, then add this machine's SSH key to GitHub (`ssh-keygen -t ed25519`; add the `.pub` under Settings > SSH keys).
2. Clone and set up in one line (port 443 URL works where port 22 is blocked):
   - macOS / Linux: `git clone ssh://git@ssh.github.com:443/vivekp1118/SBB-V2.git && sh SBB-V2/setup.sh`
   - Windows: `git clone ssh://git@ssh.github.com:443/vivekp1118/SBB-V2.git; .\SBB-V2\setup.cmd`
3. `setup` runs `scripts/bootstrap.mjs` (add `--dry` to preview): writes `~/.sbb/config.json`, links the skills, installs the startup hook, enables the git hooks. Idempotent.
4. Open the clone as the Obsidian vault, install the **Dataview** community plugin and enable *JavaScript queries* in its settings (dashboards render from it), then start a new Claude Code session.
