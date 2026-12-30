---
name: changelog-keeper
description: This skill should be used before every commit that changes code, to record the change as a changelog fragment in .changelog.d/ and compile the already published fragments into CHANGELOG.md; also when a project has no CHANGELOG.md yet, or still collects entries under [Unreleased]. Triggers include "commit this", "update the changelog", "add a changelog entry", or any commit workflow in a git repository.
---

# Changelog Keeper

Keep the project's root `CHANGELOG.md` in [Keep a Changelog](https://keepachangelog.com/) format without parallel branches fighting over it: each change is written to its own file in `.changelog.d/`, and a script moves it into `CHANGELOG.md` once it has been pushed. `[Unreleased]` stays empty; what is pending is the content of the folder.

## Before every commit

**1. Run the script** from the repository root, before touching any fragment:

```
node "<path-to-this-skill>/scripts/changelog-rollover.mjs"
```

It compiles every fragment already present on `origin/main` (or `origin/master`) into a `## [YYYY-MM-DD]` section, dated by the commit that last changed the fragment, and deletes the file. It does not fetch, and compiles nothing without a remote branch. It also creates `.changelog.d/.gitkeep`, adds `CHANGELOG.md merge=union` to `.gitattributes`, and repairs headings or entries that a `union` merge repeated. A path argument selects another changelog; its fragment folder sits beside it.

Read the output and act on any `WARNING` or error line. Leave published versus unpublished to the script rather than judging it from the files.

**2. Write the fragment** for the current change: `.changelog.d/<id>-<slug>.<category>.md`

- `<id>`: the card or issue id (short form), or the branch name with `/` replaced by `-`.
- `<slug>`: a few words naming this change. Never reuse the name of a fragment that was already published, or parallel branches will conflict on it.
- `<category>`: `added`, `changed`, `deprecated`, `removed`, `fixed` or `security`.

The content is the entry itself, in English, with no heading — one `- ` bullet per entry:

```markdown
- Export reports as CSV from the dashboard.
```

If the same change already has a fragment still in the folder after step 1, edit that file instead of adding another: one entry per change, not per commit. A complement to something already compiled gets a new fragment.

**3. Commit** the fragment, `CHANGELOG.md`, the deleted fragments and any setup file in the same commit as the code change. The compilation needs no commit of its own and no deploy step.

The script owns the entries in `CHANGELOG.md`: write or edit them there only when one of its warnings asks you to.

## If the project has no CHANGELOG.md

Create it at the root in Keep a Changelog format with an empty `## [Unreleased]` section, then follow the steps above.

## If `[Unreleased]` has entries

This happens in a project adopting the fragment flow, or after merging a branch that predates it; the script warns about it. Run once:

```
node "<path-to-this-skill>/scripts/changelog-rollover.mjs" --migrate
```

Entries already published move to dated sections; the others become `.changelog.d/migrated-<hash>.<category>.md` fragments. If it stops on free text or an unknown category, fix that part of `[Unreleased]` and run it again. Commit the result with the current change.
