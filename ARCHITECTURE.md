# Architecture Decisions

## The skill validator runs on Node with no external dependencies

`scripts/validate-skills.mjs` is the `before` action of the `deploy` column, so it has to run on every runner, Windows and Linux. It replaced a Python version because Python is not reliably there: on Windows `python3` can be the Microsoft Store alias, and the Linux runners have no `pip`/`ensurepip`. It parses the flat `name`/`description` frontmatter with a small hand-rolled scalar parser. Keep it free of npm packages; real nested YAML would require vendoring a parser.
