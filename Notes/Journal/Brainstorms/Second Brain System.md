---
topic: Second Brain System
level: 5
status: active
updated: 2026-12-26
tags: [brainstorm]
---
# Second Brain System
**Problem:** Keep track of daily work and organize files in one structured, self-managing place.
**Now:** Testing multi-machine sync before adding Mac projects.

## Decisions
- Dump (`_Staging`) then `/organize`; journal via `/track-it` and `/wind-up-day`
- Open items live only in project hubs; day rolls over at 04:00
- Every skill run ends in one structured git commit

## Open questions
- Session-end hook for automatic `/track-it`: safe to run headless with edit permissions?
- Watermark matching is heuristic: does it hold up across sessions?
- Shared project files conflict across machines; a failed autostash can leave markers that later get committed

## Level log
| Date | Level | Note |
|---|---|---|
| 2026-12-24 | L5 | Built; review fixes applied; dry run passed |
| 2026-12-26 | L5 | Two-clone test: separate files sync; shared-file conflicts need fixes |
