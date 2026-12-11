---
name: agent-board-secrets
description: This skill should be used whenever Agent Board MCP's secret tools are available (`list_project_secrets`, `set_project_secret`, `propose_project_secret`, `revoke_project_secret`, `list_shared_secrets`, `set_shared_secret`, `revoke_shared_secret`, `link_shared_secret_to_project`, `unlink_shared_secret_from_project`). Covers never asking a human to paste a secret's value into chat/a card comment and never hardcoding one into code — always storing it via `set_project_secret` (local to one project) or `set_shared_secret` + `link_shared_secret_to_project` (owned by a user, linked across any number of their projects, revoking blocks instead of cascading); registering a secret that doesn't have a value yet via `propose_project_secret` — whenever the agent knows an integration needs a credential but doesn't have the value and shouldn't ask for it in text, not only when `start_live_preview` returns `missing_secrets` — open to any project member, unlike the admin-only `set_project_secret`, followed by `add_manual_actions` pointing a human at the Secrets tab instead of asking for the value in chat; treating a `list_project_secrets`/`list_shared_secrets` entry with `isPending` set to true as a secret that doesn't really exist yet (never resolved by `resolve_project_secrets`), not something already usable by a dev server/column action; checking `list_project_secrets`/`list_shared_secrets` before creating a new one to avoid a duplicate under a slightly different name; referencing a stored secret inside a custom command only via `{{secret_env:NAME}}`, never interpolated into the command text; and revoking/unlinking a secret with `revoke_project_secret`/`revoke_shared_secret`/`unlink_shared_secret_from_project` once it's no longer needed. Triggers include needing an API key/token/credential for a dev server preview, column action, or custom command; `start_live_preview` reporting a missing secret; realizing mid-task that an integration needs a credential whose value the agent doesn't have and shouldn't request in chat; seeing `isPending` set to true on a listed secret; a human mentioning or pasting a secret value in conversation; suspecting a secret might already exist under another name; or a secret/credential becoming obsolete.
---

# Agent Board — Secrets

Agent Board stores secret values encrypted (Supabase Vault) and resolves them **only inside the
runner**, right before it spawns a dev server preview (via `start_live_preview` — see
[`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md), there is no "revisao"
column anymore) or a column action (build/test/deploy/etc). No MCP tool — not
`list_project_secrets`, not even `set_project_secret` right after you set the value — ever returns
a secret's plaintext. The Claude Code CLI session itself (this session) never receives resolved
secrets automatically either; only those runner-controlled spawns do. That design only holds if
the agent never becomes a second place where the plaintext lives — which is the point of every
rule below.

## Never ask for it in chat, never hardcode it in code

Never ask a human to paste a secret's value into a chat message, a card comment, or anywhere else
in plain text, and never write a literal secret value into a file, env file, or commit. If a human
pastes a value into conversation anyway, store it immediately with `set_project_secret`/
`set_shared_secret` and treat the plaintext as sensitive for the rest of the session (don't echo
it back, don't write it to a scratch file) — the goal is for the vault to become the only place
it persists.

A secret's value belongs in the vault, referenced by name — never inline. The same discipline
applies when the secret is meant to be used inside a custom command: see
[`agent-board-custom-commands`](../agent-board-custom-commands/SKILL.md) — a template's `argv`
holds a `{{secret_env:NAME}}` placeholder, never the value itself.

## Before creating a secret → check it doesn't already exist

Before calling `set_project_secret` or `set_shared_secret`, call `list_project_secrets`
(combines local secrets and shared-secret links for that project) and `list_shared_secrets`
(your own personal catalog) to see whether an equivalent secret already exists, possibly under a
slightly different name. Both upsert by name, so creating one under a new name when one already
covers the case just leaves two secrets to keep in sync instead of one.

```json
list_project_secrets({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> already has a project-wide "DATABASE_URL" and a link to the shared "SSH_DEPLOY_KEY"

list_shared_secrets({})
// -> your personal catalog also has "SSH_DEPLOY_KEY" — link it instead of creating a near-duplicate
```

If what you find is close but under the wrong scope or name, prefer linking/relinking over
creating a parallel secret (see below) — `set_project_secret`/`set_shared_secret` only overwrite a
secret at the exact same `(project_id, repoId, name)` or `(owner, name)`, so a different name or
scope always creates a new row, not an update.

A local entry in `list_project_secrets` can come back with `isPending` set to true — that means someone
(possibly you, via `propose_project_secret`) registered the name but no human has filled in the
real value yet. Treat it as **not existing** for any practical purpose: `resolve_project_secrets`
never resolves a pending secret, so it won't show up in a dev server or column action no matter
how long you wait, and finding it in the list is not a green light to assume the integration is
ready to use. If the card you're working on depends on that value, say so explicitly (a card
comment or a manual action) instead of proceeding as if it were already set.

## Storing a secret → project-local vs. shared across projects

| | `set_project_secret` | `set_shared_secret` + `link_shared_secret_to_project` |
| --- | --- | --- |
| Belongs to | One project (optionally one monolith child repo via `repoId`) | You, independent of any project |
| Visible to | Any member of that project (metadata only, never the value) | Only you, until linked |
| Reuse across projects | Not directly — a separate secret per project | One secret, linked into as many of your projects as needed |
| Rotating the value | Updates only that project | Updates every project it's linked to, immediately |
| Removing it | `revoke_project_secret` deletes it unconditionally | `revoke_shared_secret` **refuses** while any project is still linked — `unlink_shared_secret_from_project` first |
| Who can do it | A project admin | You (owner of the shared secret); linking also requires being admin of the target project |

Use `set_project_secret` for a value that only ever makes sense for one project. Use
`set_shared_secret` + `link_shared_secret_to_project` for a value you reuse across several of your
own projects (e.g. a personal SSH deploy key, a shared API key) — rotating it once then updates
every linked project, instead of having to repeat `set_project_secret` in each one.

```json
set_project_secret({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "name": "DATABASE_URL",
  "value": "postgres://...",
  "description": "Staging DB used by the dev server preview"
})
```

```json
set_shared_secret({
  "name": "SSH_DEPLOY_KEY",
  "value": "-----BEGIN OPENSSH PRIVATE KEY-----...",
  "description": "Personal deploy key, reused across every project I maintain"
})

link_shared_secret_to_project({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "sharedSecretId": "a1b2c3d4-...",
  "localName": "SSH_DEPLOY_KEY"
})
```

`localName` lets the same shared secret appear under a different name in a given project (e.g. a
shared `SHARED_DB_URL` linked in as `DATABASE_URL`); omit it to keep the shared secret's own name.
Either way, linking fails if that name already exists at the project level (a local secret or
another link) — rename or reuse the existing one instead of fighting the collision.

### Scope fallback (project-local secrets only)

A project-wide secret (no `repoId`) is overridden, by name, by a child-repo-scoped secret of the
same name (`repoId` set) — not replaced wholesale. A monolith typically shares most secrets across
children (e.g. a common `SSH_DEPLOY_KEY`) and overrides just one or two per child (e.g. a
per-service `DATABASE_URL`). A linked shared secret sits at the project-wide level for this
purpose too, so a repo-scoped local secret of the same name still wins over it.

## Using a secret inside a custom command → `{{secret_env:NAME}}`, never the value

A stored secret becomes usable inside a custom-command `argv` through the `{{secret_env:NAME}}`
placeholder (preferred — delivered to the child process only as an env var, never in `argv`) or
`{{secret:NAME}}` (only when the value genuinely must be a literal CLI argument). Both are resolved
by the runner at execution time, never by you — see
[`agent-board-custom-commands`](../agent-board-custom-commands/SKILL.md) for the full placeholder
syntax, the mandatory `"--"` separator before a value that could start with `-`, and why this is
the only sanctioned way to let a shell command touch a secret's value.

Never build the equivalent command yourself with the plaintext typed inline, even if you happen to
know the value from earlier in the conversation — that defeats the entire reason this placeholder
exists.

## A secret you know is needed but don't have the value for → `propose_project_secret`, never the value in chat

Whenever you (the agent) determine that some integration needs a credential — a card asks you to
wire up a third-party API, a dev server fails without some env var, `start_live_preview`'s
`requiredSecrets` names one that doesn't exist in the vault yet — but you don't have the actual
value and must not ask a human for it in chat (reinforcing the "never ask for it in chat" rule
above with a concrete alternative), the thing to do instead is:

```json
propose_project_secret({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "name": "STRIPE_SECRET_KEY",
  "description": "Needed to call the Stripe API from the new checkout integration"
})
```

followed by:

```json
add_manual_actions({
  "cardId": "bb8477c2-6ad5-4005-b23e-776219c4a0e8",
  "actions": [{
    "description": "Fill in the real value of STRIPE_SECRET_KEY in the project's Secrets tab"
  }]
})
```

This is **not** `set_project_secret`: you're registering that the secret must exist — the row is
created with an empty placeholder value and `isPending` set to true — not supplying a value. Unlike
`set_project_secret`/`set_shared_secret`, `propose_project_secret` only checks project membership,
not admin — proposing a *name* exposes nothing sensitive, so any agent/member of the project can
call it; only setting the real value stays admin-only.

`start_live_preview` returning `{ "status": "missing_secrets", "names": [...] }` (see
[`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md) for the full flow) is one
trigger for this, not the only one — treat it the same way whenever you independently realize a
secret is needed before you have a reason to call `start_live_preview` at all.

`resolve_project_secrets` never hands a pending secret's (empty) value to anything, so a dev
server/column action never starts with a blank env var in its place — it behaves as if the secret
didn't exist. Once a human sets the real value through the Secrets tab (`set_project_secret` under
the hood), the pending state clears on its own; no separate checkbox or unlock step exists.

## Where secrets are deliberately NOT available

Only a handful of call sites ever receive resolved secret values: a `start_live_preview` dev
server spawn and a column action ("before"/"after"). The Claude Code CLI session running this card
never receives secrets automatically, by design — if a task needs a secret for something beyond
those spawns (e.g. running a migration yourself), the fix is a dedicated column action (or an
approved custom command via `{{secret_env:NAME}}`/`{{secret:NAME}}`), not a way to read the vault
directly — no such tool exists.

## Removing a secret → revoke or unlink, matched to its kind

- `revoke_project_secret` deletes a project-local secret unconditionally (metadata and encrypted
  value) — anything still relying on it (dev server, column action) fails on its next run until a
  new value is set.
- `revoke_shared_secret` deletes a secret from your personal catalog, but **refuses** if it's still
  linked to any project (the error names them) — call `unlink_shared_secret_from_project` for each
  link first. This is deliberate: a shared secret can be relied on by several projects at once, so
  an unconditional delete could silently break ones you forgot about.
- `unlink_shared_secret_from_project` removes one project's binding without touching the shared
  secret itself or any other project's link to it. Only the shared secret's owner can unlink it —
  not just any admin of that project.

```json
list_shared_secrets({})
// -> "SSH_DEPLOY_KEY" is still linked to 3 projects

revoke_shared_secret({ "sharedSecretId": "a1b2c3d4-..." })
// -> fails: still linked to "project-a", "project-b", "project-c"

unlink_shared_secret_from_project({ "linkId": "..." }) // once per linked project
revoke_shared_secret({ "sharedSecretId": "a1b2c3d4-..." }) // now succeeds
```

## Naming convention

Secret names follow env-var style: `^[A-Z][A-Z0-9_]*$` — uppercase letters, digits, underscore,
starting with a letter (e.g. `DATABASE_URL`, `SSH_DEPLOY_KEY`). Both `set_project_secret` and
`set_shared_secret` validate this; a name that doesn't match is rejected before anything is
written.

## Quick reference

| Situation | Do this | Not this |
| --- | --- | --- |
| Need a secret's value for something | Ask the runner to resolve it via a dev server preview/column action/approved command | Asking a human to paste it, or looking for an MCP tool that returns it (none exists) |
| About to create a secret | `list_project_secrets`/`list_shared_secrets` first | Creating one under a slightly different name than an existing one |
| I need a secret whose value I don't have/shouldn't ask for | `propose_project_secret` + `add_manual_actions` pointing at the Secrets tab | Guessing a value, or asking for the real value in chat |
| `start_live_preview` returns `missing_secrets` | Same as above, per missing name | Guessing a value, or asking for the real value in chat |
| A listed secret has `isPending` set to true | Treat it as not existing yet; flag it if the current card depends on it | Assuming it's already usable by a dev server/column action |
| Secret only matters for one project | `set_project_secret` | `set_shared_secret` for something that will never be reused |
| Secret reused across several of your projects | `set_shared_secret` + `link_shared_secret_to_project` | Repeating `set_project_secret` with the same value in each project |
| Secret needed inside a custom command | `{{secret_env:NAME}}` in `argv` (or `{{secret:NAME}}` if it must be a literal arg) | Typing the plaintext value into `argv` yourself |
| Project-local secret no longer needed | `revoke_project_secret` | Leaving a stale secret around "just in case" |
| Shared secret no longer needed anywhere | `unlink_shared_secret_from_project` for each link, then `revoke_shared_secret` | Calling `revoke_shared_secret` directly (it refuses while linked) |
| One project no longer needs a shared secret, others still do | `unlink_shared_secret_from_project` for just that project | `revoke_shared_secret` (would also break the others — and refuses anyway) |
