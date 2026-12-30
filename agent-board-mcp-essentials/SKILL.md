---
name: agent-board-mcp-essentials
description: This skill should be used at the start of (and throughout) any session with Agent Board MCP tools available — a card session or a standalone ad-hoc terminal. Covers the card lifecycle (ids, worktree isolation, splitting or delegating work, prerequisites and post-development manual actions, the project environment (mise.toml), execution permissions, card moves, live previews, and ending a turn with a completion or help request and a closing comment), command templates and migrations, the limits of a card-less terminal, and Project Groups. Triggers include starting or resuming such a session, needing another project or the user, adding or installing a language, tool or system package, finishing work, and running a recurring or migration command.
---

# Agent Board MCP — Essentials

Baseline habits for any agent session that has Agent Board MCP tools available, whether it's executing a card or running in a standalone ad-hoc terminal. The opening message of a card session already states this card's `cardId` and `projectId` literally (an ad-hoc terminal's gives it only `projectId`) — this skill tells you what to do with them and with the rest of the Agent Board toolset, so each habit below doesn't have to be re-learned by trial and error.

## Project has `worktree_mode` on → the session is already isolated, no action needed

When the project behind a card has `worktree_mode` enabled, the Claude Code session running that card is born isolated inside `.claude/worktrees/card-<id>` — the CLI decides this before your first turn, not you. There is nothing to do to "enter" the isolation: don't try to discover or navigate to that path yourself, and don't gate any part of your work on first finding it. This holds for every card session in such a project regardless of whether it ever calls `start_live_preview` or runs/proposes a command (see that section below for the worktree-specific install-dependencies note that applies once you do call `start_live_preview`).

Your commits only reach the shared base after the card moves to "Aguardando deploy" (or straight to "fim"): the runner merges the worktree's branch into the base on its own (sync + fast-forward), falling back to your own session to resolve a real conflict when one comes up (see the next section for what happens when the project checkout itself is dirty). Until that move happens, your commits exist only on the `worktree-card-<id>` branch — that's the expected state, not a sign that anything failed to "publish" or got lost. A card that names this one as `prerequisiteCardId` waits for that merge too.

Never deliberately write outside your own worktree. Claude Code's isolation blocks `Write`/`Edit` against the main checkout (`repoPath`), but it does **not** block a shell redirect that targets it (`echo ... > ../other-path/file`) — that gap exists because the boundary is a convention you're expected to respect, not a technical barrier enforcing it. Treat anything outside your own worktree as off-limits no matter which tool would technically let you reach it.

## Dirty checkout and other failures → separate resolution sessions

Before a sync, a card merge or "Publicar", if the project's main checkout is dirty, has a merge or rebase in progress, or sits on another branch, the runner opens a resolution session to recover it. That session commits what is complete, moves incomplete work to a separate branch with a backlog card, never uses `git stash` or pushes, and ends each commit message with the trailer `Checkout-Cleanup: true`. So commits carrying that trailer, and such cards or branches, are expected — don't revert them or treat them as foreign work. The recovery is the runner's job: a card session still keeps to its own worktree.

A resolution session is a card-less project session opened for one problem, apart from the sessions the user works in: a dirty checkout, a sync conflict, a merge failure, or the board's "Resolver" button on a failed action. If your opening instructions hand you such a problem, they take precedence over the card-less terminal rule below about not editing or committing directly.

## Use the `cardId`/`projectId` you already have — no lookup

The card session's opening instructions embed this card's `cardId` and its `projectId` as literal values. Pass them straight into every board tool call (`update_card`, `add_card_comment`, `add_manual_actions`, `create_card`, etc.) — never spend a turn calling `get_current_context` or reading an environment variable to "resolve" ids you were already given.

This isn't just an optimization: there is no shell-variable expansion available to resolve an id indirection. MCP tool calls are structured JSON, not a shell — a reminder that says "look up `$AGENT_BOARD_SESSION_ID`" would require first running a shell command to read the variable, then manually copying that value into the next tool call. That doesn't happen reliably in practice, so don't rely on it: treat the ids in the opening message as the source of truth for the whole session.

`get_current_context` still has a real use: a **resumed** session (reconnection after a runner restart, a card paused for a long time, resuming after hitting a usage limit) normally gets no new opening message, so that tool is how it finds out about state that changed after it started — e.g. a command template approved after the conversation began. The one exception is a conversation that never received the card's instructions (it holds only the session name): the runner delivers them on resume, and you work from them as from any opening message. Use `get_current_context` for state that changed, not as a substitute for the ids you already have.

A **standalone ad-hoc terminal** (a project session, opened with the board's "Claude" button or its "+", not a card session) is a different case again: its opening system prompt gives it this project's `projectId`, but there is genuinely **no `cardId` at all** — it isn't running any card. Don't guess or invent one. When you need to act on a specific card from a session like this, call `list_cards` to find that card's `cardId` first, then pass it explicitly to whichever tool needs a target card — see the next section.

## Standalone ad-hoc terminal + the task touches code → suggest `create_card`, don't edit directly

A card-less session has no path to actually ship a code change: the "Publicar" button in the UI only enables once there's a card sitting in the "Aguardando deploy" column, and `runDeploy` aborts without pushing anything when that column is empty — there's simply no card for the deploy flow to carry. Editing files directly from a standalone ad-hoc terminal therefore produces a change that no card carries through that flow; it sits uncommitted in the project checkout until the runner's cleanup session (see "Dirty checkout and other failures" above) has to deal with it.

So when the task you're given in a card-less ad-hoc terminal would involve changing code in the repository, don't make that edit directly there. Call `create_card` instead, describing the change in its `instructions`, so the work gets a real card and goes through the normal column flow (review → "Aguardando deploy" → publish) like any other change. This is the same limitation the runner's own opening message for ad-hoc terminals already warns about (`apps/runner/src/mcpContextNote.ts`, `buildInstructionsWithMcpContext`) — this skill just makes the expected agent behavior explicit. Reserve direct edits in a card-less session for things that don't need to ship through that flow at all — read-only investigation, or board operations via the MCP tools themselves (comments, labels, manual actions, etc.), not source changes.

## `cardId` in card tools is always an explicit target, never "the current session"

In `update_card`, `move_card`, `add_card_comment`, `list_card_comments`, `add_manual_actions`, `update_manual_action`/`remove_manual_action`, `apply_prompt_preset`, `set_card_priority`, `add_card_label`/`remove_card_label`, `set_card_package`, `publish_prototype`, and `list_sessions_for_card`, `cardId` is always the explicit target of the operation — which card to affect — never an implicit resolution of "whatever card this session happens to be running". That distinction matters beyond the session that's currently executing a card: **any** session with Agent Board MCP tools available can call these tools against **any** card in the project, whether or not that session is itself running a card. All it needs is the target's `cardId` — its own card's id if it's acting on itself, or whatever `list_cards` returns when the target is a different card.

Don't assume these tools require being "inside" a card session to work. A plain terminal with the MCP tools available — not tied to any card — can look up a card via `list_cards` and then call `update_card`/`add_card_comment`/`move_card`/etc. on it exactly as a card session would. One limit applies to every agent session, with or without a card: it can't take a card out of "desenvolvimento" (see "Moving cards" below).

## Execution permissions → what you may do without a human

Each card grants its agent any subset of four permissions: none is assisted, all four is autonomous, a partial set is hybrid. The opening message states the relevant ones under "Permissões de execução deste card:", and a human can change them while the session runs (you're told when the first two change).

| Permission | Effect |
| --- | --- |
| `decide_without_asking` | Nobody answers questions: `AskUserQuestion` is denied and a turn can't end waiting for a reply. You also never turn to the user for a decision or help (see below). |
| `skip_plan_approval` | Even with `planFirst`, don't enter Plan Mode: post the plan as a card comment and implement. |
| `auto_approve_commands` | A command template you propose with this card's `cardId` is approved on the spot, if the account may approve it. |
| `move_to_deploy` | The runner moves the card to "deploy" after verifying its completion. |

With `skip_plan_approval`, record the decisions you took without a human under "Decisões autônomas" as well. Prototype review (the user's answer in the session, see [`agent-board-prototype-flow`](../agent-board-prototype-flow/SKILL.md)), manual actions, push and publishing are never yours under any combination; a schedule a human saved can still publish your work with no further click (next section). You can't change a card's permissions, and a card you create never gets more than yours (`executionPermissions` in [`agent-board-using-card`](../agent-board-using-card/SKILL.md)).

### With `decide_without_asking` → never ask the user for a decision or help

The user turned this mode on so the card finishes without them, and the server refuses `request_user_help` on such a card. This overrides any other guidance, in this skill or another, that says to ask the user:

- Never call `request_user_help`, whatever the reason.
- Pick the best option yourself, keep going, and record each decision and its reason in a card comment under "Decisões autônomas".
- If part of the work is really impossible (e.g. a missing access), deliver everything else, and say what was left out and why both in a card comment and in `request_card_completion`.
- Don't use `add_manual_actions` to ask for a decision or for help. It still holds a concrete step only a human can perform (see below).

Deciding alone doesn't widen what you're authorized to do: an action that needs an approval you don't have, such as applying a migration for real, stays undone and is reported as left out.

## Reaching "deploy" can publish with no click → complete only what is safe to ship

A human can set "Programar deploy" on the "Aguardando deploy" column: the runner then publishes on its own, either as soon as the column is ready (cards merged, the column's "before" actions passed) or at a set time, for the next deploy only or every one. So a card that reaches "deploy" — moved by the runner under `move_to_deploy`, by a human, a rule or your `move_card` on another card — may go live without anyone looking at it again. Saving the schedule was the human's authorization; it gives you no new one, and you never push or publish yourself.

Only the web configures it. `get_project` shows `deploySchedule` (null = off), but a human can turn it on at any time, so work as if it were on:

- Declare completion only for work that can go live as it is. Check beforehand whatever you would have left for a review before publishing, including a migration's dry run, since the column's "after" action may apply it unattended.
- A manual action doesn't hold a publication. If production would break without a human step first (e.g. a secret's real value or a third-party setting), make the change tolerate its absence (safe fallback, feature off by default). If it can't, don't declare completion: call `request_user_help` saying what has to happen before the card is published (with `decide_without_asking`, leave that part out and report it).
- The publication takes the whole column. The schedule's "only if the package is complete" option (on by default, can be unchecked) holds it while a card of a package in the column is in "backlog" or "desenvolvimento". It only sees cards that already exist and carry that package: create every card of a delivery up front with the same `packageName`.

## Task too big for one session → split into subcards

If a card's scope turns out too large to finish in the current session, don't try to cram everything into one long instruction or keep expanding scope indefinitely. Use `create_card` to split the remaining work into subtask cards, chaining them with `prerequisiteCardId` when one genuinely depends on another finishing first. A chained subcard starts only after its prerequisite reaches "deploy"/"fim" with its branch merged into the base, so it stays queued while the prerequisite sits in "desenvolvimento" — that's expected (conditions in [`agent-board-using-card`](../agent-board-using-card/SKILL.md)). After creating a queue of subcards, put them in execution order with `reorder_backlog_cards(projectId, cardIds)`, listing only the cards you created so they don't jump ahead of the human's priorities.

Subcards that together make up one delivery share a `packageName`. A package is published as a whole, so plan them so that none needs an earlier one already published — see "A package is published as a whole" in [`agent-board-using-card`](../agent-board-using-card/SKILL.md).

See [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for the full mechanics of `create_card`/`update_card` fields (`prerequisiteCardId`, `priority`, `labels`, `packageName`, `planFirst`, `fileReferences`, `assignedUserId`, `executionPermissions`) — in particular, never describe the dependency in `title`/`instructions` prose; the `prerequisiteCardId` field is what actually gates the card on the board.

## A step a human takes after development → `add_manual_actions`; anything else is not a manual action

A manual action ("ação manual") is only a step a human takes **after** the development is finished, e.g. installing and testing a package built by CI, or approving something in a third-party console. Register it while the card is in "desenvolvimento". A pending item doesn't stop completion or the move to "deploy"; it only keeps the card out of "fim". A publication, clicked or scheduled, still takes the card, which then stays in "deploy" until a human checks the items off and moves it.

Before registering anything with `add_manual_actions`, run this test: could any agent perform this step with its own tools/access — you yourself, later, once something clears; or an agent on a different project? If yes, it is **not** a manual action, no matter how inconvenient it is for you to do it right now in this session:

- It belongs on *this* project, for whichever agent picks the work up next → `create_card`, with `prerequisiteCardId` when it genuinely has to wait (see the subcards section above).
- It belongs to a *different* project you're also a member of (infra, a bug/missing feature in a tool you depend on) → `request_card_in_project` (see its own section below).

**A prerequisite is not a manual action.** When something must happen before part of the work can be done, split the card: the earlier part, which you deliver yourself (normally the current card), and a later card for the rest, created with `create_card` and `prerequisiteCardId` pointing at the earlier one. Add `prerequisiteRequiresDeploy: true` when the later part needs the earlier one published or its manual actions done, since it then waits for "fim". When what has to happen first is a human step that can only be done once the earlier part is finished, register it as a manual action on that earlier card. If the current work can't go on at all without the user (a decision, an access, a secret's value), that is `request_user_help` (see "Declare how the turn ends").

Reserve `add_manual_actions` strictly for a post-development step that depends on a human's own identity, authority, or offline access that no agent credential can substitute for — e.g. typing into the vault the real value of a secret that only the published system needs (`propose_project_secret` only flags the name; a human/admin must call `set_project_secret` with the real value — see [`agent-board-secrets`](../agent-board-secrets/SKILL.md)), clicking "approve" inside a third-party console tied to the human's own account, a judgment call outside your authorization (not on a card with `decide_without_asking`), or flipping a feature flag only a human can reach. "An agent could do this, just not me, not now" is a reason to open a follow-up card, never grounds for a manual action.

Never register pushing the branch (`git push`) as a manual action, even when your own policy forbids you from pushing yourself — `add_manual_actions`'s own tool description excludes it explicitly. Push is the standing step a human takes at review/merge time for every card, not something specific to this delivery for the checklist to track; listing it only keeps the card out of "fim" for no reason.

If your card belongs to a package with cards still short of "deploy"/"fim", don't register publishing or deploying as a step, even to test something: publishing part of a package can break production.

Once you've confirmed a step really is a manual action, register it with `add_manual_actions`. Do this even if you also mention it in your final message. `add_manual_actions` is the only place the project's humans will **reliably** see a pending manual step: a card can be resumed, reviewed, or handed off long after your final message scrolled out of view, but the manual-actions list stays attached to the card itself.

If you worded an item wrong, or later realize it's unnecessary, a duplicate, or actually delegable (see the test above), fix it in place instead of leaving the bad item there: `update_manual_action(cardId, actionId, text)` edits its text (this preserves its `done`/`doneAt` state and position — deleting and re-adding would lose both), and `remove_manual_action(cardId, actionId)` deletes it entirely. Get `actionId` from the `manualActions` array `get_card`/`get_current_context` return. Never use `remove_manual_action` to mark a step as handled — checking an item off is a human action done in the UI, not something an agent tool does.

## Need another of your own projects to act → `request_card_in_project`, never `add_manual_actions` or the public ingestion endpoint

When the real next step isn't something you or a human on *this* project can do, but something a **different project of the same user** needs to do — provisioning/DNS/opening a port on an infra project, or reporting a bug/missing feature in some tool you yourself rely on (the Agent Board ecosystem included) — don't register it as `add_manual_actions` (that tool is for a human acting on *this* card, not for routing work to another project) and don't reach for the public ingestion endpoint (`POST /api/public/report` — that one is for third-party products authenticated by a project API key, not for a project talking to another project of its own owner). Call `request_card_in_project(projectId, targetProjectId, title, description, labelName?, priority?, prerequisiteCardId?, prerequisiteRequiresDeploy?, callerCardId?)` instead — `projectId` is your own project's id (the one making the request), not the target's.

The tool runs inside your own RLS-scoped session, so it can only succeed against a project the same user is also a member of — there's no separate permission table to configure. `description` is free text; it becomes the created card's **initial comment**, never its instructions — the tool has no `instructions` field at all, so don't try to pass one. Pass your own card's id as `callerCardId` (same convention `create_card` already uses) so the new card's provenance links back to you. The created card lands in `backlog` with `pendingPromptReview: true` and the fixed label `requested-by-project`, exactly like any other card awaiting triage.

Pass `prerequisiteCardId` (a card of your own project, normally your own `cardId`) only when the requested work **can't be done before that card runs** — e.g. the other project has to consume something this card creates. Leave it out when the request must be done first or is independent; a needless dependency just holds the other project's queue. Add `prerequisiteRequiresDeploy: true` when the work needs your card's effect already published, not only merged; it is rejected without `prerequisiteCardId`. How the wait behaves across projects is in [`agent-board-using-card`](../agent-board-using-card/SKILL.md). If the tool has no `prerequisiteCardId` parameter, the deployment predates it: state in `description` what has to happen first, so the human triaging the card can hold it.

**`create_card` enforces this on the server, not just as a documented convention**: when you pass your own `callerCardId` to `create_card` (i.e. you're calling it from inside a card session, not a standalone ad-hoc terminal), the server resolves that card's own project and **rejects the call** if the `projectId` you passed doesn't match it — the error message points at `request_card_in_project` as the correct path. There's no way around this by writing fuller `instructions` of your own: a card session can never create a card directly in a different project, full stop. Always pass your own `cardId` as `create_card`'s `callerCardId` when calling it from a card session, both for this check and so `cancel_card` can later verify you created the card yourself — omitting it would (incorrectly) make the call look like it came from a card-less ad-hoc terminal, which is the one case still allowed to target any project it's a member of (it has no "own project" to pin the new card to).

## Added a language, tool or system package → update `mise.toml` in the same commit

`mise.toml` is the project's environment declaration (`[tools]`, `[bootstrap.packages]` and the `bootstrap` task, for verification or extra setup), and a containerized runner installs from it before a card session starts. The runner ignores other version files (`.tool-versions`, `mise.local.toml`). Something you installed only in your own session is missing for the next one, so when your change adds a language, a tool or a system package the project needs, declare it in `mise.toml` in that same commit. Library dependencies stay in the stack's own manifest (`package.json` and the like).

The declaration is all the provisioning a dependency needs: don't install it by hand on the runner (`apt-get`, `rustup`, a download script — lost when the container is recreated), and don't open an infra card or a manual action for it, even if other instructions send server setup to an infra project. To use it in the current session, run `echo $AGENT_BOARD_AUTO_PROVISION`:

- `1` (the runner's container) and the project has a `mise.toml` → after editing it, install from it at your worktree root:
  ```bash
  MISE_OVERRIDE_CONFIG_FILENAMES=mise.toml MISE_TRUSTED_CONFIG_PATHS="$PWD" mise bootstrap --yes --update --only packages,tools,task
  ```
- anything else → install nothing, and report what you couldn't test in the completion's `tested` field.

The runner reads the project's main checkout, not your worktree, so your addition reaches its own installs only after your card's branch is merged. Check it before committing: run the command above where the rule allows it, otherwise confirm that the tool and package names and versions exist. Once a broken declaration is merged, new card sessions of the project don't start on a containerized runner, including one meant to fix it: the card shows "Precisa de você" with a reason starting with `Ambiente do runner:`.

In a project with more than one member, a declaration changed by anyone other than the runner's owner isn't installed until the owner approves it. That approval is the owner's to give, so don't look for a way around it.

For a project without a `mise.toml`, the runner opens the backlog card "Gerar a declaração de ambiente (mise.toml)", once per project. Unless that is your card, leave creating the file to it and don't open a duplicate; name what you added in a card comment. A cancelled or deleted generation card isn't reopened automatically — a human can request it again with the environment panel's "Gerar declaração" button.

## Before finishing → leave `git status` clean

End the card's work with nothing left uncommitted in the worktree. The runner doesn't merge a worktree that has uncommitted files into the base branch, and "Publicar" sends nothing while any card is still pending — so one leftover file holds back your own delivery, the cards that depend on it, and everything else waiting to be published.

Run `git status` as the last repository step and resolve every entry it lists:

- Part of the delivery (source, tests, docs, changelog, or a change to the project's `CLAUDE.md`, even one you didn't make) → commit it.
- A temporary artifact your own work produced (scratch scripts, logs, dumps, screenshots, build output) → delete it, or add it to `.gitignore` and commit that when the project will keep regenerating it.
- A file you didn't create and can't place → don't delete it; say what it is in a card comment so a human can decide.

## Before finishing → comment only what the completion report doesn't hold, never inside `instructions`

The per-requirement report of what was done and how it was tested goes only in `request_card_completion` (see below). The card shows it under "Conclusão", so a comment repeating it makes the user read the same thing twice.

Post a closing comment (`add_card_comment`) only for what doesn't fit that report: decisions taken and why, problems or findings, pending items. With nothing of that kind, post none. "Conclusão" disappears when the card returns to "desenvolvimento" or gets a new commit, while comments stay in the history, so an important decision goes in a comment even if a requirement's `done` already mentions it.

Comments that something else asks for, such as "Decisões autônomas", a published plan or another skill's final report, are still posted. Without a completion report (no card session, or the tool isn't available), the closing comment summarizes what was done and tested.

Never write any of this into `instructions` instead. `instructions` is the card's execution prompt (what the agent must DO), not a log of what happened — see [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for why mixing status/findings into `instructions` makes that information invisible to the board UI and to anyone reading the card after you.

## Finished a significant chunk of work → `start_live_preview`, and `stop_live_preview` before ending the session

A preview runs only when you start it — moving a card spins nothing up. Once you've finished a significant, demoable part of the work (not necessarily the whole card), start your own preview with `start_live_preview(cardId, command, label?, requiredSecrets?)` so a human (or you, on the next turn) can actually see it running, instead of only describing the change in words.

You decide `command` yourself, every time, by reading the project (`package.json` scripts, README, existing CI config) — never assume a project-level default exists or is required. Pass `requiredSecrets` with the names of any env vars the dev server needs, decided the same way (grep for `process.env.X`/`import.meta.env.X`, check `.env.example`):

```json
start_live_preview({
  "cardId": "4fc2c8ea-7d4e-4c92-8751-c69bccab3418",
  "command": "npm run dev",
  "label": "web preview",
  "requiredSecrets": ["DATABASE_URL"]
})
```

If the project has `worktree_mode` on, `start_live_preview` runs the command isolated inside this card's own worktree (`.claude/worktrees/card-<id>`) rather than the shared `repoPath` — a clean git checkout with no `node_modules`. If that worktree is new, installing dependencies there (`npm ci`/equivalent) before the first `start_live_preview` call is your own responsibility, exactly as it would be in any fresh checkout; nothing does this for you automatically.

If the response is `{ "status": "missing_secrets", "names": [...] }`, don't retry the call with a workaround and don't ask for the value in chat: call `propose_project_secret(projectId, name)` for each missing name (this only registers that the secret must exist, with no value yet), then `request_user_help` asking a human to fill in the real value from the project's Secrets tab — see [`agent-board-secrets`](../agent-board-secrets/SKILL.md) for why the value itself must never travel through chat or a card comment. The preview is needed during development, so this isn't a manual action. Once the human fills it in, call `start_live_preview` again. With `decide_without_asking`, go on without the preview and report it as left out.

Call `stop_live_preview(cardId)` before ending the session instead of leaving the dev server/tunnel running — the preview is yours to clean up. Moving the card to "deploy"/"fim" or the session itself ending also tears the preview down as a safety net, but that's a fallback, not a substitute for explicitly stopping it yourself once you're done looking at it.

## Finished your own card's work → closing comment if needed, completion request, stop

Once your work on the current card is done and committed, post the closing comment if there's something for it (section above), declare completion (next section) and stop.

## Declare how the turn ends → `request_card_completion` or `request_user_help`

The runner expects a card session to say whether it finished; if a turn ends with neither declaration, it asks once. The exception is a turn stopped after `publish_prototype` to wait for the user's review, which takes neither ([`agent-board-prototype-flow`](../agent-board-prototype-flow/SKILL.md)). Both tools work only while the card is in "desenvolvimento". If they aren't in your tool list, the Agent Board deployment doesn't have them yet: post the closing comment and stop.

**Finished** → commit everything, then `request_card_completion(cardId, requirements)`, listing every requirement of the card:

```json
request_card_completion({
  "cardId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441",
  "requirements": [
    { "requirement": "Reject an empty cart at checkout", "done": "Added a guard in the checkout handler", "tested": "New unit test; UI not exercised" }
  ]
})
```

Report `done` and `tested` as they really are; when something wasn't tested, say so.

On a card of a package, finishing doesn't call for publishing: while other cards of it are short of "deploy"/"fim", don't ask for a publish or deploy in chat, a comment or `request_user_help`. Test without publishing, and record what can only be checked in production as not tested.

The call only marks completion as "solicitada". After your turn ends, the runner requires a clean worktree, a new commit, and the deploy column's "before" commands passing in your worktree. It then records "verificada" or "rejeitada".

- **Rejected**: a message starting with `[Agent Board]` lists the failures. Fix them, commit and call again. If the fix depends on the user, call `request_user_help`; with `decide_without_asking`, fix what you can, say in a comment what depends on the user, and call `request_card_completion` again. After 3 rejected attempts the runner stops sending them back: the card stays in "desenvolvimento" with a comment until the user asks for an adjustment.
- After a later commit or a new request from the user, the previous declaration is cleared: call it again when done.
- A task that produced no commit stays "solicitada" for the user to close. Don't create a filler commit to get it verified.

**Can't proceed without the user** → `request_user_help(cardId, projectId, reason)`, with a `reason` in Brazilian Portuguese that says what you need. It shows on the card and is posted as a comment, so don't post it again. A step a human takes after development is finished goes in `add_manual_actions` instead. With `decide_without_asking` this path doesn't exist: end with `request_card_completion`, stating what was left out (see "Execution permissions").

## Moving cards

Never call `move_card` on the card whose session you are running. Its next column is decided by the runner (to "deploy", when the card grants `move_to_deploy` and the completion is `verified`), a human or an automation rule.

The server also limits what an agent can take out of "desenvolvimento", for **any** card: `move_card`, `archive_card`, `cancel_card` (when it would archive) and a `move_card` action run through `run_automation_rule` are refused unless that card grants `move_to_deploy`, the target is "deploy" and its completion is `verified`. When refused, leave the card where it is and say so in a comment; don't look for another route. Moves of a different card that doesn't leave "desenvolvimento" (e.g. a backlog subcard you are coordinating) are fine.

## About to run a repeated shell command → check for an approved template first

Before running a shell command that's likely to recur (a migration, a deploy, a seed/maintenance script, anything you'd otherwise reach for `run_project_command`'s shell equivalent to do by hand) — or before proposing a brand-new command template — call `list_project_commands` and `list_user_commands` first. These list every command template already proposed or approved for this project (plus the project owner's personal catalog linked to it), without filtering out pending ones, specifically so you can avoid proposing a near-duplicate of something that already exists.

If an equivalent approved template already exists, invoke it with `run_project_command` instead of running the raw shell command yourself or creating a new template. `cardId` is **optional**: pass it when you have one, to run the command against that card's own runner; from a card-less session (e.g. a standalone ad-hoc terminal), omit it — your preferred runner for the project is used, else your default runner (falling back to the project's only registered runner if neither applies, or a clear error if that's still ambiguous or there's no runner at all):

```json
list_project_commands({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> an approved "deploy-staging" template already covers this

run_project_command({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "cardId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441", // optional — omit it from a card-less session
  "templateName": "deploy-staging",
  "args": { "env": "staging" }
})
```

Why this matters beyond avoiding duplicates: approved templates are how this project keeps secrets out of agent-visible text. A template's `argv` can reference `{{secret:NAME}}`/`{{secret_env:NAME}}` placeholders that only the runner resolves at execution time — the agent proposing or invoking the template never sees the secret value. Running the "equivalent" raw shell command yourself instead sidesteps that protection and typically means you'd need the secret value in plain text to do it. Only propose a new template (`create_project_command`/`create_user_command`) when no existing one covers the case.

A proposed template is born `pending` by default. If you pass this card's `cardId` into `create_project_command`/`create_user_command` and the card grants `auto_approve_commands`, the server approves it immediately, provided the account may approve it (a project template needs a project admin). Don't pass `cardId` *in order to* skip human review of a sensitive template. For any template that can apply a real, irreversible change (a migration's real apply, a destructive deploy step, anything not safely re-runnable), whatever the card's permissions, propose it with `columnActionOnly: true`, so it can only ever run through a column action's own flow (`set_column_actions`) and never directly via `run_project_command` or an automation rule, regardless of its approval status. See [`agent-board-custom-commands`](../agent-board-custom-commands/SKILL.md) for the full `columnActionOnly` behavior.

See [`agent-board-custom-commands`](../agent-board-custom-commands/SKILL.md) for the full command-template workflow: invoking with `run_project_command`, the exact `{{arg:NAME}}`/`{{secret_env:NAME}}`/`{{secret:NAME}}` placeholder syntax, fixing an existing template with `update_project_command`/`update_user_command` instead of proposing a near-duplicate, and the project-command vs. user-command distinction.

A card session must never apply a migration for real — only ever dry-run it. Projects express the dry run two different ways, and conflating them is how a card session ends up applying one by accident, so check `argsSchema` via `list_project_commands`/`list_user_commands` before invoking anything migration-related:

- **A dedicated dry-run template** (e.g. a separate `pg-migrate-dryrun` alongside a real-apply `pg-migrate`): always call the dry-run-named template from a card session, never the real-apply one. This may already be technically blocked when the real-apply template has `columnActionOnly: true`, but don't rely on that flag's absence as permission.
- **Dry run as an argument of the same template** (e.g. a single `pg-migrate` template whose `argsSchema` declares a `dryRun` arg): omitting that argument, or passing a falsy value for it, can apply the migration for real. Always pass it explicitly, e.g. `run_project_command({ "projectId": "...", "templateName": "pg-migrate", "args": { "dryRun": "true" } })`.

When a template's `argsSchema`/description leaves any doubt about which shape it uses, don't guess — ask a human before invoking it (with `decide_without_asking`, don't invoke it, and report it as left out). The real apply is always a deploy-column action a human configured (a scheduled publication can run it with no click), never something a card session triggers itself — this applies to every project, not only ones with `worktree_mode` on.

## A product spanning several repositories → one project per repository, grouped with a Project Group

A project is always exactly one repository: there is no monolith project and no repo-level scope inside a project (secrets, command templates and column actions are project-wide). Represent a multi-repo product as one project per repository and group them.

To put independent projects under one visual umbrella (e.g. an "API" project and a "WEB" project that ship together), use the seven Project Group tools:

```json
create_project_group({
  "name": "Checkout",
  "initialProjectId": "<api-project-id>", // you must be admin of this one
  "description": "API + web for the checkout squad"
})
// -> { id: "<groupId>", ... }

add_project_to_group({ "groupId": "<groupId>", "projectId": "<web-project-id>" })
list_project_groups()   // -> every group where you're a member of at least one member project
get_project_group({ "groupId": "<groupId>" })
update_project_group({ "groupId": "<groupId>", "name": "Checkout v2" }) // an omitted field is left unchanged
remove_project_from_group({ "groupId": "<groupId>", "projectId": "<web-project-id>" })
delete_project_group({ "groupId": "<groupId>" })
```

The product rules behind these tools are easy to get wrong, so keep them straight:

- **Purely visual/organizational.** A group never shares cards, automation rules, command templates, or secrets between its member projects — each member stays a fully independent project in every other respect.
- **One group per project, at most.** A project can belong to at most one group at a time; `add_project_to_group` fails with a clear error instead of silently moving it when the project already belongs to another group — remove it from that one first.
- **No single "group owner" — permissions come from being admin of projects.** Each write requires:
  - `create_project_group`: admin of `initialProjectId`.
  - `add_project_to_group`: admin of the project being added **and** of some project already in the group.
  - `remove_project_from_group`: admin of the project being removed **or** of another project in the group.
  - `update_project_group` / `delete_project_group`: admin of some project in the group.
- **No Project Group tool deletes a project.** `remove_project_from_group` deletes only the membership row; `delete_project_group` cascades only to membership rows, never to the member projects. A group left with zero members is cleaned up automatically — you never need to delete an empty one yourself.
- `update_project_group` can't clear `description` back to null.
- The group's icon is chosen only in the UI; no MCP tool sets it.
- Neither `list_project_groups` nor `get_project_group` returns a member's project name, only its `projectId` — cross-reference against `list_projects` yourself.

## A few other tools worth knowing about

- `create_project` — create a new project directly instead of asking a human to do it through the UI. Validate what the UI validates before calling it: `gitRemoteUrl` is required, and an SSH-only remote needs no `runnerId`. One project is one repository — see the Project Group section above for a product that spans several.
- `archive_card` — archives any card (including one created from the UI, except one in "desenvolvimento") in one call. Don't reach for the fragile `add_card_label("canceled")` + `move_card(cardId, "fim")` combo (order matters and it's easy to get backwards) when this does the same thing directly.
- `list_runners_for_project` — read-only diagnostic listing of your runners for a project: `isDefault`, `isProjectPreferred`, checkout and skills-sync status, plus your runners not registered there. Useful to figure out *why* a card or command isn't running (wrong runner picked, clone stuck or failed, no default to break a tie) before assuming something else is broken. It never exposes runner credentials/tickets; approving or revoking a runner stays human-only, UI-only.

  A card's runner is chosen in this order: the card's own pinned runner → the runner it already started on (a started card stays there, and waits if that runner is offline) → the user's preferred runner for the project → their default runner → their other runners. The preferred runner is not a pin: if it is offline, an unstarted card goes to the next one. The human sets this preference in the project's settings in the UI; no MCP tool sets it, so ask them when it needs to change (with `decide_without_asking`, note it in a card comment instead).

## Quick reference

| Situation | Do this | Not this |
| --- | --- | --- |
| Project has `worktree_mode` on | Do nothing — the session already runs inside `.claude/worktrees/card-<id>`; treat the base as updated only after the card moves to "Aguardando deploy"/"fim" | Trying to discover/navigate to the worktree path, or assuming commits are lost because they aren't on the base yet |
| Need this card's/project's id | Use the id already in the opening message | Call `get_current_context` or read an env var to resolve it |
| In a standalone ad-hoc terminal (no card at all) | Use the `projectId` you were given; `list_cards` to find a target card's `cardId` when you need one | Guess or invent a `cardId` |
| In a standalone ad-hoc terminal and the task involves a code change | `create_card` describing the change, so it goes through the normal column/deploy flow | Editing the code directly there — no card means no path to "Aguardando deploy"/publish |
| Acting on a card from a session not running it (or any card) | Pass that card's `cardId` as the explicit target (`list_cards` to find it) | Assume the tool requires being "inside" a card session |
| Task too big for one session | `create_card` + `prerequisiteCardId` to chain subcards | One giant `instructions` trying to cover everything |
| Your card's package still has unfinished cards | Validate with tests, preview or dry run | Asking to publish or deploy, even just to test |
| Your change would break production until a human does something | Make it safe without the step, or `request_user_help` before completing | A manual action, expecting it to hold the publication |
| Created a queue of chained cards in the backlog | `reorder_backlog_cards(projectId, cardIds)` with only those cards, first to run on top | Relying on creation order, or treating the order as a substitute for `prerequisiteCardId` |
| A step **any agent** could still do, just not you/not now | `create_card` (+ `prerequisiteCardId`) on this project, or `request_card_in_project` on another | `add_manual_actions` — that's not a fallback for "inconvenient right now" |
| A step **only a human** can do, **after** development (identity/authority/offline access an agent can't substitute) | `add_manual_actions`; the card can still complete and go to "deploy" | Mentioning it only in the final chat message |
| Part of the work needs something to happen first | Split: deliver the earlier part, `create_card` the rest with `prerequisiteCardId` (+ `prerequisiteRequiresDeploy: true` if it needs publishing or the manual actions done) | Registering the prerequisite as a manual action |
| A listed manual action is wrong/unneeded/actually delegable | `update_manual_action`/`remove_manual_action` | Leaving it there, or deleting + re-adding (loses done/position) |
| Pushing the branch (`git push`) | Nothing — it's the human's standing step at review/merge time | Adding it as a manual action, even under your own no-push policy |
| Another of your own projects needs to act (infra, a bug/feature in a tool you use) | `request_card_in_project(projectId, targetProjectId, title, description, ...)`, with `prerequisiteCardId` only if it can't be done before your card | `add_manual_actions` (that's for a human on this card) or the public ingestion endpoint |
| `create_card` from a card session, targeting a different project | Don't — it's rejected (server-enforced via `callerCardId`'s own project); use `request_card_in_project` instead | Assuming fuller `instructions` can work around the rejection |
| Finished a significant chunk of work | `start_live_preview(cardId, command, ...)`, with `command` read from the project itself | Waiting for a card move to start a preview, or assuming a project-level default command |
| `start_live_preview` returns `missing_secrets` | `propose_project_secret` per name, then `request_user_help` pointing at the Secrets tab (with `decide_without_asking`, go on without the preview and report it) | Asking for the secret's value in chat |
| Project has `worktree_mode` on and the card's worktree is new | Install dependencies (`npm ci`/equivalent) in the worktree yourself before calling `start_live_preview` | Assuming `node_modules` already exists, or that it runs against the shared `repoPath` |
| Your change adds a language, tool or system package | Declare it in `mise.toml` in the same commit | Installing it by hand, or opening an infra card or manual action for it |
| About to end a card's work | Run `git status`: commit what belongs to the delivery, remove your own temporaries | Ending with modified or untracked files in the worktree |
| A decision or approval the card's permissions don't cover | Ask the human; with `decide_without_asking`, decide what is yours to decide and leave the unapproved action undone, reporting it | Assuming it because another permission is granted |
| Work is done | Requirements in `request_card_completion`; `add_card_comment` only for decisions, problems and pending items; `stop_live_preview` if a preview is running | Repeating the requirements in a comment, writing results into `instructions`, or leaving the preview/tunnel running |
| Your own card's work is done | Commit, post the closing comment if needed, stop any live preview, call `request_card_completion`, and stop | Calling `move_card` on your own card, or ending the turn without a declaration |
| Another card in "desenvolvimento" should move or be archived | Leave it and say so in a comment, unless it grants `move_to_deploy`, is `verified` and the target is "deploy" | Retrying through `archive_card`, `cancel_card` or an automation rule |
| The completion was rejected | Fix the listed failures, commit, call `request_card_completion` again | Ending the turn with the failure unaddressed |
| Can't proceed without the user, on a card without `decide_without_asking` | `request_user_help` with the reason; only post-development human steps go in `add_manual_actions` | Ending the turn with the question only in the final chat message |
| Stuck or in doubt on a card with `decide_without_asking` | Decide and record it; deliver what is possible and report the rest in a comment and in `request_card_completion` | `request_user_help`, or a manual action asking for a decision or help |
| About to run a recurring shell command | `list_project_commands`/`list_user_commands`, then `run_project_command` if one matches (`cardId` optional) | Running the raw shell command, or proposing a near-duplicate template |
| About to apply a migration from a card session | Use the dedicated dry-run template when one exists, or pass the template's own dry-run arg explicitly (e.g. `args: { "dryRun": "true" }`) when it doesn't | Invoking a real-apply template, or omitting/falsifying the dry-run arg |
| Need to know why a card/command isn't running | `list_runners_for_project` (read-only) | Guessing, or asking a human to check the UI first |
| Creating a project, or archiving a card | `create_project`, `archive_card` | Asking a human to do it in the UI, or the `add_card_label`+`move_card` archive combo |
| A product spans several repositories, or projects need visual grouping | One project per repository, then `create_project_group`/`add_project_to_group` | One project holding several repositories, or expecting a group to share cards/secrets/commands |
