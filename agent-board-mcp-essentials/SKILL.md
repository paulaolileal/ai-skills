---
name: agent-board-mcp-essentials
description: This skill should be used at the start of (and throughout) a session running an Agent Board card, whenever Agent Board MCP tools are available. Covers using the already-known cardId/projectId directly, splitting an oversized task into subcards, registering human-only steps via add_manual_actions (and fixing/removing one with update_manual_action/remove_manual_action), routing infrastructure work to the dedicated "VPS" project instead of a manual action, posting a final summary via add_card_comment instead of writing it into instructions, and checking for an approved command template before running a repeated shell command. Triggers include starting work on a card, realizing a task is too big for one session, hitting a step only a human can do, noticing a step is actually infrastructure/server work, discovering a manual action you listed was wrong or unnecessary, finishing a card's work, or being about to run a migration/deploy/maintenance command.
---

# Agent Board MCP — Essentials

Baseline habits for any agent session that has Agent Board MCP tools available while executing a card. The opening message of a card session already states this card's `cardId` and `projectId` literally — this skill tells you what to do with them and with the rest of the Agent Board toolset, so each habit below doesn't have to be re-learned by trial and error.

## Use the `cardId`/`projectId` you already have — no lookup

The card session's opening instructions embed this card's `cardId` and its `projectId` as literal values. Pass them straight into every board tool call (`update_card`, `add_card_comment`, `add_manual_actions`, `create_card`, etc.) — never spend a turn calling `get_current_context` or reading an environment variable to "resolve" ids you were already given.

This isn't just an optimization: there is no shell-variable expansion available to resolve an id indirection. MCP tool calls are structured JSON, not a shell — a reminder that says "look up `$AGENT_BOARD_SESSION_ID`" would require first running a shell command to read the variable, then manually copying that value into the next tool call. That doesn't happen reliably in practice, so don't rely on it: treat the ids in the opening message as the source of truth for the whole session.

`get_current_context` still has a real use: a **resumed** session (reconnection after a runner restart, a card paused for a long time, resuming after hitting a usage limit) never receives a fresh opening message, so it's the only way such a session finds out about state that changed after it started — e.g. a command template approved after the conversation began. Use it there, not as a substitute for the ids you already have.

## Task too big for one session → split into subcards

If a card's scope turns out too large to finish in the current session, don't try to cram everything into one long instruction or keep expanding scope indefinitely. Use `create_card` to split the remaining work into subtask cards, chaining them with `prerequisiteCardId` when one genuinely depends on another finishing first.

See [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for the full mechanics of `create_card`/`update_card` fields (`prerequisiteCardId`, `priority`, `labels`, `packageName`, `planFirst`, `fileReferences`, `assignedUserId`) — in particular, never describe the dependency in `title`/`instructions` prose; the `prerequisiteCardId` field is what actually gates the card on the board.

## A human has to do something you can't → `add_manual_actions`, never just a final-message mention

Whenever part of the delivery requires a human to act — rotate a secret, approve something in a third-party dashboard, click through a manual step in an external console, delete a resource by hand, anything outside what your tools can reach — register each one with `add_manual_actions`.

Do this even if you also mention it in your final message. `add_manual_actions` is the only place the project's humans will **reliably** see a pending manual step: a card can be resumed, reviewed, or handed off long after your final message scrolled out of view, but the manual-actions list stays attached to the card itself.

If you worded an item wrong, or later realize it's unnecessary or a duplicate, fix it in place instead of leaving the bad item there: `update_manual_action(cardId, actionId, text)` edits its text (this preserves its `done`/`doneAt` state and position — deleting and re-adding would lose both), and `remove_manual_action(cardId, actionId)` deletes it entirely. Get `actionId` from the `manualActions` array `get_card`/`get_current_context` return. Never use `remove_manual_action` to mark a step as handled — checking an item off is a human action done in the UI, not something an agent tool does.

## The step is actually infrastructure/server work → a card on the "VPS" project, never `add_manual_actions`

Before registering something with `add_manual_actions`, check whether it's really infrastructure work — provisioning, DNS, opening a port, server/VPS configuration, anything that belongs to the server itself rather than to this project's codebase. That kind of work is not a manual step for a human to click through by hand; it's its own task that belongs on the dedicated "VPS" project board, where it can be picked up (by a human or another agent session) like any other card.

Call `list_projects`, find the project literally named "VPS", and `create_card` there describing the infra task — do not add it as a manual action on the current card, and do not do it yourself against a server you have no access to. If no project named "VPS" exists, fall back to `add_manual_actions` on the current card instead, so the step isn't lost.

## Before finishing → post a summary via `add_card_comment`, never inside `instructions`

Before ending the session, post a short comment on the card (`add_card_comment`) summarizing what was done — so the project's humans get visibility without having to open this terminal or replay the whole session transcript.

Never write that summary into `instructions` instead. `instructions` is the card's execution prompt (what the agent must DO), not a log of what happened — see [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for why mixing status/findings into `instructions` makes that information invisible to the board UI and to anyone reading the card after you.

## Finished your own card's work → post the summary and stop, never `move_card` on it

Once your work on the current card is done, posting the `add_card_comment` summary above is the end of your job — do not also call `move_card` to advance the very card whose session you are running. Moving a card past its current column is a human's call (board UI) or an automation rule's — never the executing agent's own decision, even when the move would technically succeed. Calling `move_card` on a *different* card (e.g. a subcard you created and are coordinating) is fine; it's only your own card that's off-limits.

## About to run a repeated shell command → check for an approved template first

Before running a shell command that's likely to recur (a migration, a deploy, a seed/maintenance script, anything you'd otherwise reach for `run_project_command`'s shell equivalent to do by hand) — or before proposing a brand-new command template — call `list_project_commands` and `list_user_commands` first. These list every command template already proposed or approved for this project (plus the project owner's personal catalog linked to it), without filtering out pending ones, specifically so you can avoid proposing a near-duplicate of something that already exists.

If an equivalent approved template already exists, invoke it with `run_project_command` instead of running the raw shell command yourself or creating a new template:

```json
list_project_commands({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> an approved "db-migrate" template already covers this

run_project_command({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "cardId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441",
  "templateName": "db-migrate",
  "args": { "target": "latest" }
})
```

Why this matters beyond avoiding duplicates: approved templates are how this project keeps secrets out of agent-visible text. A template's `argv` can reference `{{secret:NAME}}`/`{{secret_env:NAME}}` placeholders that only the runner resolves at execution time — the agent proposing or invoking the template never sees the secret value. Running the "equivalent" raw shell command yourself instead sidesteps that protection and typically means you'd need the secret value in plain text to do it. Only propose a new template (`create_project_command`/`create_user_command`) when no existing one covers the case, and expect it to need human approval before it's runnable via `run_project_command`.

See [`agent-board-custom-commands`](../agent-board-custom-commands/SKILL.md) for the full command-template workflow: invoking with `run_project_command`, the exact `{{arg:NAME}}`/`{{secret_env:NAME}}`/`{{secret:NAME}}` placeholder syntax, fixing an existing template with `update_project_command`/`update_user_command` instead of proposing a near-duplicate, and the project-command vs. user-command distinction.

## Quick reference

| Situation | Do this | Not this |
| --- | --- | --- |
| Need this card's/project's id | Use the id already in the opening message | Call `get_current_context` or read an env var to resolve it |
| Task too big for one session | `create_card` + `prerequisiteCardId` to chain subcards | One giant `instructions` trying to cover everything |
| A step only a human can do | `add_manual_actions` | Mentioning it only in the final chat message |
| A step is infrastructure/server work | `create_card` on the "VPS" project | `add_manual_actions` on the current card |
| A listed manual action is wrong/unneeded | `update_manual_action`/`remove_manual_action` | Leaving it there, or deleting + re-adding (loses done/position) |
| Work is done | `add_card_comment` with a short summary | Writing the summary into `instructions` |
| Your own card's work is done | Post the summary and stop | Calling `move_card` on your own card |
| About to run a recurring shell command | `list_project_commands`/`list_user_commands`, then `run_project_command` if one matches | Running the raw shell command, or proposing a near-duplicate template |
