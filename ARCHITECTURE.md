# Architecture Decisions

## `scripts/validate-skills.py` has no external dependencies

The deploy-column runners for this project have no `pip`/`ensurepip` (and no path to get one), so a PyYAML requirement made the "before" action on the `deploy` column fail outright. The script now parses the flat `name`/`description` frontmatter with a small hand-rolled scalar parser instead of PyYAML. Do not reintroduce a PyYAML (or other pip-installed) dependency into this script; if SKILL.md frontmatter ever needs real nested YAML, that requires either vendoring a pure-stdlib parser or getting PyYAML onto the runner image first.
