---
name: organize
description: Use when the user runs /organize or asks to sort the staging bucket. Sorts everything in _Staging into Projects/, Libraries/, Notes/ following the README convention, and keeps README.md current.
---

# Organize (Claude Compile only)

Sorts `_Staging/` into the structure documented in `README.md`. Only for this folder.

## Steps

1. Read `README.md` for the current structure and convention. List everything in `_Staging/` (recursively, with hashes).
2. Classify each item by reading it (head of the file, zip listing), not just by name:
   - **Projects/<Name>/<kind>/**: work tied to one project (deployment, patches, design, docs, ...). Add to an existing project when it matches.
   - **Libraries/<Name>/<kind>/**: reusable utils/libs (package, docs, ...).
   - **Notes/Guides/<Topic>/**: reference material; **Notes/Diary/**: personal diaries/journals.
   - Same document in several formats goes in the same folder.
3. Duplicates (identical hash to an existing file or another staged item): move the copy to `_Duplicates-to-review/`. Never delete.
4. If an item's home is genuinely ambiguous (new project vs. existing, unclear purpose), ask the user once, batching all questions. Leave unresolved items in `_Staging/`.
5. Create folders as needed, move with `Move-Item -LiteralPath`, never overwrite (suffix ` (2)`), don't edit file contents, don't unpack archives.
6. **Project/library hub:** every Projects/<Name>/ and Libraries/<Name>/ has a hub note <Name>.md (template: see SYSTEM.md). Create it for any new project/lib; for existing ones add new docs to its Docs list and a Log line. Facts from the files only.
7. Update `README.md` index to reflect new folders/files.
8. Report a table of `item -> destination`, plus anything left in staging and why. `_Staging/` should end empty except unresolved items.

