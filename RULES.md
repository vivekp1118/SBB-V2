# RULES - shared by every skill

Read this before acting. Skills: `/move-to-staging-bucket`, `/organize`, `/track-it`, `/wind-up-day`, `/weekly-review`.
**Locate the vault:** `<vault>` = `vault` and `<machine>` = `machine` in `~/.sbb/config.json` (Windows: `%USERPROFILE%\.sbb\config.json`), written by `node <clone>/scripts/bootstrap.mjs`. Run git as `git -C <vault> ...`. Skills may run on Windows, macOS or Linux: use only portable commands (`node`, `git`).

## 1. Day boundary
The day rolls over at **04:00**, not midnight. Get it from `node <vault>/scripts/sbb.mjs info` (`day`, `week`, `machine`). Winding up at 00:30 files under the previous date.

## 2. Sync and commit protocol (every skill run that changes files)
Remote: `origin` = `ssh://git@ssh.github.com:443/vivekp1118/SBB-V2.git` (SSH over port 443; port 22 is blocked here). **origin/main is the source of truth.**
0. **Pull first:** run `node <vault>/scripts/sbb.mjs sync`. It fetches and rebases onto origin/main (autostash), so machines that touched different files never diverge. Offline -> it says so, continue locally. Conflict -> it aborts the rebase and names the files: stop and tell the user.
1. **Snapshot first:** if `git status --porcelain` is non-empty before you start, commit it: `chore(snapshot): before <skill>` (body: `Skill: <skill>`).
2. Do the work.
3. **One structured commit** for the run, only if something changed: `git add -A`, then commit. Pass the message with several `-m` flags (one per paragraph/line), never via a file (avoids BOM and quoting bugs).
4. **Push after committing:** run `node <vault>/scripts/sbb.mjs sync` again (it pushes, retrying once after a rebase if another machine pushed first). Failed/offline -> say so; the next startup sync retries. Never amend, reset, force-push, and never push or commit when a secret was flagged (see 4).
5. Not a git repo or git missing: say so once, continue without committing.

**Format**
```
<type>(<scope>): <imperative summary, max 60 chars>

- <what changed, one line per item: "item -> destination" / "+2 actions, 1 blocker">
Skill: <skill-name>
Co-Authored-By: Claude <noreply@anthropic.com>
```

| type | skill | scope | example |
|---|---|---|---|
| `stage` | move-to-staging-bucket | `staging` | `stage(staging): park 2 items` |
| `organize` | organize | project/library name, or `multi` | `organize(KACHINS): file deployment note and patch` |
| `track` | track-it | day `YYYY-MM-DD` | `track(2026-12-24): +3 actions, 1 blocker` |
| `windup` | wind-up-day | day | `windup(2026-12-24): finalize day, 2 brainstorms` |
| `weekly` | weekly-review | ISO week `2026-W52` | `weekly(2026-W52): review, archive 6 days` |
| `chore` | any | `snapshot` / `init` | `chore(snapshot): before organize` |
| `sys` | manual edits to the system | `rules`/`skills` | `sys(rules): add day boundary` |

## 3. Open items live in ONE place
- A project/library with a hub note (`Projects/<Name>/<Name>.md`, `Libraries/<Name>/<Name>.md`): its tasks, blockers and follow-ups go **only** in the hub's `Open` section (`- [ ] item`, blockers as `- [ ] BLOCKED: item - why`, optional `(since YYYY-MM-DD)`). Never copy them into the daily note; the daily note mentions the project as `[[Name]]` in Focus/Actions/Done.
- The daily note's Tasks/Blockers sections hold only **project-less, day-scoped** items.
- Resolving an item: tick it in the hub, add one line to the daily `Patched` or `Done`, add one hub `Log` line.

## 4. Secrets
Never write passwords, tokens, API keys, private keys, connection strings with credentials into any note, hub or commit message. Write `[redacted]` and say what kind it was. Before filing staged text files (`/organize`), scan for: `AKIA[0-9A-Z]{16}`, `BEGIN .*PRIVATE KEY`, `(password|passwd|secret|token|api[_-]?key)/s*[=:]\s*\S{6,}`. On a hit: report file + line, leave it in `_Staging`, do not commit until the user decides. `.gitignore` already excludes `.env*`, `*.pem`, `*.key`.

## 5. Which note a thought belongs in
- `Notes/Journal/Brainstorms/<Topic>.md` - work or problem topics with a level (L1-L5).
- `Notes/Diary/` - personal reflections and questions not tied to work.
- `Notes/Journal/Inbox/<machine>.md` - a raw idea with no home yet: `- YYYY-MM-DD idea text`. `/weekly-review` triages it.

## 6. Quality
One line per item (~20 words), verbs first, no narration. Facts only, never invent progress. Link don't copy (`[[Name]]`, paths in backticks). No duplicates: update the existing line. One note per topic. Never rewrite past days. Never delete files.

## 7. Watermark (`~/.sbb/track-state.json`)
`{"anchors":[{"at":"2026-12-24 18:40","anchor":"first ~80 chars of last user message covered","anchor2":"same for the one before it","covered":"<=15 words on what was tracked up to there"}]}` newest last, max 5.
Find the newest anchor (or anchor2) in the conversation; only text after it is new. Not found (new/resumed/compacted session): treat the visible conversation as new and dedupe against `covered`, today's and yesterday's daily notes, and brainstorm notes. Write the new anchor only after notes (and the commit) succeeded. Matching is heuristic: when unsure, skip rather than duplicate.
