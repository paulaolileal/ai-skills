---
name: skill-proposals
description: This skill should be used when, during work on any project, an agent notices the same manual sequence of steps repeated across tasks/sessions, a reusable multi-step pattern that generalizes beyond the current project, or has an explicit mid-task realization that "this should be a skill" — and wants to register that idea for later design without stopping to build it now. Checks the Agent Board "AI Skills" project for a similar existing proposal before opening a new one. Triggers include "we keep doing this by hand every time", "this should be a skill", noticing the same workaround in a different project than where it first appeared, or spotting a gap no existing skill covers.
---

# Skill Proposals

A recurring pattern, a reusable multi-step workflow, or a coverage gap noticed mid-task is worth capturing, but not worth derailing the current task to design and implement right away. Register it as a proposal instead, and keep working.

## 1. Recognize the trigger, keep going

Treat any of these as a trigger to register a proposal, not to switch tasks:

- The same manual sequence of steps shows up again — in this session or a past one, in this project or another.
- A pattern or workaround used here would clearly generalize beyond the current project.
- A mid-task realization that "this should be a skill" — something no existing skill (check the project's installed skills first) already covers.

Write the proposal down and return immediately to the task at hand. Never pause the current task to design, scaffold, or implement the proposed skill in the same turn.

## 2. Check for an existing proposal first

Before opening a new card, call `list_cards` on the Agent Board project "AI Skills" (`projectId: "06f63b04-8792-4226-b46f-e6aa92555466"`) to avoid registering a near-duplicate. Paginate with `cursor` (from `nextCursor`) until `nextCursor` comes back `null` — a matching proposal can sit in any column, not just `backlog`. Each card's `labels` array carries the `skill` label, which narrows down which cards are skill proposals at all.

```json
list_cards({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> scan cards labeled "skill"; compare title/instructions against the pattern just noticed
```

A proposal registered from outside the AI Skills project (step 4 below) went through `request_card_in_project`, which can never set `instructions` — its draft sketch lives in the card's initial comment instead, with `instructions` left for a human to write later. When a candidate card's `instructions` looks empty or unrelated, call `list_card_comments` on it before ruling it out as a match.

## 3. A similar proposal already exists → add context, don't duplicate

If a card already describes the same pattern or gap, call `add_card_comment` on it with the new evidence instead of creating a near-duplicate card: which project/task surfaced it this time, and anything that refines the original proposal (a case the original didn't cover, a stronger signal this is worth building).

```json
add_card_comment({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "cardId": "<existing-proposal-card-id>",
  "body": "Seen again in <project>/<task>: <what happened, any new nuance>."
})
```

## 4. No similar proposal → register a new one

Call `list_labels` on the AI Skills project first to confirm the exact spelling of the existing `skill` label (reuse it; never create a near-duplicate like `"skills"` or `"skill-proposal"`). What to call next depends on which project this session is already running in:

### 4a. This session is already running in the AI Skills project

If the `projectId` given in this session's opening message is itself `06f63b04-8792-4226-b46f-e6aa92555466`, use `create_card` directly, in the `backlog` column:

- `title`: a concise name for the proposed skill.
- `instructions`: framed as a proposal for later design, not as a task to execute now — covering where/why the pattern was noticed (project and task), the trigger conditions a skill should react to, and a rough sketch of what the skill would instruct an agent to do.
- `labels: ["skill"]`.

```json
create_card({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "column": "backlog",
  "title": "Proposed skill: <concise name>",
  "instructions": "Noticed in <project>/<task>: <the recurring pattern/gap>.\n\nProposed trigger: <when a future agent should reach for this>.\n\nRough sketch: <what the skill would instruct an agent to do, at a high level>.",
  "labels": ["skill"]
})
```

### 4b. This session is running in a different project

`create_card` rejects a `projectId` that doesn't match the calling card's own project once `callerCardId` is set, and omitting `callerCardId` just to reach into the AI Skills project anyway is misuse of that check, not a valid workaround (see [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md)). Use `request_card_in_project` instead — it targets another project you belong to and never sets `instructions`, only posts a free-text `description` as the new card's initial comment for a human there to turn into real instructions:

- `projectId`: this session's own project id.
- `targetProjectId`: `"06f63b04-8792-4226-b46f-e6aa92555466"` (AI Skills).
- `title`: a concise name for the proposed skill.
- `description`: the same proposal sketch that step 4a would have put in `instructions` — where/why the pattern was noticed (project and task), the trigger conditions a skill should react to, and a rough sketch of what the skill would instruct an agent to do. It becomes the card's initial comment, not its `instructions`.
- `labelName: "skill"` (reuses the existing label; this tool also always adds a fixed `requested-by-project` label of its own).
- `callerCardId`: this session's own card id, if the session is running on a card (omit only for a standalone/ad-hoc terminal).

```json
request_card_in_project({
  "projectId": "<this session's own projectId>",
  "targetProjectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "callerCardId": "<this session's own cardId>",
  "title": "Proposed skill: <concise name>",
  "description": "Noticed in <project>/<task>: <the recurring pattern/gap>.\n\nProposed trigger: <when a future agent should reach for this>.\n\nRough sketch: <what the skill would instruct an agent to do, at a high level>.",
  "labelName": "skill"
})
```

## 5. Use the card fields correctly

Follow [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for everything else about the card: `priority` only if there's a real urgency signal (most proposals have none — leave it unset), and never encoding the label or any other structured field as free text inside `title`/`instructions`/`description`.

Where the rough sketch itself belongs depends on which call created the card: via `create_card` (step 4a) it belongs in `instructions`; via `request_card_in_project` (step 4b) `instructions` isn't settable at all, so it belongs in `description`, which lands as the initial comment instead. Either way, later refinements belong in comments, per step 3.
