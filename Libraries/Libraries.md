# Libraries

_Live view (Obsidian Dataview, JS queries enabled). Static note: nothing regenerates it._

```dataviewjs
const projects = dv.pages('"Projects"').where(p => p.type == "project");
dv.table(["Library", "Version", "Status", "Used by"],
  dv.pages('"Libraries"').where(l => l.type == "library").sort(l => l.file.name).map(l => [
    l.file.link, l.version, l.status,
    projects.where(p => p.uses && String(p.uses).toLowerCase().includes(String(l.package ?? l.file.name).toLowerCase())).map(p => p.file.link),
  ]));
```
