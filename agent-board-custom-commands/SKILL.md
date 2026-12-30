---
name: agent-board-custom-commands
description: This skill should be used whenever Agent Board MCP's custom-command tools are available (`list_project_commands`, `list_user_commands`, `create_project_command`, `create_user_command`, `update_project_command`, `update_user_command`, `link_user_command_to_project`, `unlink_user_command_from_project`, `run_project_command`). Covers checking for an existing approved template before running a recurring shell command or proposing a new one; invoking an approved template with `run_project_command` instead of the raw shell equivalent; the placeholder syntax for proposing a template; and the difference between a project command (shared with the project) and a personal user command (linkable across projects). Triggers include being about to run a migration/deploy/seed/maintenance command, noticing the same shell command keeps getting repeated by hand, needing a secret value inside a command without exposing it in plaintext, or fixing a template that already exists.
---

# Agent Board — Custom Commands

A custom command is a human-approved, reusable shell template (`argv` as a structured array, never a shell string) that an agent can invoke by name via `run_project_command` instead of running the equivalent raw shell command itself. The whole point of the system is that **the agent proposes, a human approves, and only approved templates ever run** — this keeps the agent from ever needing a secret's plaintext value to use it inside a command.

## Before running a recurring shell command → check for an existing template first

Before reaching for a raw shell command that is likely to recur (a migration, a deploy, a seed/maintenance script, anything you'd otherwise type by hand every time), call `list_project_commands` and `list_user_commands` first. Both return every template regardless of status (`pending` or `approved` — a rejected one is deleted outright and never listed), specifically so you can see what already exists before running the shell command raw or proposing something new.

```json
list_project_commands({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> an approved "deploy-staging" template already covers this — use it, don't shell out
```

If an equivalent **approved** template exists, invoke it with `run_project_command` — never run the raw shell command yourself just because you could. Running it yourself sidesteps the entire reason this system exists: a template's secret placeholders are resolved only on the runner, right before execution, and never reach the agent in plaintext; the raw-shell shortcut typically means you'd need that plaintext value yourself to do the equivalent by hand.

A migration template is a special case of this: from a card session, invoke it only in dry-run form (a dedicated dry-run template, or the real template with its dry-run arg passed explicitly) — never the real-apply form. See [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md) for the two template shapes and why a card session must never apply a migration for real.

## Invoking an approved template → `run_project_command`, after checking `argsSchema`

Before calling `run_project_command`, check the template's `argsSchema` (from `list_project_commands`/`list_user_commands`) to see exactly which `{{arg:NAME}}` slots it declares, then pass a matching value for each one in `args`. `run_project_command` re-checks approval status at call time — it never trusts a status you saw earlier in the conversation — and fails clearly if the template isn't approved or doesn't exist.

`cardId` is **optional**, not a requirement to be inside a card session: pass it when you have one, to run against that card's own runner; omit it (e.g. from a standalone ad-hoc terminal, which has no card at all) and your preferred runner for the project is used instead, else your default runner — falling back to the project's only registered runner if neither applies, or a clear error if that's still ambiguous or there's no runner registered. An offline preferred runner is not skipped here: the call fails as not reachable. Use `list_runners_for_project` to see which runner is preferred/default; the preference is set by the human in the project's settings (no MCP tool).

```json
list_project_commands({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> "deploy-staging" is approved, argsSchema: [{ "name": "env" }]

run_project_command({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "cardId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441", // optional — omit it when there's no card
  "templateName": "deploy-staging",
  "args": { "env": "staging" }
})
```

## Proposing a new template → only when nothing equivalent exists

Only reach for `create_project_command`/`create_user_command` after `list_project_commands`/`list_user_commands` turned up nothing close enough. Proposing a near-duplicate of an existing template (same purpose, slightly different name or args) creates a second thing a human has to review and keep in sync — fix the existing one with `update_project_command`/`update_user_command` instead (see below) when it's close but needs a change.

A newly proposed template is born `pending` by default and is **never self-approved outside a deliberate rule** — only a project admin (for `create_project_command`) or the catalog's own owner (for `create_user_command`) can approve a pending one, and only from the UI. There is no MCP tool to approve/reject/revoke a pending template — that stays human-only by design.

The one exception: pass this card's own `cardId` into `create_project_command`/`create_user_command`, and if the card grants the `auto_approve_commands` execution permission, the template is approved immediately, provided the account may approve it (a project template needs a project admin). Without `cardId` or without that permission it stays `pending`, whatever else the card may do on its own. Don't pass `cardId` to dodge review of a sensitive template: for anything that applies a real, irreversible change (a migration's real apply, a destructive deploy step, anything not safely re-runnable), propose it with `columnActionOnly: true` regardless of approval status — see below.

### `columnActionOnly` — gating a template to the deploy flow only

Both `create_project_command`/`create_user_command` (and their `update_*` counterparts) accept `columnActionOnly: boolean` (defaults to `false`). When `true`, `run_project_command` and the automation-rules engine's `run_project_command` action both refuse to run that template — it can only be invoked through a column action's `"command"` entry (`set_column_actions`), e.g. the "deploy" column's own `"after"` action. Use this for a template whose real effect is irreversible and must only ever happen through that column's human-gated flow (a card reaching "Aguardando deploy", then a publication a human clicked or scheduled — a scheduled one runs with no further confirmation), never triggered directly from a card session or an unattended automation rule — approval alone isn't enough protection for that kind of template, since an approved-but-not-`columnActionOnly` one is still directly callable.

### A column action must commit any file change it delivers

This applies to a column's "before"/"after" actions and to the deploy flow: when the project checkout was clean at the start, whatever they leave uncommitted is reverted when they finish. An action meant to deliver a file change (generated code, a version bump, a formatter's output) has to commit it itself. For a command template, whose `argv` has no `&&`, put the change and the commit in a script committed to the repository and call that script.

### `argv` — structured array, never a shell string

`argv` is execv-style: an array of literal strings, e.g. `["npm", "run", "deploy:{{arg:env}}"]`. Nothing here is ever run through a shell, so there is no shell-injection surface — but it also means you cannot write pipes, redirects, or `&&` chains the way you would on a command line. If a template genuinely needs a shell (rare), a human can still approve one whose first element is `bash`/`sh`/etc. with **fixed** arguments; the combination of a shell as `argv[0]` plus any `{{arg:...}}` placeholder elsewhere in the array is rejected before human review even happens.

### Placeholder syntax

| Placeholder | Filled by | When it's resolved | Visibility |
| --- | --- | --- | --- |
| `{{arg:NAME}}` | The agent calling `run_project_command`, via `args` | Immediately, server-side, before the runner call | Plain text — this is never secret data |
| `{{secret_env:NAME}}` | The runner, at execution time | Right before `execFile` | Never in `argv`/`ps aux` — the whole element is dropped from the array and exposed to the child process only as the env var `NAME` |
| `{{secret:NAME}}` | The runner, at execution time | Right before `execFile` | Substituted into `argv` — visible to anything that can read the child process's command line (`ps aux`, `/proc/<pid>/cmdline`) for the duration of the run |

Declare every `{{arg:NAME}}` slot used in `argv` inside `argsSchema` — a slot used in `argv` but missing from `argsSchema` fails validation before it ever reaches a human reviewer.

**Prefer `{{secret_env:NAME}}` over `{{secret:NAME}}`** whenever the script can read an environment variable instead of a CLI argument — it's strictly safer and costs nothing. Only use `{{secret:NAME}}` when the value genuinely must be a positional/flag argument (e.g. a flag that only accepts the token inline). `{{secret_env:NAME}}` must be its own `argv` element — never embedded inside a longer string like `"--key={{secret_env:NAME}}"` — or the proposal is rejected at validation time.

**Never interpolate a secret's value directly into the command text yourself.** The whole design exists so the agent proposing or invoking a template never sees the plaintext — writing the actual value into `argv` instead of a `{{secret:NAME}}`/`{{secret_env:NAME}}` placeholder defeats that, even if you happen to know the value from elsewhere in the conversation. See [`agent-board-secrets`](../agent-board-secrets/SKILL.md) for how the secret referenced by `NAME` gets created/rotated/removed in the first place.

```json
create_project_command({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "name": "deploy-staging",
  "argv": ["npm", "run", "deploy", "--", "{{arg:env}}"],
  "description": "Deploys the given environment to staging infra.",
  "argsSchema": [{ "name": "env", "description": "Target environment, e.g. staging or qa" }]
})
```

```json
create_user_command({
  "name": "pg-query",
  "argv": ["node", "-e", "<script>", "--", "{{secret_env:VPS_SSH_PRIVATE_KEY}}", "{{arg:sql}}"],
  "description": "Runs a read-only query against the self-hosted Postgres.",
  "argsSchema": [{ "name": "sql" }]
})
```

Note the `"--"` element before any `{{secret:...}}`/`{{arg:...}}` when `argv[0]`/`argv[1]` is `node -e <script>`: without it, a value that happens to start with `-` (e.g. a PEM-formatted private key, which always starts with `-----BEGIN`) gets parsed as a flag of `node` itself instead of a positional script argument.

### Fixing an existing template → `update_project_command`/`update_user_command`, not a new proposal

When a template already exists but needs a change (wrong `argv`, missing `argsSchema` entry, outdated description), use `update_project_command`/`update_user_command` with its `id` (from `list_project_commands`/`list_user_commands`) instead of proposing a near-duplicate under a different name. This works whether the template is currently `pending` or already `approved` — either way, the update resets it to `pending`, so whoever can approve it needs to review the change before it's invocable again. Neither tool can rename the template or move it to another project; that requires a new template.

```json
list_project_commands({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> "deploy-staging" exists with id "a1b2c3d4-..." but is missing the "--" separator

update_project_command({
  "id": "a1b2c3d4-....",
  "argv": ["npm", "run", "deploy", "--", "{{arg:env}}"],
  "argsSchema": [{ "name": "env" }]
})
// -> back to "pending" until an admin re-approves it
```

## Project command vs. user command

- **Project command** (`create_project_command`) lives local to one project, visible to every member of that project via `list_project_commands`. Any member can propose one; only a project admin can approve it.
- **User command** (`create_user_command`) is personal and independent of project membership — it lives in your own catalog (`list_user_commands`), and only you (its owner) can approve it. A secret it references must be one of your own shared secrets (`list_shared_secrets`), never a project-local secret.
- To make a personal template usable from a specific project, call `link_user_command_to_project` (requires you to own the command **and** be an admin of the target project) — it then shows up in that project's `list_project_commands` as a `kind: "linked"` entry. Pass `localName` to expose it under a different name in that project; omit to keep its own name. It does not need to be approved yet to link it — it simply won't resolve anywhere until it is.
- `unlink_user_command_from_project` removes that binding without deleting the personal command itself — only the command's owner can unlink it, independent of project admin status.
- A linked entry whose underlying personal template belongs to someone else always comes back with its details `null` in `list_project_commands` (you still see its effective name) — never assume you can read or reconstruct its `argv`.

## Quick reference

| Situation | Do this | Not this |
| --- | --- | --- |
| About to run a recurring shell command | `list_project_commands`/`list_user_commands` first | Running the raw shell command because it's "just this once" |
| An equivalent approved template exists | `run_project_command` with its declared `args` | Running the shell command yourself |
| Nothing equivalent exists | `create_project_command`/`create_user_command` | Proposing a near-duplicate of something close |
| An existing template needs a fix | `update_project_command`/`update_user_command` by `id` | Proposing a new template under a different name |
| Secret can be read from an env var | `{{secret_env:NAME}}` | `{{secret:NAME}}` when env would do |
| Secret genuinely needs to be a CLI argument | `{{secret:NAME}}` | Interpolating the plaintext value yourself |
| Run-time value filled by the caller | `{{arg:NAME}}`, declared in `argsSchema` | Hardcoding the value into `argv` |
| Need a template usable in another project | `link_user_command_to_project` | Recreating the same template as a project command |
| Approving, rejecting, or revoking a template | A human, via the UI | Any MCP tool — none exists for a `pending` template, by design |
| Proposing from a card with `auto_approve_commands` (own `cardId` passed) | Template is approved immediately if the account can approve it — still propose `columnActionOnly: true` for anything irreversible | Passing `cardId` specifically to dodge human review of a sensitive template |
| Template can apply a real, irreversible change (real migration apply, destructive deploy step) | `columnActionOnly: true` — only invocable through a column action (`set_column_actions`) | Leaving it `false` and trusting approval alone to gate it |
