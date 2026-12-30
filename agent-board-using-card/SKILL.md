---
name: agent-board-using-card
description: This skill should be used before every call to the Agent Board MCP tools `create_card`, `update_card`, `request_card_in_project` or `reorder_backlog_cards`, to put each piece of structured information into its dedicated field instead of writing it as free text inside `title`/`instructions`. Triggers include creating a subtask card, splitting a task into cards, chaining a card that depends on another, ordering a queue of cards in the backlog, marking a card as needing a prototype first, choosing what its agent may do without a human, setting urgency/priority, tagging a card's type, grouping cards under the same feature/delivery, or calling `create_card` from inside a card session (`callerCardId`, server-enforced to stay inside that card's own project).
---

# Agent Board — Using Card Fields

The Agent Board card schema (`create_card`/`update_card`) has dedicated fields for dependency, prototyping, priority, type tags, grouping, planning, file references and assignment. Writing any of that information as free text inside `title` or `instructions` instead of using the field makes it invisible to the board UI (no chip, no link, no gating) and unreliable for other agents/humans reading the card later. `instructions` is the agent's execution prompt — what to DO — never a place to record decisions, categorization, or status.

## Before creating or editing a card

Call these first so you reuse what the project already has instead of creating near-duplicates:

- `list_labels` — reuse an existing type/category chip name (e.g. `bug`, `ui`, `performance`) instead of creating `"interface"` next to an existing `"ui"`.
- `list_packages` — reuse an existing delivery package name instead of creating a near-duplicate for the same feature.
- `list_project_members` — get a valid `assignedUserId` before assigning a card to someone.

## Field-by-field

### `prerequisiteCardId` — dependency between cards

Use this to chain a card that must wait for another card to finish first. Never describe the dependency in `title`/`instructions` (e.g. "pré-requisito: card X", "só começar depois do card Y").

The prerequisite may be a card of any project you're a member of, in `create_card`, `update_card` and `request_card_in_project` (the last one only takes a card of the requesting project — see [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md)). This doesn't change where `create_card` can create: from a card session, still only your own project.

For a prerequisite of the **same project**, by default (`prerequisiteRequiresDeploy: false`), the dependent card's session starts only when the prerequisite is in `deploy` or `fim` **and** its branch has been merged into the base branch, so the dependent's worktree already contains that code. The prerequisite's agent finishing its turn is not enough. A prerequisite that never had a worktree has nothing to merge, and a cancelled or deleted one doesn't block. Set `prerequisiteRequiresDeploy: true` when the dependent needs the prerequisite's real-world effect, not only its code — e.g. reading data that a migration writes needs that migration actually *applied*. The dependent then waits for the prerequisite to reach `fim`.

A prerequisite of **another project** follows different rules:

- It never blocks a board move: the dependent can enter `desenvolvimento` and stays queued there without starting a session. (A same-project prerequisite still in `backlog` does block `move_card`.)
- It releases the dependent once it is in `deploy` with its merge done, or in `fim`; with `prerequisiteRequiresDeploy: true`, only in `fim`. Its code lives in another repository, so set that flag when the dependent needs it published (e.g. an endpoint live in production).
- If it is cancelled, the dependent **keeps waiting**. A human has to take the dependent back to `backlog` and remove the prerequisite, or cancel it too.
- It also keeps waiting if the runner's account has no access to the prerequisite's project.

When a dependent card stays queued on a same-project prerequisite, check it for:

- a merge error or conflict;
- work that hasn't reached the base branch, such as new commits or uncommitted files that keep it from merging;
- a run on a different runner: it has to be published first ("Publicar" or a scheduled publication), and moving it to `fim` by hand doesn't count.

```json
create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "title": "Implement payment webhook handler",
  "instructions": "Implement the webhook handler described in the API contract.",
  "prerequisiteCardId": "a1b2c3d4-....",
  "prerequisiteRequiresDeploy": true
})
```

To remove a prerequisite on an existing backlog card, pass `prerequisiteCardId: null` via `update_card`.

### `reorder_backlog_cards` — order of the backlog queue

`reorder_backlog_cards(projectId, cardIds)` sets the manual order of the `backlog` column, the same order a human sets by drag-and-drop on the board; the first id goes on top. Typical use: after creating a queue of cards chained with `prerequisiteCardId`, put them in execution order. The order only arranges the column and gates nothing, so the chain still needs `prerequisiteCardId`.

- The listed cards are rearranged among the positions they already occupy; unlisted cards don't move. List only the cards you just created, so the queue is ordered without jumping ahead of priorities a human set. Listing every backlog card redefines the whole column.
- It takes at least 2 ids, without repetition, all of them in this project's backlog.
- Only the backlog is reorderable this way. The order of the `desenvolvimento` queue is set by humans on the board.

```json
reorder_backlog_cards({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "cardIds": ["<first-to-run>", "<second>", "<third>"]
})
```

### `prototypeFirst` — visual prototype gate

Set this to `true` when the card requires a visual-only prototype (published via `publish_prototype`) that the user approves in the card's session before real implementation starts. Never write "prototipar antes" / "needs a prototype first" inside `instructions` — that text doesn't gate anything; the field does.

```json
create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "title": "Redesign the onboarding flow",
  "instructions": "Build the onboarding flow described in the Figma brief.",
  "prototypeFirst": true
})
```

### `priority` — urgency

One of `baixo`, `medio`, `alto`, `urgente`. Always use the field — never prefix the title with `[URGENTE]` or similar. Works in any column except `fim`.

```json
create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "title": "Fix checkout crash on empty cart",
  "instructions": "Reproduce and fix the crash described in the attached stack trace.",
  "priority": "urgente"
})
```

### `labels` — type/category tags

Free-text tags like `bug`, `ui`, `performance`. Call `list_labels` first to reuse an existing name instead of creating a near-duplicate. Works in any column except `fim`.

Chip names are always lowercase: the board lowercases and trims whatever is written, so write them that way and expect to read them back that way. Two names are reserved by the board: `canceled` (archived/cancelled card) and `external` (card opened through the public ingestion endpoint).

```json
list_labels({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> reuse "bug" if it already exists instead of creating "bugs"

create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "title": "Fix checkout crash on empty cart",
  "instructions": "Reproduce and fix the crash described in the attached stack trace.",
  "labels": ["bug", "performance"]
})
```

### `packageName` — grouping cards from the same delivery

Groups several cards under the same feature/delivery ("pacote de entrega"), shown on the board as a shared box around that column's cards. Call `list_packages` first to reuse an existing name instead of a near-duplicate.

```json
list_packages({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> reuse "Checkout revamp" if it already exists

create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "title": "Add new payment method selector",
  "instructions": "Implement the payment method selector per the attached mockup.",
  "packageName": "Checkout revamp"
})
```

#### A package is published as a whole

A package is one delivery, not only a box on the board: publishing some of its cards without the rest can break what works in production today. All cards of one delivery take the same `packageName`, set when they are created. The only enforcement is for scheduled publications ("Programar deploy"): by default they wait while a card of the package is in `backlog` or `desenvolvimento`. The option can be unchecked and the "Publicar" button ignores it, so it is still on you:

- While any card of the package hasn't reached `deploy` or `fim`, don't ask for publishing or a deploy, not even to test something — neither in chat, in a comment, in `request_user_help` nor as a manual action. To see where the others stand, look for cards with your card's `packageId` in `list_cards`.
- Validate each card without publishing: automated tests, a local run or preview, dry runs. Leave what can only be checked in production until every card of the package is ready.
- Plan the cards so none needs an earlier one already published. Within a package, chain them with `prerequisiteCardId` alone, which already delivers the earlier card's code, and leave `prerequisiteRequiresDeploy` off.
- If publishing part of it early can't be avoided, that part must be harmless on its own (backward compatible with what is running). Tell the user that it goes first and why.

### `callerCardId` — enforces `create_card` stays inside its own project

Pass your own card's `cardId` as `callerCardId` whenever you call `create_card` from a card session (omit it only from a standalone/ad-hoc terminal, which has no "own project" to enforce against). This isn't just provenance for `cancel_card` to verify later — the server **rejects** the call outright if `projectId` doesn't match `callerCardId`'s own project, pointing at `request_card_in_project` instead. There's no `instructions` of your own detailed enough to work around it: a card session can never create a card directly in a different project. See [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md) for the full `create_card` vs. `request_card_in_project` decision and this enforcement's rationale.

```json
create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466", // must equal callerCardId's own project
  "title": "Split off the remaining validation work",
  "instructions": "Finish the input validation described in the parent card.",
  "callerCardId": "5ed253b8-0357-4196-ae1b-c167a7b4a652"
})
```

### `planFirst`, `fileReferences`, `assignedUserId`

- `planFirst: true` — require a plan before execution starts (approved by a human unless the card grants `skip_plan_approval`), instead of writing "planeje antes de implementar" in `instructions`.
- `fileReferences` — list the relevant file paths as an array, instead of describing "veja o arquivo X" in prose.
- `assignedUserId` — get a valid id from `list_project_members` first, then assign directly; don't write the assignee's name in the title/instructions.

```json
list_project_members({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> pick a valid user id

create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "title": "Refactor auth middleware",
  "instructions": "Refactor the auth middleware to remove the deprecated session store.",
  "planFirst": true,
  "fileReferences": ["apps/web/api/_lib/auth.ts"],
  "assignedUserId": "<id-from-list_project_members>"
})
```

### `executionPermissions` — what the new card's agent may do without a human

A list with any of `decide_without_asking`, `skip_plan_approval`, `auto_approve_commands` and `move_to_deploy` (meanings in [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md)). Omit it to inherit the user's global switch, which is the normal choice; `[]` makes the card assisted. Set it only when the task calls for something other than the default, and never describe autonomy in `instructions`.

- A non-empty list requires `callerCardId`, so a standalone terminal can only omit it or pass `[]`.
- A card can never grant more than it holds: extra permissions are dropped without an error, including inherited ones.
- It is settable only at creation. `update_card` doesn't expose it; on an existing card, a human changes it in the UI.

If `create_card` shows `executionModeOverride` instead, the Agent Board deployment predates these permissions: omit it to inherit.

### `instructions` is the execution prompt, not a record

`instructions` says what the agent session must DO. It is never the place for:

- Decisions or categorization ("este card é de tipo bug, prioridade alta") — those go in `priority`/`labels` above.
- Dependency notes ("depende do card X") — that's `prerequisiteCardId`.
- Status, findings, or a post-work summary — those go in `add_card_comment`, posted after the work, never written into `instructions` before or after the fact.

```json
add_card_comment({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "cardId": "d10146e6-4b7c-428b-99d7-1c6b225310da",
  "body": "Root cause: the session store was reading a stale cookie name. Fixed and added a regression test."
})
```

## `update_card` constraints

- `update_card` only works while the card sits in `backlog`, with one exception: `title` can also be changed in any later column except `fim`. Once the card moves past backlog, `instructions`/`fileReferences`/`prototypeFirst`/`assignedUserId`/`prerequisiteCardId`/`prerequisiteRequiresDeploy` can no longer be edited through it.
- `priority` and `labels`, however, are set through the separate `set_card_priority`/`add_card_label` (and `remove_card_label`) tools, which work in **any column except `fim`** — not just in backlog. `set_card_package` behaves the same way.
- A card in `fim` is fully read-only: none of the above tools can change it anymore.

## Quick reference: field vs. free text

| Information | Dedicated field | Never write this in `title`/`instructions` |
| --- | --- | --- |
| Card B must wait for card A, in the same or another project | `prerequisiteCardId` | "pré-requisito: card A" |
| Card B must wait for card A's real effect (e.g. a migration actually applied), not just A's code merged | `prerequisiteRequiresDeploy: true` (with `prerequisiteCardId`) | "só rodar depois que a migration do card A for aplicada de verdade" |
| Execution order of a queue of backlog cards | `reorder_backlog_cards` (order only; dependency stays in `prerequisiteCardId`) | "executar depois do card A", numbering titles "1/3", "2/3" |
| Needs an approved prototype first | `prototypeFirst: true` | "prototipar antes de implementar" |
| Urgency | `priority` | "[URGENTE]" in the title |
| Type/category | `labels` | "tipo: bug" in the instructions |
| Same feature/delivery grouping, published as a whole | `packageName` | "faz parte da entrega X" |
| Requires a plan before execution | `planFirst: true` | "planeje antes de começar" |
| Relevant files | `fileReferences` | "veja o arquivo Y" in prose |
| Assignee | `assignedUserId` | the person's name in the title |
| Autonomy of the new card's agent | `executionPermissions` | "não pergunte nada", "pode mover para deploy" |
| Tie `create_card` to its own project (enforced) | `callerCardId` | Omitting it from a card session, or trying to work around the rejection with fuller `instructions` |
| Findings / status / solution | `add_card_comment` (after the work) | writing results back into `instructions` |
