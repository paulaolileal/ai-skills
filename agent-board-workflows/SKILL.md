---
name: agent-board-workflows
description: This skill should be used whenever Agent Board MCP's visual-workflow authoring tools are available (`list_workflows`, `get_workflow`, `create_workflow`, `update_workflow`, `list_project_workflows`, `link_workflow_to_project`). Covers recognizing when a recurring, multi-step automation belongs in a workflow graph instead of a one-off card or a manual sequence of steps; checking for an existing workflow before creating a near-duplicate; reading the current graph before patching it; and linking a workflow to a project so it becomes available for manual triggering. Workflows run fully autonomously — there is no node that pauses waiting for a human; a genuine doubt becomes a card for a human to pick up later instead. Triggers include designing a recurring automation, noticing the same multi-step playbook keeps getting repeated by hand, or wanting a workflow usable from a project's board.
---

# Agent Board — Visual Workflows

A workflow is a graph (`start`/`end`/`investigate`/`condition`/`check`/`classify`/`decide`/`apply`/
`delegate`/`move`/`create`/`cancel`/`label`/`foreach` nodes) that a durable engine interprets node
by node for real — it is not compiled into text and handed to a free-running agent session the way
a card's `instructions` is. A mechanical node (`move`/`create`/`cancel`/`label`/`apply`) is a direct
tool call, zero LLM; a judgment node (`investigate`/`condition`/`classify`/`decide`/`delegate`'s own
fallback/`foreach`'s enumeration) opens a short-lived decision session that reports back via
`report_workflow_step_result` and nothing else — it never gets to freely navigate the rest of the
graph itself. This skill covers the authoring tools only (`list_workflows`, `get_workflow`,
`create_workflow`, `update_workflow`, `list_project_workflows`, `link_workflow_to_project`); turning
automation on (`enabled`, concrete `trigger_config`, the schedule window) is always a manual step a
human does through the UI, never through these tools.

## When a workflow is the right shape

Reach for `create_workflow` when the task has **all** of these traits — not just "it's a few steps":

- It is expected to **recur** under the same trigger (a label attached, a schedule) rather than happen once.
- It has **multiple steps with branching**, not a flat checklist — a `condition` node deciding between two different continuations.

A one-off task, or a sequence with no real branching, stays a plain card or a direct sequence of tool calls — wrapping it in a workflow graph adds authoring and compilation overhead for no benefit. See [`agent-board-using-card`](../agent-board-using-card/SKILL.md) for structuring a one-off card correctly instead.

## No node pauses for a human — a genuine doubt becomes a card instead

There is no "ask" node and no tool to pause a workflow execution waiting for a human's answer — a
workflow is meant to run fully autonomously. Never design a graph around a point where "a human
decides X" unless X is really a routine branch, which belongs in a `condition` node (resolved by
the decision step's own judgment, not a person). When a step is genuinely unsure in a way no
`condition` can capture, the right shape is a `create`/`delegate` node that opens a card describing
the situation for a human to pick up on their own time — never a node that blocks the run.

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
get_workflow({ "workflowId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441" })
// -> read the current graph, then add/modify nodes on top of it

update_workflow({
  "workflowId": "3441c8fd-dd93-4b5a-a43b-c46dbb555441",
  "graph": { /* the full graph, including the unchanged parts */ }
})
```

`update_workflow` does not accept `triggerType` at all — changing it after a workflow may already be linked to a project would silently change the meaning of that link's `trigger_config`. To change trigger type, this is a signal a new workflow is warranted rather than a patch.

## The graph must compile in one call — there's no incremental draft here

Unlike the visual editor (which allows saving a work-in-progress, invalid graph), `create_workflow`/`update_workflow` validate the whole graph with the same compiler used at execution time and reject the call outright if it doesn't compile. Build a complete, valid graph before calling either tool — there's no "save a draft and fix it later" via MCP.

Compilation requires:
- Exactly one `start` node; every non-`end` node needs at least one outgoing edge.
- A `condition` node needs exactly one outgoing edge per branch (a plain yes/no is the 2-branch case) — every other node type gets at most one outgoing edge.
- No dangling edges (both ends must reference real nodes) and no node unreachable from `start`.
- Each node's `data` must carry the field its type requires (below) — a missing field fails compilation just like a structural error.
- Every `foreach` region must reach a `delegate`, `apply`, or `cancel` node before any `end` — a per-item path that only reasons/classifies and never acts on the item is a compile error.

### `data` contract per node type

| Node type | Required `data` | Notes |
| --- | --- | --- |
| `start`, `end`, `cancel` | none | `cancel` always compiles to the fixed sequence: label "Cancelado" + move to "fim" (same as the card's "Archive" button) |
| `investigate` | `{ description }` | free reasoning, never modifies anything |
| `check` | `{ description, query }` | deterministic board query (e.g. `list_cards` filtered by column/label), zero LLM |
| `classify` | `{ description, categories, model? }` | one cheap LLM call producing a category, over a single item or a whole list at once |
| `decide` | `{ description, model? }` | free reasoning ending in structured output (e.g. a new title/instructions) — never writes anything itself |
| `apply` | `{ action, staticArgs? }` | a direct tool call (`update_card`/`move_card`/`add_card_label`) using the previous node's structured output, zero LLM |
| `delegate` | `{ description }` | creates/reuses a real card, moves it to "desenvolvimento", and waits natively until it reaches "deploy" (or is cancelled) — the only node that causes real code to be written |
| `foreach` | `{ description }` | enumerates a runtime list and fans out to each item's own walk of the subgraph rooted at its one outgoing edge |
| `move` | `{ targetColumn }` | compiles to `move_card` |
| `create` | `{ description }` | fire-and-forget: compiles to `create_card`, does not wait |
| `label` | `{ labelName }` | compiles to `add_card_label` — use a label that already exists in the target project (check with `list_labels`, see [`agent-board-using-card`](../agent-board-using-card/SKILL.md)) |
| `condition` | `{ branches }` (or legacy `{ description }` for a 2-branch yes/no) | each branch label is an **affirmative statement** ("the bug is confirmed"), never a question |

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
| Recurring multi-step automation with branching | Model it as a workflow (`create_workflow`) | A one-off card or a hand-rolled sequence of tool calls repeated each time |
| About to author a new workflow | `list_workflows` first, reuse/`update_workflow` a close match | Creating a near-duplicate workflow |
| About to patch a workflow | `get_workflow` first, edit the full graph | Guessing the current graph / sending a partial patch |
| Need to change trigger type | Create a new workflow | Expecting `update_workflow` to change it |
| A step is genuinely unsure | `create`/`delegate` a card describing the doubt for a human | Modeling it as a node that pauses the run waiting for an answer |
| Want a workflow triggerable from a project | `list_project_workflows` then `link_workflow_to_project` | Assuming linking also turns on automation |
| Automation (schedule/event) actually needs to run | `add_manual_actions` noting a human must enable it in the UI | Assuming the toggle got flipped because the link exists |
