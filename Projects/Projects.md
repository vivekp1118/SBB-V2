# Projects

_Live view (Obsidian Dataview). Static note: nothing regenerates it, so machines never conflict._

```dataview
TABLE status, stack, uses AS "Libs", updated
FROM "Projects"
WHERE type = "project"
SORT file.name ASC
```
