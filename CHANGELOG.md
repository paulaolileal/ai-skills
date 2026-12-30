# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [2026-12-30]

### Changed

- `CLAUDE.md`: the prompt-audit section became "Ao criar ou editar uma skill" — new skills and behavior changes go through `skill-creator` (evals and `description` optimization are proposed before running), and audits and tests target the latest Claude Sonnet (today `claude-sonnet-5-6`) instead of the session's model. README updated to match.
- `agent-board-automation-rules` skill: the `presetId` of `apply_prompt_preset` always comes from `list_prompt_presets` — the Agent Board has no built-in presets anymore, `builtin:...` ids are rejected and the list can be empty. Requested via an Agent Board card from the Agent Board project.
- `agent-board-mcp-essentials` skill: a dirty checkout, sync conflicts, merge failures and "Resolver" now run in resolution sessions of their own instead of the single project session, and every resolution session may edit and commit despite the card-less rule.
- `agent-board-mcp-essentials` skill: on a card with `decide_without_asking` the agent never calls `request_user_help` (the server refuses it) or uses a manual action to ask for a decision or help; it decides and records it, delivers what is possible and reports the rest in a comment and in `request_card_completion`. Requested via an Agent Board card from the Agent Board project.
- `agent-board-mcp-essentials`, `agent-board-secrets` and `agent-board-project-onboarding` skills: a manual action is only a step a human takes after development is finished; a pending one no longer blocks completion or the move to "deploy", only "fim"; a prerequisite means splitting into two cards; a secret needed during development is asked for with `request_user_help`. Requested via an Agent Board card from the Agent Board project.
- `agent-board-prototype-flow`, `agent-board-mcp-essentials` and `agent-board-using-card` skills: a prototype is approved only by the user's answer in the card's session — the card has no approval flag, completion doesn't check one, and the message that resumes a session for the review carries no verdict. Applies once the Agent Board web and runners are updated. Requested via an Agent Board card from the Agent Board project.
- `agent-board-using-card` and `agent-board-mcp-essentials` skills: a delivery package is published as a whole — no publish or deploy request while any of its cards is unfinished, validation without publishing, and no card planned around an earlier one being published. Guidance only. Requested via an Agent Board card from the Agent Board project.
- `agent-board-using-card`, `agent-board-mcp-essentials`, `agent-board-automation-rules` and `skill-proposals` skills: chip names are always lowercase, and the reserved chips are `canceled` (formerly "Cancelado") and `external` (formerly "externo"). Requested via an Agent Board card from the Agent Board project.
- `changelog-keeper` skill: each change now writes its own fragment in `.changelog.d/` instead of editing `[Unreleased]`, so parallel branches no longer conflict; the script compiles only fragments already on `origin/main`, repairs lines repeated by the `union` merge and migrates an existing `[Unreleased]` with `--migrate`. This also fixes the rollover that dated a branch's unpublished entries on its second commit.

## [2026-12-29]

### Added

- `agent-board-mcp-essentials` skill: a card session that adds a language, tool or system package declares it in the project's `mise.toml` in the same commit; also documents the runner's card that generates a missing declaration, how to install from the declaration during the session, and that no manual install, infra card or manual action is needed for it. Applies once the Agent Board runner and web are deployed. Requested via an Agent Board card from another project.
- `agent-board-mcp-essentials` skill: documents how a card session declares the end of its turn — `request_card_completion` (per-requirement report, verified by the runner after the turn, up to 3 attempts on rejection) or `request_user_help` when it can't proceed without the user.
- `agent-board-mcp-essentials` and `agent-board-project-onboarding` skills: more on the `mise.toml` environment — the runner installs from the main checkout (after the merge), a broken declaration blocks new card sessions, shared projects need the owner's approval, and onboarding completes an existing `mise.toml`. Applies once the Agent Board runner and web are deployed and migration `0142` is applied. Requested via an Agent Board card from the Agent Board project.
- `mise.toml` declaring the development environment (Node 22), with a `bootstrap` task that syntax-checks the changelog rollover script and validates every skill.

### Changed

- `agent-board-mcp-essentials` skill: the per-requirement report goes only in `request_card_completion`; the closing comment now carries just what doesn't fit there (decisions, problems, pending items) and is skipped when there is nothing to add, while comments required by other flows are still posted. Requested via an Agent Board card from another project.
- `agent-board-project-onboarding` skill: states where each toolchain item goes in `mise.toml`, what a `bootstrap` task must respect and that toolchain installs don't belong in column actions; shorter trigger description.
- `agent-board-using-card` and `agent-board-mcp-essentials` skills: a prerequisite may now be a card of another project, and `request_card_in_project` takes `prerequisiteCardId`/`prerequisiteRequiresDeploy`. A cross-project prerequisite never blocks a board move and, unlike a same-project one, keeps the dependent waiting when cancelled. Applies once the Agent Board web and runners are updated. Requested via an Agent Board card from the Agent Board project.
- `agent-board-mcp-essentials`, `agent-board-custom-commands`, `agent-board-automation-rules` and `agent-board-using-card` skills: the assisted/autonomous execution mode is replaced by per-card execution permissions (`decide_without_asking`, `skip_plan_approval`, `auto_approve_commands`, `move_to_deploy`), including `create_card`'s `executionPermissions`, the server limits on agents moving a card out of "desenvolvimento", and command auto-approval. With `move_to_deploy`, the runner moves a card to "deploy" once its completion is verified. Applies once the Agent Board runner and web are deployed. Requested via an Agent Board card from the Agent Board project.
- `agent-board-using-card` and `agent-board-mcp-essentials` skills: a dependent card starts only when its prerequisite is in "deploy" or "fim" with its branch merged into the base branch (`prerequisiteRequiresDeploy` still waits for "fim"), a prerequisite from another runner must be published first, and an unmerged delivery holds its dependents. Applies once the Agent Board runner and web are deployed. Requested via an Agent Board card from the Agent Board project.
- `agent-board-mcp-essentials`, `agent-board-custom-commands` and `agent-board-project-onboarding` skills: documented two runner behaviors. Uncommitted changes left by column actions and deploy on a clean checkout are reverted, and a dirty, mid-merge/rebase or off-branch checkout is recovered by an agent session before sync, card merge and "Publicar" (commits marked `Checkout-Cleanup: true`). Requested via an Agent Board card from the Agent Board project.
- `agent-board-mcp-essentials` skill: a resumed card session now has one case where it does get the card's instructions — a conversation that never received them (only the session name) has them delivered by the runner on resume. Applies from the next published runner version. Requested via an Agent Board card from another project.

### Fixed

- README: listed the `agent-board-project-onboarding` skill, which was missing from the skills table.

## [2026-12-28]

### Changed

- Ported the skill validator from Python (`scripts/validate-skills.py`) to Node (`scripts/validate-skills.mjs`), with the same checks and messages, because the deploy-column action failed on the Windows runner, where `python3` is the Microsoft Store alias. `agent-board-project-onboarding` skill: example command updated.

### Added

- `agent-board-mcp-essentials` and `agent-board-custom-commands` skills: documented the per-project preferred runner (runner choice order, `isProjectPreferred` in `list_runners_for_project`, its effect on a card-less `run_project_command`, and that only a human can set it). Also dropped the claim that `list_runners_for_project` reports online/offline, which it does not. Requested via an Agent Board card from another project.

- `agent-board-mcp-essentials` skill: a card session now ends with a clean `git status` (commit what belongs to the delivery, remove its own temporaries), because the runner no longer merges a worktree with uncommitted files and "Publicar" sends nothing while a card is pending. Applies from the next published runner version. Requested via an Agent Board card from another project.

## [2026-12-27]

### Added

- `agent-board-using-card` and `agent-board-mcp-essentials` skills: documented the Agent Board MCP tool `reorder_backlog_cards(projectId, cardIds)`, used to put a queue of chained cards in execution order in the backlog without jumping ahead of priorities set by humans. Requested via an Agent Board card from another project.

### Changed

- `agent-board-mcp-essentials` skill: corrected the Project Group section against the Agent Board implementation — `add_project_to_group` also requires admin of a project already in the group, and there is no monolith project model at all. Added that `update_project_group` can't clear `description`, the group icon is UI-only, and a multi-repo product is one project per repository plus a group. Requested via an Agent Board card from the Agent Board project.

## [2026-12-23]

### Changed

- `agent-board-mcp-essentials`, `agent-board-secrets`, `agent-board-automation-rules` and `agent-board-using-card` skills: rewrote every passage phrased as a diff against a previous version of the system ("now", "anymore", "no longer", "the old `children`/monolith model", "long-standing behavior, kept for backward compatibility", migration numbers) as a plain statement of the current rule and its reason. The removed comparisons referenced a prior state the model running a session never saw, so they cost context on every load without conveying anything a session could act on — the rule and its rationale (e.g. existing monolith projects keep working, `create_project` rejects `children`, `create_card` is server-enforced to stay inside its own project) are kept, just stated directly. Audited with the `claude-api` skill's `prompt-audit` (target: Claude Sonnet 5) before committing, per this repo's `CLAUDE.md`; no further findings.
- `agent-board-mcp-essentials`, `agent-board-secrets`, `agent-board-custom-commands` and `agent-board-automation-rules` skills: rewrote their frontmatter `description` to fit the Agent Skills spec's 1,024-character limit (over by 9–221 chars at measurement; an earlier, much larger overage — e.g. `agent-board-mcp-essentials` at 3,323 chars across 11 commits — had already been trimmed by prior work before this pass started). Kept every behavioral detail already present in each skill's body, and replaced the longest enumerations with generalized intent categories rather than cutting content. Requested via an Agent Board card from the agent-board project.

### Added

- `scripts/validate-skills.py`: added a check that `description` is at most 1,024 characters, so a skill over the Agent Skills spec's limit (and liable to be truncated in Claude Code's skill listing, dropping trailing trigger text) fails validation instead of shipping silently.
- `README.md`: documented the new `description` length check in the "Validating skills" section.

### Removed

- `agent-board-custom-commands`, `agent-board-secrets` and `agent-board-mcp-essentials` skills: dropped every mention of scoping a command or a secret to one child repo of a monolith project (`repoId`, `list_project_repos`, the project-local-secret repo-scope fallback section). Migration `0138_drop_project_repos.sql` in the Agent Board project removed the `agent_board.project_repos` table entirely and every `repoId`/`p_repo_id` parameter that referenced it — `list_project_repos` no longer exists, `set_column_actions` lost its `subpath` parameter, and `set_project_secret`/`propose_project_secret`/`create_project_command` lost their `repoId` parameter. Requested via an Agent Board card from the agent-board project.

## [2026-12-21]

### Added

- `ARCHITECTURE.md` at the repo root: new decision log, started with the `validate-skills.py` dependency decision below.
- `CLAUDE.md` at the repo root: instructs any Claude Code session creating or editing a `SKILL.md` to run the `claude-api` skill's `prompt-audit` over the changed file(s) before committing, and apply high/medium-confidence fixes directly — in particular to watch the frontmatter `description` field, which loads into every session's skill listing regardless of whether that skill fires, so per-commit additions there compound into a real cost (as happened to `agent-board-mcp-essentials`, see the entry above). Requested by the user after this repo's first prompt audit, to make the practice durable instead of one-off.
- `README.md`: documented that the Agent Board runner now reconciles `agent-board-automation-rules`, `agent-board-custom-commands`, `agent-board-mcp-essentials`, `agent-board-prototype-flow`, `agent-board-secrets`, `agent-board-using-card` and `changelog-keeper` onto every user's global skills by default, regardless of their personal manifest (`apps/runner/src/globalSkillsSync.ts`'s `mergeDefaultGlobalSkills` in the agent-board repo). Requested via an Agent Board card from the agent-board project, asking this repo to review whether any skill content assumed these might not be installed yet — none did (the "whenever Agent Board MCP tools are available" triggers are about tool/session availability, not skill-install state), so the fix is documentation only.

### Fixed

- Agent Board "Aguardando deploy" column: blocked on `repoPath`'s working tree having uncommitted changes (`?? skills-lock.json`). The lock file, generated by `skills.sh` when `skill-creator` was installed project-locally from `anthropics/skills`, was never committed — unlike the same `skills-lock.json` pattern already tracked in this user's other projects (`agent-board`, `home-stock`). Added a `.gitignore` entry for `.claude/skills/` (the restorable, locally-installed skill content) and committed `skills-lock.json` itself, matching the sibling repos' convention.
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
