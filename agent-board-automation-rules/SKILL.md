---
name: agent-board-automation-rules
description: This skill should be used whenever Agent Board MCP's automation-rule tools are available (`create_automation_rule`, `update_automation_rule`, `list_automation_rules`, `delete_automation_rule`, `run_automation_rule`, `list_automation_runs`, `trigger_event`, `list_event_types`). Covers choosing an event-triggered rule vs. a schedule-triggered one, using the `create_card` action for a rule with no fixed target card, the mandatory human review before a newly created rule (born with `enabled` false) takes effect, testing a rule's actions directly versus its real event/condition matching, and reading the run log to debug why a rule did, didn't, or won't fire. Triggers include proposing a new rule, choosing between a scheduled job and an event reaction, reviewing a rule before enabling it, testing a rule without waiting for its trigger, and a rule that silently isn't firing.
---

# Agent Board — Automation Rules

An automation rule is "quando X acontece (ou quando o relógio bate), faça Y" on top of the
project's event bus (`agent_board.events`). `list_event_types` gives the full event catalog (each
entry's description says whether it's already wired to actually emit). Rule tools are
admin/owner-only — RLS rejects anyone else, regardless of what the agent's own prompt asks for.

## `triggerType`: reacting to an event vs firing on a schedule

`triggerType` defaults to `"event"`, since reacting to a board event is the common case; pick
`"schedule"` explicitly when what you actually want is a clock, not an event:

- `"event"` (default) — the rule fires when one of `eventTypes` (or `"*"` for any) is published on
  the bus, and its optional `conditions` (column/priority/labelNames/actor/source — each field's
  own array is OR'd, the fields themselves are AND'd) all match. Use this for "when this specific
  thing happens on a card (or project-wide), do that".
- `"schedule"` — the rule fires on a clock instead of reacting to anything. It takes `scheduleCron`
  (cron expression) and `scheduleTimezone` instead of `eventTypes`/`conditions` — both are
  **required** when `triggerType` is `"schedule"` (the tool rejects a schedule rule missing
  either). The reverse is not an error: `eventTypes`/`conditions` passed alongside `"schedule"` are
  not rejected, just silently **ignored** — don't rely on them to narrow when a schedule rule
  fires, the cron expression is the only gate. Likewise `scheduleCron`/`scheduleTimezone` are
  ignored (not rejected) when `triggerType` is `"event"` (or its default) — there's no need to
  omit them defensively, they simply have no effect there.

`scheduleCron` must leave at least **15 minutes** between two consecutive occurrences — the server
validates this and rejects a tighter cadence (e.g. `"* * * * *"`), a deliberate floor against a
typo running the rule in a near-infinite loop.

Prefer `"schedule"` whenever the real requirement is "every Monday at 9am" / "once a day" rather
than "whenever X happens" — don't fake a schedule by picking an event that merely happens to occur
around the right time (e.g. hooking a daily digest onto `card_created` hoping enough cards get
created every day). Prefer `"event"` whenever there's a genuine board happening to react to; a
schedule rule has no event to react to, so its actions can't depend on what just happened.

```json
create_automation_rule({
  "projectId": "06f63b04-8792-4226-b46f-e6aa92555466",
  "name": "Relatorio semanal de cards parados",
  "triggerType": "schedule",
  "scheduleCron": "0 9 * * 1",
  "scheduleTimezone": "America/Sao_Paulo",
  "actions": [
    { "type": "create_card", "title": "Revisar cards parados ha mais de 7 dias", "instructions": "Liste os cards sem atividade na ultima semana e sugira o proximo passo para cada um." }
  ]
})
```

`list_automation_rules` returns `nextRunAt`/`lastRunAt` for every rule (not just schedule ones) —
check `nextRunAt` on a schedule rule to confirm it's actually queued to fire when you expect, and
`lastRunAt` together with `list_automation_runs` to confirm it did.

## Chip names in conditions and actions

Chip names are always lowercase, so write `labelNames` conditions and `add_label`/`remove_label`
actions that way. The board reserves `external` (card opened through the public ingestion endpoint)
and `canceled` (archived/cancelled card).

## `apply_prompt_preset` needs a `presetId` from `list_prompt_presets`

Take the id from `list_prompt_presets` for this project, both for the tool and for the rule action.
The list holds only presets users created (the project's and your personal ones) and can be empty:
the board has no built-in presets, and `builtin:...` ids are rejected. With no suitable preset,
don't make up an id — a human has to create the preset on the board first.

## `create_card` as an action with no fixed target card

Every other action type (`move_card`, `add_label`, `remove_label`, `set_priority`, `add_comment`,
`apply_prompt_preset`) mutates a card the rule is already anchored to — the card whose event triggered the rule, or the
`cardId` passed to `run_automation_rule`. `create_card` is different: it doesn't need an existing
card to act on, because it makes a new one. That's what makes it the natural **first action of a
schedule rule** (schedule rules have no triggering card at all) or of a project-level event rule
(one matching `eventTypes` like `"*"` or a project-wide event type with no single card behind it).

A rule whose every action is `create_card` (or, same idea, every action is `run_project_command`)
is "genuinely project-level" — see `run_automation_rule`'s own `cardId` becoming optional in that
case (any other action type still requires a card and throws if `cardId` is omitted). Don't force a
`cardId` onto a schedule rule just to satisfy a different action type; either keep every action
card-less (`create_card`/`run_project_command`) or reconsider whether that rule should really be
schedule-triggered — a rule that needs a specific card to `move_card` on isn't a good fit for "no
event to anchor to" in the first place.

The `create_card` action's own fields mirror `create_card` the MCP tool itself (`title`,
`instructions`, and the rest of the fields `agent-board-using-card` documents — e.g. `labels`,
`priority`, `packageName`) — check the live schema `create_automation_rule`/`update_automation_rule`
report for exactly which of those fields the action accepts before relying on one not shown above.

## Every rule is born `enabled: false` — review before it has real effects

`create_automation_rule` always creates the rule disabled, event- or schedule-triggered alike. A
human (or this agent, once it has actually reviewed the rule's `eventTypes`/`conditions`/
`triggerType`/`actions` against what's intended) must flip it on with
`update_automation_rule({ ruleId, enabled: true })` — which also clears
`consecutiveFailures`/`disabledReason`, a fresh start, same as the UI toggle.

This matters more for a schedule rule than for an event rule: an event rule sits inert until the
matching event actually happens, so enabling it a little early rarely causes damage before anyone
notices. An enabled schedule rule fires unattended on its own cadence the moment `scheduleCron`
says to, with nobody's action to "catch" first — so validate `scheduleCron`/`scheduleTimezone` and
every action's shape carefully before enabling, not just before creating.

## Testing a rule: `run_automation_rule` vs `trigger_event`

- `run_automation_rule(projectId, ruleId, cardId?)` — runs the rule's actions right now, skipping
  `eventTypes`/`conditions` matching entirely (and skipping the schedule, for a `"schedule"` rule —
  it's just "run these actions now"). Use this when you already know which rule you want to
  exercise and don't need to fabricate a believable event/condition combination first. Still
  respects `cooldownSeconds`/`maxRunsPerCard` (can come back `"skipped"`) and still logs to
  `list_automation_runs` with `event_id: null` (shown as "Direto" in the UI). Omit `cardId` only
  when every action is `create_card`/`run_project_command` (see above) — anything else needs a card
  and errors clearly if one isn't given.
- `trigger_event(projectId, type, cardId?, payload?)` — publishes a real event onto the bus with
  `source: "manual"`, so it goes through the same `eventTypes`/`conditions` matching any real
  emission would. Use this to confirm the rule's own matching logic is correct (right event type,
  right conditions), not just that its actions work in isolation. Has no schedule equivalent —
  there's nothing to "trigger" for a schedule rule other than waiting for `scheduleCron` or calling
  `run_automation_rule` instead.

An agent's `run_automation_rule` is held to the same limits as `move_card`: a `move_card` action
that would take the card out of "desenvolvimento" is refused unless the card grants
`move_to_deploy`, the target is "deploy" and its completion is `verified`. Don't use
`trigger_event` to get around the refusal; leave the move to the runner or a human.
Rules fired by their own events aren't restricted.

A `move_card` to "deploy" can lead to publication with no click, when a human has set "Programar deploy" on that column. Say so when proposing a rule that does it, so the human enabling it knows.

## Debugging why a rule did, didn't, or won't fire

`list_automation_runs(projectId, limit?)` is the honest log: a row only exists for a rule whose
`eventTypes`/`conditions` actually matched a real event (or whose schedule actually fired), with
`status` telling you plainly whether it ran (`"success"`), was held back
(`"skipped"` — cooldown, `maxRunsPerCard`, already processed), or failed (`"error"`, with `message`
carrying why). Check this before assuming a rule is broken — a `"skipped"` row usually means the
throttle is working as designed, not that the rule failed to match.

If a rule disabled itself, `list_automation_rules` shows `consecutiveFailures`/`disabledReason` —
the engine auto-disables a rule after too many consecutive failures, which `update_automation_rule`
with `enabled: true` clears on the next deliberate re-enable.

## Quick reference

| Situation | Do this |
| --- | --- |
| Rule should react to a specific board happening | `triggerType: "event"` (default) with `eventTypes`/`conditions` |
| Rule should fire on a clock ("every Monday at 9am") | `triggerType: "schedule"` with `scheduleCron`/`scheduleTimezone`, no `eventTypes`/`conditions` |
| Rule needs to produce a brand-new card, not mutate an existing one | `create_card` action — the natural first action for a schedule rule or a project-level event rule |
| Rule has no card to act on at all | Every action must be `create_card`/`run_project_command`; `cardId` becomes optional on `run_automation_rule` |
| Rule just created | Still `enabled: false` — review `triggerType`/`eventTypes`/`scheduleCron`/`actions`, then `update_automation_rule({ enabled: true })` |
| Want to test the rule's actions right now | `run_automation_rule` (skips matching/schedule, still respects cooldown/maxRunsPerCard) |
| Want to confirm the rule's matching is correct | `trigger_event` (goes through real `eventTypes`/`conditions`) |
| Rule seems to not be firing | `list_automation_runs` first (success/skipped/error), then `list_automation_rules` for `consecutiveFailures`/`disabledReason`/`nextRunAt` |
