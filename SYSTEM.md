# System - how Claude Compile works

A personal self-management system for daily software-engineering work: **dump -> organize -> track -> wind up**. Obsidian-compatible markdown throughout.

## Flow

```
anything, anywhere --/move-to-staging-bucket--> _Staging/ --/organize--> Projects | Libraries | Notes
conversation ------/track-it (anytime)-------\
                                              +--> Notes/Journal/Daily + Brainstorms
conversation ------/wind-up-day (end of day)-/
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
| `_Duplicates-to-review/` | Identical copies set aside by `/organize`. Delete when sure. |
| `README.md` | Short index of what lives where. Kept current by `/organize`. |

## Skills

| Skill | Scope | Does |
|---|---|---|
| `/move-to-staging-bucket` | **Global** (`~/.claude/skills`) | Moves files/folders from anywhere into `_Staging/`. Never overwrites (` (2)` suffix). Doesn't sort. |
| `/organize` | **Here only** (`.claude/skills`) | Reads each staged item, files it per the folders above, sets duplicates aside, updates `README.md`. Asks once if unsure; never deletes. |
| `/track-it` | **Global** | Mid-day capture (new content only) into hubs, today's note, brainstorms, or `Inbox.md` for raw ideas. Doesn't close the day. |
| `/wind-up-day` | **Global** | End-of-day: finalizes today's note (+ today's git commits), hubs, brainstorms, `Index.md`. Re-runnable. |
| `/weekly-review` | **Global** | Weekly roll-up, Inbox triage, stale-item review, Index collapse. |

## Journal (`Notes/Journal/`)

```
Daily/YYYY-MM-DD.md      one note per day
Brainstorms/<Topic>.md   one note per topic, ever
Index.md                 active brainstorms + list of days (newest first)
.track-state.json        watermark for /track-it and /wind-up-day (hidden from Obsidian)
```

**Daily note:** Focus, Tasks, Actions, Blockers, Patched (problem -> fix), Done, Brainstorms, Next. `status: open` until wound up.

**Brainstorm levels:** L1 Framing -> L2 Exploring -> L3 Narrowing -> L4 Decided -> L5 Executing/Shipped. Status: active, parked, decided, shipped. Each note has Problem, Now, Decisions, Open questions, and a dated level log.

**Watermark:** after each run an anchor (time + first ~80 chars of the last message covered) is saved. The next run reads only what follows it, so long, multi-day conversations are never re-processed. No anchor found -> dedupe against existing notes instead. New content is dated the day of the run.

## Project and library hubs

Each `Projects/<Name>/` and `Libraries/<Name>/` has a hub note `<Name>.md`: the one page to read to know the project. Daily notes link to it as `[[Name]]`.

```n---
type: project | library
status: ...
updated: date
---
# Name
What / Where, Status, Docs (links to files in the folder), Decisions, Open (checkboxes), Log (dated one-liners)
```

`/organize` creates and maintains hubs; `/track-it` and `/wind-up-day` add Log lines and sync Open items.

**Obsidian:** open `<vault>` as the vault (not just `Notes/Journal`) so `[[KACHINS]]` links from daily notes resolve to the hubs.

## Rules, commits and safety

All skills follow [[RULES]]: 04:00 day boundary, open items only in the project hub, no secrets in notes (scan before filing), and **every run ends in one structured git commit** (`<type>(<scope>): <summary>` with a body listing each change; types `stage`, `organize`, `track`, `windup`, `weekly`, `chore`, `sys`). A snapshot commit precedes any run on a dirty tree, so every skill run can be undone with `git revert`. Runs pull first and push after (plain push, never force); `origin/main` on GitHub (`vivekp1118/SBB-V2`) is the source of truth.

New files: `Journal/Inbox.md` (raw ideas), `Journal/Weekly/` (weekly notes), `Guides/Guides.md` (what each guide answers).

## Quality rules

- One line per item, ~20 words max, verbs first, no narration.
- Facts only; never invent progress.
- Link, don't copy: `[[Project]]`, `[[Topic]]`, paths in backticks.
- No duplicates; update the existing line. One note per topic.
- Past days are never rewritten.
- Nothing is deleted automatically. Duplicates go to `_Duplicates-to-review/`.

## Daily routine

1. Park anything new: `/move-to-staging-bucket` (from any project).
2. In `<vault>`: `/organize`.
3. During the day: `/track-it` whenever something worth keeping happens.
4. End of day: `/wind-up-day`.

## Where things live

- Skill sources: `system/skills/<name>/SKILL.md` in this repo; `bootstrap` links them into `~/.claude/skills` (junction on Windows, symlink elsewhere)
- Local skill: `<vault>/.claude/skills/organize/SKILL.md`
- Skills load at session start; restart a session after editing them.
- Limit: skills only see the current conversation. Run `/track-it` in each session of a multi-session day.

## GitHub sync

- Remote `origin` = `ssh://git@ssh.github.com:443/vivekp1118/SBB-V2.git`. Uses the SSH key in `~/.ssh`; port 443 because port 22 times out on this network.
- **Startup sync:** a global `SessionStart` hook (matcher `startup`, in `~/.claude/settings.json`) runs `node scripts/sbb.mjs sync`. It fetches, then: pulls if behind (clean tree, fast-forward only), pushes if ahead, reports if in sync, dirty, offline or diverged. It never merges, discards or force-pushes, and its one-line result is shown at session start.
- Each skill also pulls before and pushes after its own commit (see RULES).
- Not covered by the hook: `resume`/`clear` sessions. Run `node scripts/sbb.mjs sync` by hand any time.

## New machine

1. Add this machine's SSH key to GitHub (`ssh-keygen -t ed25519`; add the `.pub` under Settings > SSH keys).
2. Clone: `git clone git@github.com:vivekp1118/SBB-V2.git` (if port 22 is blocked: `git clone ssh://git@ssh.github.com:443/vivekp1118/SBB-V2.git`).
3. `node <clone>/scripts/bootstrap.mjs` (add `--dry` to preview). It writes `~/.sbb/config.json`, links the skills, installs the startup hook. Idempotent.
4. Open the clone as the Obsidian vault and start a new Claude Code session.
