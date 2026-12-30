# Architecture Decisions

## The skill validator runs on Node with no external dependencies

`scripts/validate-skills.mjs` is the `before` action of the `deploy` column, so it has to run on every runner, Windows and Linux. It replaced a Python version because Python is not reliably there: on Windows `python3` can be the Microsoft Store alias, and the Linux runners have no `pip`/`ensurepip`. It parses the flat `name`/`description` frontmatter with a small hand-rolled scalar parser. Keep it free of npm packages; real nested YAML would require vendoring a parser.

## The changelog is built from one fragment per change

`changelog-keeper` writes each change to `.changelog.d/<id>-<slug>.<category>.md` because every branch editing `[Unreleased]` conflicted on merge. Its script compiles the fragments found on `origin/main` into `CHANGELOG.md`, so no deploy step or extra commit is needed, and dates them by their commit so parallel branches write the same lines. `changie`, `towncrier`, `changesets` and `git-cliff` were evaluated and rejected in favour of a dependency-free Node script.

`CHANGELOG.md` uses `merge=union`, which never conflicts but is not exact: when two branches compile different sets of fragments, git joins conflicting hunks up to three lines apart and repeats lines, sometimes under the wrong category. None of the layouts or orderings tried avoids it, so the script repairs duplicated headings and entries on its next run, taking date and category from the fragment history. A custom merge driver would be exact but needs per-clone git config pointing at a local script path, and was not adopted.
