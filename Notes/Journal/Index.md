# Journal index

_Live view (Obsidian Dataview). Static note: nothing regenerates it, so machines never conflict._

## Active brainstorms
```dataview
TABLE level, status, updated
FROM "Notes/Journal/Brainstorms"
WHERE status != "shipped" AND status != "parked"
SORT updated DESC
```

## Weeks
```dataview
LIST FROM "Notes/Journal/Weekly" SORT file.name DESC
```

## Recent days (per machine)
```dataview
TABLE focus AS "Focus", status
FROM "Notes/Journal/Daily"
SORT file.name DESC
LIMIT 20
```
