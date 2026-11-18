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

Call `list_labels` on the project first to confirm the exact spelling of the existing `skill` label (reuse it; never create a near-duplicate like `"Skill"` or `"skills"`). Then `create_card` in the `backlog` column with:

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

## 5. Use the card fields correctly

Follow [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for everything else about the card: `priority` only if there's a real urgency signal (most proposals have none — leave it unset), `instructions` vs. `add_card_comment` (the proposal's rough sketch belongs in `instructions`; later refinements belong in comments, per step 3), and never encoding the label or any other structured field as free text inside `title`/`instructions`.
