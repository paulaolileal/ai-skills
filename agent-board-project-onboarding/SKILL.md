---
name: agent-board-project-onboarding
description: This skill should be used when an agent is doing the initial Agent Board setup of a project — new, or already partly configured by a human — covering repo analysis, completing the environment in mise.toml, writing/completing the project's CLAUDE.md with an `## AgentBoard` section, wiring `set_column_actions`/`create_project_command` from what the repo actually has, proposing missing secrets by name only, and posting a final summary. Triggers include a card asking to "onboard"/set up a project on Agent Board, wiring a freshly added project's CI-equivalent actions, or completing a project's CLAUDE.md with board metadata.
---

# Agent Board — Project Onboarding

There is deliberately no `onboard_project` MCP tool. The MCP endpoint is a stateless function, authenticated per request, that only ever sees board data (projects/cards/secrets/commands) — it never has, and cannot have, access to a project's repository filesystem; that only exists on the runner, inside the agent session already running there. So "read the repo" is always the agent's own job, done with its normal file tools, and this skill is the sequence of ordinary board-MCP calls that follow from what that reading finds — the same pattern [`agent-board-custom-commands`](../agent-board-custom-commands/SKILL.md), [`agent-board-secrets`](../agent-board-secrets/SKILL.md) and [`agent-board-automation-rules`](../agent-board-automation-rules/SKILL.md) already use for their own tool groups. This skill only sequences those tools; it doesn't repeat their mechanics.

## 1. Analyze the repo locally — file tools, not MCP

Read, don't assume: `package.json` (scripts, dependencies), `README`, any existing `CLAUDE.md`, `.env`/`.env.example`, `Dockerfile`, version files (`mise.toml`, `.tool-versions`, `.nvmrc` and the like) and CI config files. From these, build three lists before touching any MCP tool:

- **Toolchain**: the languages, tools and system packages needed to build and test.
- **Commands**: build/test/lint/typecheck/migrate/deploy, however the repo names them.
- **Env vars**: every name in `.env`/`.env.example`, plus anything referenced in code (`process.env.X`, `import.meta.env.X` or the stack's equivalent) that isn't already covered by one of those files.

## 2. Apply directly what's safe and reversible

Everything in this section is git-tracked, or additive when done as described below — do it without asking step-by-step confirmation first; there's nothing here a human can't trivially revert.

### `mise.toml` — complete the toolchain

When the repo already has a `mise.toml`, add what the toolchain list has and it lacks, and commit it. It's the only file the runner installs the environment from, so versions that live only in `.nvmrc`, `.tool-versions` or a `Dockerfile` have to be repeated there: languages and tools under `[tools]`, system packages under `[bootstrap.packages]`. If you add or change `[tasks.bootstrap]` (dependency install, then a quick check that fails when the project isn't ready to develop), keep it repeatable and non-interactive, start no services and depend on no secret, since it runs at every environment install. When there's none, the runner opens its own card to generate it: unless that is your card, don't create the file, and list the toolchain in the final summary. See "Added a language, tool or system package" in [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md) for how to install from it and check it.

### `CLAUDE.md` — write or complete an `## AgentBoard` section

Create `CLAUDE.md` if it doesn't exist yet; if it does, add this section without disturbing the rest of the file (this is the common case for a project a human already partly set up — see idempotency below). The section needs:

- `projectId` — this project's own id.
- Its project group's siblings, if any. `get_project`/`get_current_context`/`list_projects`/`set_column_actions` return a `group: { id, name, siblingProjects: [{id, name}, ...] } | null` field on the project (omitted/`null` when it belongs to no group, which is the common case). This is what lets two projects that work together create cards for each other via `request_card_in_project` (it requires `targetProjectId`) without asking a human for the id. When there's no group, say so explicitly rather than leaving the section silent about it.

```markdown
## AgentBoard
- projectId: `06f63b04-8792-4226-b46f-e6aa92555466`
- This project does not belong to any project group today (no sibling projects to create cards for via `request_card_in_project`).
```

With a group, list each sibling's name and id instead of that second line.

### `set_column_actions` — read first, merge, never blindly overwrite

`set_column_actions` **replaces** the full action list for the column you pass — it is not an append. Always call `get_project` first and read `columnActions[column]`, then send back that array plus whatever you're adding; sending only the new entry silently deletes every action already configured there (including ones a human set up by hand).

Map what step 1 found onto a column that makes sense for it — typically lint/typecheck/test/build as `before` on `desenvolvimento`, and deploy-shaped commands as `before`/`after` on `deploy`. For a migration command specifically, prefer wiring a dry-run as the gating `before` step and the real apply as the `after` step once an approved template exists for both (see the next section) — don't invent a one-shot "just apply it" action.

Toolchain installs belong in `mise.toml`, not in a column action. Library installs the other actions need (`npm ci`) can stay there.

Column actions can't leave uncommitted changes behind: on a checkout that started clean, they are reverted when the action finishes. An action that must deliver a file change (formatter, code generation, version bump) has to commit it.

```json
get_project({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> columnActions.desenvolvimento is empty, columnActions.deploy already has one entry

set_column_actions({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "column": "desenvolvimento",
  "actions": [
    { "kind": "shell", "name": "Lint + typecheck", "timing": "before", "command": "npm run lint && npm run typecheck" }
  ]
})

set_column_actions({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "column": "deploy",
  "actions": [
    { "kind": "shell", "name": "Validando frontmatter das skills", "timing": "before", "command": "node scripts/validate-skills.mjs" }, // the existing entry, carried forward
    { "kind": "shell", "name": "Build", "timing": "before", "command": "npm run build" } // the new one
  ]
})
```

### `create_project_command` — only for commands that genuinely recur

For a build/test/migrate/deploy command detected in step 1 that's worth invoking by name later (not just wiring into a column action once), follow [`agent-board-custom-commands`](../agent-board-custom-commands/SKILL.md): call `list_project_commands`/`list_user_commands` first, and only propose a new template when nothing equivalent already exists. A newly proposed template is born `pending` and needs human approval — that's expected, not a blocker to finishing onboarding.

## 3. Secrets — propose the name only, never the value

For every env var from step 1 that isn't already covered by `list_project_secrets`/`list_shared_secrets` (check both before proposing — see [`agent-board-secrets`](../agent-board-secrets/SKILL.md)):

1. `propose_project_secret` with the name and a description of what it's for / where to get it — **even when the repo's own `.env` already has a real-looking value filled in**. Never pass that value to `set_project_secret` yourself; `propose_project_secret` exists precisely so the agent never needs to know or move a secret's plaintext.
2. `add_manual_actions` pointing at the project's Secrets tab for that name: onboarding doesn't need the value, so filling it in is a post-development step. This is the one kind of manual action this flow is expected to produce — it's inherent to secrets being human-only to set, not overhead to avoid.

## 4. Idempotency — this has to work on a project a human already configured

Nothing in this flow may duplicate what's already there. Before each mutation:

- `mise.toml`: when it exists, add only what's missing, and keep the versions already declared.
- `CLAUDE.md`: only add the `## AgentBoard` section if it's missing; don't rewrite a section that's already correct.
- `set_column_actions`: read `columnActions` via `get_project` first (see above) and only add what's missing from the merged array.
- `create_project_command`: `list_project_commands`/`list_user_commands` first.
- Secrets: `list_project_secrets`/`list_shared_secrets` first.

## 5. Final summary → `add_card_comment`

Before ending the session, post one `add_card_comment` (see [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md)) listing what was created/configured automatically, plus the exact list of pending secret names and where a human fills each one in. Don't fold this into `instructions` — that field is the execution prompt, not a status log.

## Quick reference

| Situation | Do this | Not this |
| --- | --- | --- |
| Need to know the repo's commands/env vars | Read `package.json`/README/`.env`/Dockerfile/CI configs with file tools | Looking for an MCP tool that inspects the repo (none exists, by design) |
| Writing the `CLAUDE.md` board section | Add/complete `## AgentBoard` with `projectId` + group siblings (or a note there are none) | Leaving it out, or guessing the project's group |
| Adding a column action | `get_project` first, merge into the existing array, then `set_column_actions` | Calling `set_column_actions` with only the new entry (deletes the rest) |
| A recurring command is worth invoking by name | `list_project_commands`/`list_user_commands`, then `create_project_command` if nothing matches | Proposing a near-duplicate template |
| An env var has no vault entry yet | `propose_project_secret` + `add_manual_actions` | `set_project_secret` with a value read from the repo's own `.env` |
| Project was already partly set up by a human | Check current state before every mutation, complete only what's missing | Re-running the whole flow and overwriting existing config |
| Finishing the onboarding | `add_card_comment` summarizing what was done + pending secrets | Writing the summary into `instructions` |
