# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- `README.md`: documented that the Agent Board runner now reconciles `agent-board-automation-rules`, `agent-board-custom-commands`, `agent-board-mcp-essentials`, `agent-board-prototype-flow`, `agent-board-secrets`, `agent-board-using-card` and `changelog-keeper` onto every user's global skills by default, regardless of their personal manifest (`apps/runner/src/globalSkillsSync.ts`'s `mergeDefaultGlobalSkills` in the agent-board repo). Requested via an Agent Board card from the agent-board project, asking this repo to review whether any skill content assumed these might not be installed yet — none did (the "whenever Agent Board MCP tools are available" triggers are about tool/session availability, not skill-install state), so the fix is documentation only.

## [2026-12-21]

### Added

- `CLAUDE.md` at the repo root: instructs any Claude Code session creating or editing a `SKILL.md` to run the `claude-api` skill's `prompt-audit` over the changed file(s) before committing, and apply high/medium-confidence fixes directly — in particular to watch the frontmatter `description` field, which loads into every session's skill listing regardless of whether that skill fires, so per-commit additions there compound into a real cost (as happened to `agent-board-mcp-essentials`, see the entry above). Requested by the user after this repo's first prompt audit, to make the practice durable instead of one-off.
- `ARCHITECTURE.md` at the repo root: new decision log, started with the `validate-skills.py` dependency decision below.

### Fixed

- Agent Board "deploy" column `before` action: fixed the shell command to call `python3` instead of `python` (the runner has no `python` binary).
- `scripts/validate-skills.py`: dropped the PyYAML dependency, which made the deploy-column check fail outright (`ModuleNotFoundError: No module named 'yaml'`) since the runners have no `pip`/`ensurepip`. Replaced with a small stdlib-only parser scoped to the flat `name`/`description` frontmatter actually used in this repo; covered by synthetic good/bad frontmatter test cases run manually (quoted/unquoted scalars, unquoted `: `, unterminated quotes, missing fields, name/folder mismatch).

## [2026-12-17]

### Changed

- `agent-board-mcp-essentials`, `agent-board-secrets`, `agent-board-automation-rules` skills: trimmed the frontmatter `description` down to generalized trigger categories instead of an ever-growing, near-duplicate-of-the-body enumeration (`agent-board-mcp-essentials` alone had grown across 11 commits to 3330 characters, loaded into every session's skill listing regardless of whether the skill fires). Found via a `/claude-api prompt-audit`-style review of this repo's skills requested for better overall performance; tool names and situations the skill reacts to are preserved, only the redundant phrasing was cut.

### Fixed

- Global `CLAUDE.md`: removed a dangling "Exceção: melhorias identificadas no ecossistema Myth seguem a regra específica abaixo" line with no corresponding rule anywhere in the file (confirmed by searching the whole document) — found during the same review; flagged for the user to confirm whether a Myth-specific rule was meant to exist.

### Added

- `agent-board-mcp-essentials` skill: new section documenting that a standalone ad-hoc terminal with no `cardId` has no path to publish a code change (the "Publicar" button only enables with a card in "Aguardando deploy", and `runDeploy` aborts without pushing when that column is empty) — such a session should suggest `create_card` instead of editing code directly, matching the runner's own `mcpContextNote.ts` opening-message note for card-less terminals. Requested by the Agent Board project.

## [2026-12-16]

### Added

- `agent-board-mcp-essentials` skill: new section on the seven Project Group MCP tools (`create_project_group`/`list_project_groups`/`get_project_group`/`add_project_to_group`/`remove_project_from_group`/`update_project_group`/`delete_project_group`) that replace the retired "monolith project" (`project_repos`/`children`) model for grouping several independent projects visually — purely organizational, never shares cards/automations/commands/secrets between members, one group per project at most, admin of any member manages the group, and neither `remove_project_from_group` nor `delete_project_group` ever deletes a project. Also notes that `create_project` no longer accepts `children` (migration 0132). Requested by the Agent Board project after shipping this feature.

## [2026-12-15]

### Added

- New `agent-board-automation-rules` skill: proposing, testing and debugging Agent Board automation rules — `triggerType: "event"` (default) vs `"schedule"` (`scheduleCron`/`scheduleTimezone` instead of `eventTypes`/`conditions`), the `create_card` action as a rule's first action when it has no fixed target card (typically a schedule rule or a project-level event rule), every rule being born `enabled: false` regardless of trigger type, `run_automation_rule` (skips matching/schedule) vs `trigger_event` (exercises real `eventTypes`/`conditions` matching) for testing, and `list_automation_runs`/`nextRunAt`/`lastRunAt`/`consecutiveFailures`/`disabledReason` for debugging why a rule did, didn't, or won't fire. Requested by the Agent Board project after it added `triggerType`/schedule support and the `create_card` action branch to `create_automation_rule`/`update_automation_rule`.
- `agent-board-mcp-essentials` skill: noted that `start_live_preview` runs isolated inside the card's own worktree (not the shared `repoPath`) when the project has `worktree_mode` on, and that installing dependencies there before the first call is the agent's own responsibility, same as any fresh checkout.
- `agent-board-mcp-essentials` skill: new general note on `worktree_mode` that applies even without touching `start_live_preview` or commands — the card session is already born isolated inside `.claude/worktrees/card-<id>` (nothing to do to "enter" it), work only reaches the shared base after the runner's automatic merge on column move (commits on `worktree-card-<id>` until then are expected, not lost), and never writing outside the own worktree via a shell redirect even though only `Write`/`Edit` against `repoPath` are technically blocked. Also documents, for every project regardless of `worktree_mode`, that a card session must always use a dedicated dry-run migration template (e.g. `pg-migrate-dryrun`) instead of a real-apply one, never relying on the absence of `columnActionOnly` as permission.
- `agent-board-mcp-essentials` skill: new section on the `request_card_in_project` MCP tool — use it, instead of `add_manual_actions` or the public ingestion endpoint (`POST /api/public/report`), whenever the next step is something a *different project of the same user* needs to do (infra provisioning, reporting a bug/missing feature in a tool you yourself use). Notes that it runs in the caller's own RLS-scoped session (so it can only target a project the same user is a member of), that `description` becomes the created card's initial comment rather than its `instructions` (the tool has no `instructions` field), and that `callerCardId` should be passed for provenance.
- `agent-board-mcp-essentials` and `agent-board-using-card` skills: documented that `create_card`'s project-isolation is now server-enforced, not just a documented convention — when `callerCardId` is passed (a call from inside a card session), the server rejects a `projectId` that doesn't match that card's own project and points at `request_card_in_project` instead, with no way to work around it via fuller `instructions`. A standalone ad-hoc terminal (no `callerCardId`) is unaffected and keeps targeting any project it's a member of.

## [2026-12-14]

### Added

- `agent-board-mcp-essentials` skill: new section on `start_live_preview`/`stop_live_preview` — spin up your own live preview with a project-read `command` (no more pre-configured `dev_command` or "revisao" column triggering it automatically) after finishing a significant chunk of work, handle the `missing_secrets` response via `propose_project_secret` + `add_manual_actions`, and always call `stop_live_preview` before ending the session instead of leaving the dev server/tunnel running.

- `scripts/validate-skills.py`: validates the YAML frontmatter of every `SKILL.md` (valid YAML, non-empty `name`/`description`, `name` matching the folder); wired as a `before` action on the Agent Board `deploy` column.

### Fixed

- `agent-board-secrets` skill: removed an unquoted `isPending: true` from the frontmatter `description`, which broke YAML parsing.

### Changed

- `agent-board-secrets` skill: documented `propose_project_secret` as the general way to register a secret whose value you don't have/shouldn't ask for (not only when `start_live_preview` reports it missing), that it's open to any project member unlike the admin-only `set_project_secret`, and that a `list_project_secrets`/`list_shared_secrets` entry with `isPending: true` must be treated as not existing yet; replaced the now-removed "revisao" column references with the `start_live_preview` flow.

## [2026-12-11]

### Added

- `agent-board-using-card` skill: use Agent Board's structured card fields (`prerequisiteCardId`, `prototypeFirst`, `priority`, `labels`, `packageName`, `planFirst`, `fileReferences`, `assignedUserId`) instead of writing that information as free text in `title`/`instructions`.
- `agent-board-mcp-essentials` skill: baseline habits for a card session with Agent Board MCP tools — use the known `cardId`/`projectId` directly, split oversized tasks into subcards, register human-only steps via `add_manual_actions`, post a final summary via `add_card_comment`, and check for an approved command template before running a repeated shell command. Also documents that `cardId` in the card-targeting tools (`update_card`, `move_card`, `add_card_comment`, etc.) is always an explicit target, never a resolution of "the current session" — so any session with the MCP tools available, card-bound or not, can act on any card it knows the `cardId` of; and that a standalone ad-hoc terminal session gets a `projectId` but genuinely no `cardId` at all. Covers the now-optional `cardId` on `run_project_command` (falls back to the project's default runner) and the new `create_project`/`archive_card`/`list_runners_for_project` tools. `agent-board-custom-commands` was updated to match on the optional `cardId`.
- `agent-board-custom-commands` skill: checking `list_project_commands`/`list_user_commands` for an existing approved command template before running a recurring shell command or proposing a new one; invoking an approved template via `run_project_command`; the `{{arg:NAME}}`/`{{secret_env:NAME}}`/`{{secret:NAME}}` placeholder syntax when proposing a template with `create_project_command`/`create_user_command`; fixing an existing template with `update_project_command`/`update_user_command`; and the project-command vs. user-command distinction, including `link_user_command_to_project`/`unlink_user_command_from_project`.
- `agent-board-prototype-flow` skill: the `prototypeFirst` visual-prototype gate end to end, migrated from `agent-board`'s `prototypeGateNote.ts` — static mockup vs. interactive screenshot-pin annotation (using `artifact-capabilities`'s `db`), publishing via `publish_prototype` without duplicating the link through `add_card_comment`, stopping the turn right after publishing, and acting on approval/feedback on resume (including splitting large adjustment lists into subcards).
- `agent-board-secrets` skill: never asking a human to paste a secret's value into chat/a card comment and never hardcoding one into code — always storing it via `set_project_secret` or `set_shared_secret` + `link_shared_secret_to_project`; checking `list_project_secrets`/`list_shared_secrets` before creating a duplicate; referencing a stored secret inside a custom command only via `{{secret_env:NAME}}`; and revoking/unlinking with `revoke_project_secret`/`revoke_shared_secret`/`unlink_shared_secret_from_project`.
- `readme-standard` skill: creating or rewriting a `README.md` to a consistent, brand/company-agnostic standard, and sorting repository documentation across `README.md`, `docs/`, and AI knowledge files (`CLAUDE.md`/`AGENTS.md`).
- `skill-proposals` skill: recognizing a recurring pattern, reusable multi-step workflow, or skill-coverage gap noticed mid-task, and registering it as a proposal card on the Agent Board "AI Skills" project instead of stopping to design/implement it right away — checking `list_cards` for a similar existing proposal first and adding a comment via `add_card_comment` instead of duplicating, or `create_card` in `backlog` with the `skill` label when none exists.

### Removed

- `agent-board-workflows` skill: the Agent Board visual-workflow feature it covered (`create_workflow`/`update_workflow`/`list_workflows`/etc.) was removed from `agent-board`, superseded by prompt presets + the event bus + automation rules + manual trigger. `agent-board-mcp-essentials`' note about `move_card` on a card orchestrated "as part of a workflow/delegate step" was reworded to drop that reference.

## [2026-11-14]

### Added

- Initial skills: `design-architecture-docs`, `ai-knowledge-docs`, `reusable-scripts`, and `changelog-keeper`, migrated from the personal global `CLAUDE.md`.
