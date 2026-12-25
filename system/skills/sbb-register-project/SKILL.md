---
name: sbb-register-project
description: Use when the user says "register this project", "add this repo to the brain", "register library", or when the session briefing says the current repo is not registered. Creates the project's (or shared library's) folder in the second-brain vault (hub, Docs, Backlog, Now, Roadmap, Log) from the current git repo and records where this machine keeps the code.
---

# Register project

**Find the vault first:** `<vault>` = `vault` in `~/.sbb/config.json` (Windows: `%USERPROFILE%\.sbb\config.json`). Missing -> tell the user to run `node <clone>/scripts/bootstrap.mjs`. Read `<vault>/RULES.md` (sections 2 and 3) first.

Makes the brain aware of a repo. Run it from inside the repo. Re-running on another machine only links that machine's path.

## Steps

1. Confirm kind: a normal **project**, or a shared **library** (reused across projects; `--type library`). Infer from `package.json` (published/consumed package, no app) and ask only if unclear. Name = user's choice, else the repo folder name.
2. Sync and snapshot per RULES section 2.
3. Run `node <vault>/scripts/sbb.mjs register --name "<Name>" [--type library]`. It creates `Projects|Libraries/<Name>/` with hub (frontmatter `repo:` from `git remote get-url origin`), `Docs/`, `<Name> Now/Backlog/Roadmap.md`, `Log/`, and adds this machine's path to `Machines/<machine>.md`.
4. Fill the hub from facts only (README, package.json, repo): `**What:**` one line, `stack:`, and for a project `uses:` (libs it depends on, `name@range`, from package.json git/semver deps matching a registered library); for a library `version:` and `package:` (npm name). Seed `Backlog`/`Roadmap` from the README's TODOs if present; never invent.
5. No `origin` remote: tell the user, and offer to add a `.sbb` file at the repo root (`project: <Name>`) so the project is still detected.
6. Run `node <vault>/scripts/sbb.mjs dashboard`, then commit per RULES: `organize(<Name>): register <project|library>`, body one line per file created, `Skill: sbb-register-project`; sync (push).
7. Reply in 2 lines: what was created and the hub path.