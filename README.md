# ai-skills

Personal [Claude Code](https://claude.com/claude-code) skills, distributable via [skills.sh](https://skills.sh).

## Why

These skills started as always-on rules in a personal global `CLAUDE.md`. Rules that only make sense as a reaction to something (planning a task, writing a one-off script, committing code) don't need to be loaded into every single session — they work better as skills Claude Code triggers on demand, and as a side benefit they become reusable across machines, projects, and teams instead of living in one person's dotfiles.

## Skills

| Skill | What it does |
| --- | --- |
| [`design-architecture-docs`](design-architecture-docs/SKILL.md) | Keeps `DESIGN.md`/`ARCHITECTURE.md` as consolidated decision indexes, read before planning and updated as decisions are made. |
| [`ai-knowledge-docs`](ai-knowledge-docs/SKILL.md) | Maintains the `docs/ai-knowledges/` knowledge base: one short, focused doc per subtopic. |
| [`reusable-scripts`](reusable-scripts/SKILL.md) | Decides whether a one-off utility script should be kept in `scripts/` and registered, instead of discarded. |
| [`changelog-keeper`](changelog-keeper/SKILL.md) | Maintains `CHANGELOG.md` in Keep a Changelog format through one fragment file per change in `.changelog.d/`, compiled by a deterministic script once published, so parallel branches don't conflict. |
| [`agent-board-using-card`](agent-board-using-card/SKILL.md) | Uses Agent Board's structured card fields (`prerequisiteCardId`, `prototypeFirst`, `priority`, `labels`, `packageName`, `executionPermissions`, etc.), including prerequisites across projects, instead of writing that information as free text in `title`/`instructions`, and orders backlog queues with `reorder_backlog_cards`. |
| [`agent-board-mcp-essentials`](agent-board-mcp-essentials/SKILL.md) | Baseline habits for a card session with Agent Board MCP tools: use the known `cardId`/`projectId` directly, split oversized tasks into subcards, register post-development human steps via `add_manual_actions` (prerequisites become a second card), keep `mise.toml` up to date with new tooling, leave `git status` clean before ending, declare completion (`request_card_completion`) or ask for help (`request_user_help`, never on a card with `decide_without_asking`), comment via `add_card_comment` only what the completion report doesn't hold, follow the card's execution permissions, complete only work that is safe to publish (a scheduled deploy can publish a card with no click), and check for an approved command template before running a repeated shell command. |
| [`agent-board-custom-commands`](agent-board-custom-commands/SKILL.md) | Checks for an existing approved Agent Board command template before running a recurring shell command or proposing a new one; invokes approved templates via `run_project_command`; covers the `{{arg:NAME}}`/`{{secret_env:NAME}}`/`{{secret:NAME}}` placeholder syntax and the project-command vs. user-command distinction. |
| [`agent-board-prototype-flow`](agent-board-prototype-flow/SKILL.md) | Runs the `prototypeFirst` visual-prototype gate end to end: static mockup vs. interactive screenshot-pin annotation, publishing via `publish_prototype` without duplicating the link, stopping the turn after publishing, and acting on the approval or change request the user gives in the session. |
| [`agent-board-secrets`](agent-board-secrets/SKILL.md) | Never asks for a secret's value in chat or hardcodes it into code; always stores it via `set_project_secret` or `set_shared_secret` + `link_shared_secret_to_project`; checks `list_project_secrets`/`list_shared_secrets` before creating a duplicate; references secrets inside custom commands only via `{{secret_env:NAME}}`; revokes/unlinks with `revoke_project_secret`/`revoke_shared_secret`/`unlink_shared_secret_from_project`. |
| [`agent-board-automation-rules`](agent-board-automation-rules/SKILL.md) | Proposes, tests and debugs Agent Board automation rules: `triggerType: "event"` vs `"schedule"` (`scheduleCron`/`scheduleTimezone`), the `create_card` action for rules with no fixed target card, every rule being born `enabled: false`, `run_automation_rule` vs `trigger_event` for testing, and `list_automation_runs` for debugging. |
| [`agent-board-project-onboarding`](agent-board-project-onboarding/SKILL.md) | Sets up a project on Agent Board from what its repository actually has: completes `mise.toml`, adds the `## AgentBoard` section to `CLAUDE.md`, merges column actions, proposes recurring command templates and missing secret names (never values), and posts a summary. Safe to run on a project a human already configured in part. |
| [`skill-proposals`](skill-proposals/SKILL.md) | Captures a recurring pattern or skill-coverage gap noticed mid-task as a proposal card on the Agent Board "AI Skills" project, instead of stopping to design/implement it right away; checks `list_cards` for a similar proposal first and adds a comment to it instead of duplicating. |

Each skill is self-contained: a `SKILL.md` with its trigger description and instructions, plus any bundled `scripts/` it needs.

## Installing a skill

### On Agent Board (automatic)

Every Agent Board runner reconciles `agent-board-automation-rules`, `agent-board-custom-commands`, `agent-board-mcp-essentials`, `agent-board-prototype-flow`, `agent-board-secrets`, `agent-board-using-card` and `changelog-keeper` onto each user's global `~/.claude/skills`, by default — regardless of what that user's own skills manifest says (see the agent-board repo's `apps/runner/src/globalSkillsSync.ts`, `mergeDefaultGlobalSkills`). No manual install step is needed for these seven on Agent Board; a user can still override one by adding their own manifest entry under the same skill name (e.g. pointing at a fork). The steps below apply to every other skill in this repo, and to installing any of these seven outside Agent Board.

### Via skills.sh

Once published, install any of these skills the same way as any other skills.sh package — see [skills.sh](https://skills.sh) for the install command for your setup (e.g. the Agent Board skills.sh integration).

### Manually, from this repo

Claude Code discovers skills placed under `~/.claude/skills/<skill-name>/`. Link (don't copy) a skill folder from this repo so it stays in sync with future edits here:

**Windows** (junction, no admin required):
```powershell
mklink /J "%USERPROFILE%\.claude\skills\<skill-name>" "<path-to-this-repo>\<skill-name>"
```

**macOS/Linux** (symlink):
```bash
ln -s "<path-to-this-repo>/<skill-name>" "$HOME/.claude/skills/<skill-name>"
```

The same works for a project-local `.claude/skills/` folder instead of the global one, if a skill should only apply to one repo.

## Repository layout

```
ai-skills/
├── <skill-name>/
│   ├── SKILL.md       # frontmatter (name, description/triggers) + instructions
│   └── scripts/        # optional bundled scripts
├── scripts/
│   ├── validate-skills.mjs  # validates every SKILL.md frontmatter
│   └── test-changelog-rollover.mjs  # tests changelog-keeper's script on temporary git repos
├── .changelog.d/       # pending changelog entries, one file per change
├── CLAUDE.md          # agent-facing rules for working in this repo (e.g. use `skill-creator` for a new skill or behavior change, prompt-audit a skill before committing it)
├── mise.toml           # development environment (tools and bootstrap check)
├── CHANGELOG.md
└── README.md
```

## Development environment

[`mise.toml`](mise.toml) declares the only tool needed (Node). `mise bootstrap` installs it and runs the `bootstrap` task, which checks the repository's scripts and skills.

## Validating skills

`scripts/validate-skills.mjs` checks that every `<skill>/SKILL.md` has a valid frontmatter block (for example, an unquoted `: ` inside `description` breaks parsing), non-empty `name`/`description`, a `name` matching the folder, and a `description` of at most 1,024 characters (the [Agent Skills spec's limit](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview); Claude Code also truncates a longer description in the skill listing, dropping any trigger text near the end). It has no external dependencies (it only needs Node, on Windows or Linux), so it only supports the flat two-field `name`/`description` frontmatter actually used in this repo, not arbitrary YAML:

```bash
node scripts/validate-skills.mjs
```

On the Agent Board "AI Skills" project it runs as a `before` action on the `deploy` column, so "Publicar" stays disabled while any skill is invalid.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for what changed in each skill. Entries are not written there directly: each change adds a file to `.changelog.d/`, following the [`changelog-keeper`](changelog-keeper/SKILL.md) skill. Its script has its own tests:

```bash
node --test scripts/test-changelog-rollover.mjs
```
