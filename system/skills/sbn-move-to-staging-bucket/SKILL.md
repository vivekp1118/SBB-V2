---
name: sbn-move-to-staging-bucket
description: Use when the user says "move to staging", "move to staging-bucket", "dump this", or wants a file/folder/output (from any directory or project) parked in their central staging bucket for later organizing. Moves items into <vault>/_Staging without sorting them, then makes a structured git commit.
---

# Move to staging-bucket

**Find the vault first:** `<vault>` = `vault` in `~/.sbb/config.json` (Windows: `%USERPROFILE%\.sbb\config.json`). Missing -> tell the user to run `node <clone>/scripts/bootstrap.mjs`.

The staging bucket is a dump: everything lands here first, unsorted. Sorting happens later with `/sbn-organize` inside `<vault>`.

**Bucket:** `<vault>/_Staging`. Read `<vault>/RULES.md` first (commit protocol, secrets).

## Steps

1. Work out what to move: paths the user gave, else files you just created or that were named in the conversation. Still unclear -> ask once.
2. If an item sits inside another git repo and is tracked/modified there, warn once and ask before moving it (the move deletes it from that repo).
3. Snapshot per RULES section 2 step 1 if the vault is dirty.
4. **Move** (not copy) each item into the bucket root, keeping its name; folders move whole. On a name clash never overwrite: append ` (2)`, ` (3)` before the extension. Move without overwriting. Copy instead only if the user says so.
5. Do not open, edit, rename, sort or delete anything else.
6. Commit per RULES: `stage(staging): park N item(s)`, body `- <name> <- <original dir>` per item, `Skill: sbn-move-to-staging-bucket`.
7. Report `old path -> new path` per item and: "Run /sbn-organize in <vault> to sort these."