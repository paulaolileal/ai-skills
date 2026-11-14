---
name: agent-board-workflows
description: This skill should be used whenever Agent Board MCP's visual-workflow tools are available (`list_workflows`, `get_workflow`, `create_workflow`, `update_workflow`, `list_project_workflows`, `link_workflow_to_project`, `ask_workflow_question`). Covers recognizing when a recurring, multi-step automation with possible human decision points belongs in a workflow graph instead of a one-off card or a manual sequence of steps; checking for an existing workflow before creating a near-duplicate; reading the current graph before patching it; pausing for a real human decision instead of guessing; and linking a workflow to a project so it becomes available for manual triggering. Triggers include designing a recurring automation, noticing the same multi-step playbook keeps getting repeated by hand, needing a human approval mid-automation, or wanting a workflow usable from a project's board.
---

# Agent Board — Visual Workflows

A workflow is a graph (`start`/`end`/`investigate`/`condition`/`act`/`create`/`move`/`cancel`/`label`/`ask` nodes) that gets compiled into a numbered runbook and handed to an agent session the same way a card's `instructions` would be. The agent session navigates that runbook with its own judgment, calling the right board tools at the right points — the platform never orchestrates nodes as a state machine. This skill covers the authoring tools only (`list_workflows`, `get_workflow`, `create_workflow`, `update_workflow`, `list_project_workflows`, `link_workflow_to_project`, `ask_workflow_question`); turning automation on (`enabled`, concrete `trigger_config`, the schedule window) is always a manual step a human does through the UI, never through these tools.

## When a workflow is the right shape

Reach for `create_workflow` when the task has **all** of these traits — not just "it's a few steps":

- It is expected to **recur** under the same trigger (a label attached, a schedule) rather than happen once.
- It has **multiple steps with branching**, not a flat checklist — a `condition` node deciding between two different continuations.
- It can hit a point where only a **human can decide** ("is this actually a bug?", "should we proceed with this change?") — that's an `ask` node, not something to resolve by guessing.

A one-off task, or a sequence with no real branching and no human decision point, stays a plain card or a direct sequence of tool calls — wrapping it in a workflow graph adds authoring and compilation overhead for no benefit. See [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for structuring a one-off card correctly instead.

## Before creating → check for an existing workflow first

Call `list_workflows` (your personal catalog) before `create_workflow`. A workflow with a close-enough name/description/trigger type already covering the same recurring playbook should be reused (via `link_workflow_to_project` on the target project) instead of creating a near-duplicate. If something close exists but isn't quite right, prefer `update_workflow` on it over creating a second, slightly different workflow for the same playbook.

```json
list_workflows({})
// -> "Bug triage" already exists with trigger_type "event" — reuse it instead of
//    authoring a second, near-identical workflow
```

## Before patching → `get_workflow` first, always

`update_workflow` replaces fields you pass — it is not a diff/merge against the stored graph. Never construct a patch from memory or from what you assume the graph looks like. Always call `get_workflow` immediately before `update_workflow` to see the current `graph` (and `trigger_type`, which `update_workflow` cannot change — see below), then build the new graph as a full edit of that result.

```json
get_workflow({ "id": "3441c8fd-dd93-4b5a-a43b-c46dbb555441" })
// -> read the current graph, then add/modify nodes on top of it

update_workflow({
  "id": "3441c8fd-dd93-4b5a-a43b-c46dbb555441",
  "graph": { /* the full graph, including the unchanged parts */ }
})
```

`update_workflow` does not accept `triggerType` at all — changing it after a workflow may already be linked to a project would silently change the meaning of that link's `trigger_config`. To change trigger type, this is a signal a new workflow is warranted rather than a patch.

## The graph must compile in one call — there's no incremental draft here

Unlike the visual editor (which allows saving a work-in-progress, invalid graph), `create_workflow`/`update_workflow` validate the whole graph with the same compiler used at execution time and reject the call outright if it doesn't compile. Build a complete, valid graph before calling either tool — there's no "save a draft and fix it later" via MCP.

Compilation requires:
- Exactly one `start` node; every non-`end` node needs at least one outgoing edge.
- A `condition` node needs **exactly** one outgoing edge with `sourceHandle: "yes"` and one with `sourceHandle: "no"` — every other node type gets at most one outgoing edge.
- No dangling edges (both ends must reference real nodes) and no node unreachable from `start`.
- Each node's `data` must carry the field its type requires (below) — a missing field fails compilation just like a structural error.

### `data` contract per node type

| Node type | Required `data` | Notes |
| --- | --- | --- |
| `start`, `end`, `cancel` | none | `cancel` always compiles to the fixed sequence: label "Cancelado" + move to "fim" (same as the card's "Archive" button) |
| `investigate` | `{ description }` | free reasoning, never modifies anything |
| `act` | `{ description }` | blocking: delegates to a real card (new or reused) and waits for it to reach "deploy" via `wait_for_card_completion` — never implemented inline by the workflow session itself |
| `create` | `{ description }` | fire-and-forget: compiles to `create_card`, does not wait |
| `move` | `{ targetColumn }` | compiles to `move_card` |
| `label` | `{ labelName }` | compiles to `add_card_label` — use a label that already exists in the target project (check with `list_labels`, see [`agent-board-using-card`](../agent-board-using-card/SKILL.md)) |
| `condition` | `{ description }` | write as an **affirmative statement** ("the bug is confirmed"), never as a question — the compiler interpolates it literally into "If {description}, ..." |
| `ask` | `{ question }` | see below |

## A step needs a human decision → `ask`/`ask_workflow_question`, never guess

When a workflow node reaches a point that genuinely requires human judgment — not something the agent can resolve from code/context alone — model it as an `ask` node at authoring time, and at execution time call `ask_workflow_question` to pause for real rather than picking an answer yourself. This is a true session pause/resume (distinct from `card_manual_actions`, which is for post-delivery steps and never pauses a session — see [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md) for that distinction). Only use it for a decision that actually needs a human; routine branching belongs in a `condition` node instead.

```json
ask_workflow_question({
  "cardId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441",
  "question": "This change touches billing logic — proceed with the deploy, or hold for manual review?"
})
// -> stop the turn here; the session resumes once a human answers
```

## Making a workflow available for manual triggering → `link_workflow_to_project` / `list_project_workflows`

Call `list_project_workflows` first to see what's already linked to the target project before linking again — avoid creating a second link for the same workflow under a different `local_name`. `link_workflow_to_project` always creates the link with automation `enabled=false`; it never accepts `enabled`, concrete `trigger_config`, or the schedule window as parameters, by design — those stay human-only decisions made through the project's "Workflows" tab in the UI.

```json
list_project_workflows({ "projectId": "06f63b04-8792-4226-b46f-e6aa92555466" })
// -> not linked yet

link_workflow_to_project({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "workflowId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441"
})
// -> link created, enabled=false; a project admin can now trigger it manually
//    ("Disparar agora") and later turn on schedule/event automation from the UI
```

Linking alone already unlocks manual triggering ("Disparar agora") for a project admin — it does **not** turn on scheduled/event-based automation by itself. If the task's goal depends on the workflow actually running automatically (not just being triggerable by hand), that "flip the toggle and set trigger_config/window" step is something only a human can do in the UI — register it with `add_manual_actions` instead of assuming it happened (see [`agent-board-mcp-essentials`](../agent-board-mcp-essentials/SKILL.md)).

## Quick reference

| Situation | Do this | Not this |
| --- | --- | --- |
| Recurring multi-step automation with branching/human decisions | Model it as a workflow (`create_workflow`) | A one-off card or a hand-rolled sequence of tool calls repeated each time |
| About to author a new workflow | `list_workflows` first, reuse/`update_workflow` a close match | Creating a near-duplicate workflow |
| About to patch a workflow | `get_workflow` first, edit the full graph | Guessing the current graph / sending a partial patch |
| Need to change trigger type | Create a new workflow | Expecting `update_workflow` to change it |
| A step needs real human judgment | `ask` node + `ask_workflow_question` at run time | Guessing the answer, or using `card_manual_actions` |
| Want a workflow triggerable from a project | `list_project_workflows` then `link_workflow_to_project` | Assuming linking also turns on automation |
| Automation (schedule/event) actually needs to run | `add_manual_actions` noting a human must enable it in the UI | Assuming the toggle got flipped because the link exists |
