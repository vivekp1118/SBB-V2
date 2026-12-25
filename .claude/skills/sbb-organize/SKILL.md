---
name: sbb-organize
description: Use when the user runs /sbb-organize or asks to sort the staging bucket. Sorts everything in _Staging into Projects/, Libraries/, Notes/ following the folder convention, scans for secrets, keeps project hubs, area indexes and README current, and makes structured git commits.
---

# Organize (Claude Compile only)

**Find the vault first:** `<vault>` = `vault` in `~/.sbb/config.json` (Windows: `%USERPROFILE%\.sbb\config.json`). Missing -> tell the user to run `node <clone>/scripts/bootstrap.mjs`.

Sorts `_Staging/` into the structure in `README.md` / `SYSTEM.md`. Read `RULES.md` first.

## Steps

1. Snapshot per RULES section 2 if the vault is dirty. List everything in `_Staging/` (recursively, with MD5 hashes; ignore `.gitkeep`).
2. **Secret scan** (RULES section 4) on text files and zip entry names. Hits stay in staging and are reported; everything else proceeds.
3. Classify each item by reading it (file head, zip listing), not just the name:
   - `Projects/<Name>/<kind>/` - work tied to one project (`deployment`, `patches`, `design`, `docs`...). Join an existing project when it matches.
   - `Libraries/<Name>/<kind>/` - reusable utils/libs (`package`, `docs`...).
   - `Notes/Guides/<Topic>/` - reference material. `Notes/Diary/` - personal reflections (RULES section 5).
   - Same document in several formats goes in the same folder.
4. Identical hash to an existing file or another staged item -> `_Duplicates-to-review/`. Never delete.
5. Genuinely ambiguous (new vs existing project, unclear purpose) -> ask once, batching all questions; leave those in `_Staging/`.
6. Move, never overwrite (` (2)` suffix), no content edits, don't unpack archives.
7. **Hubs:** every `Projects/<Name>/` and `Libraries/<Name>/` has `<Name>.md` (template in `SYSTEM.md`). Create it for new ones (facts from the files only; unknown -> "(none recorded yet)"); for existing ones add the new docs to `Docs` and one `Log` line. Open items follow RULES section 3.
8. **Area index:** for each `Notes/Guides/<Topic>/` area keep `Notes/Guides/Guides.md` current: one line per guide, `- [[title]] / path - what it answers (<=15 words)`, grouped by topic. This is what makes html/pdf guides findable.
9. Update `README.md` index.
10. Commit per RULES. One commit per run: `organize(<project|library|multi>): <summary>`, body = `- item -> destination` per item, plus `- left in staging: ... (reason)` if any, `Skill: sbb-organize`.
11. Report a table `item -> destination`, what stayed in staging and why. `_Staging/` ends empty except unresolved items.