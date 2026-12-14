---
name: agent-board-automation-rules
description: This skill should be used whenever Agent Board MCP's automation-rule tools are available (`create_automation_rule`, `update_automation_rule`, `list_automation_rules`, `delete_automation_rule`, `run_automation_rule`, `list_automation_runs`, `trigger_event`, `list_event_types`) — proposing, editing, testing or debugging a rule that reacts to board events or fires on a schedule. Covers choosing `triggerType` set to `"event"` (the default, matching `eventTypes`/`conditions` against the event bus) vs `triggerType` set to `"schedule"` (`scheduleCron`/`scheduleTimezone` instead of `eventTypes`/`conditions`, for a rule that fires on a clock instead of reacting to anything); using the `create_card` action as a rule's first (or only) action when the rule has no fixed target card — typical of a scheduled rule that needs to spin up a fresh card each run, as opposed to `move_card`/`add_label`/`set_priority`/etc. which all mutate a card the rule is already anchored to; every rule (event- or schedule-triggered) being born with `enabled` false and needing a human review via `update_automation_rule` before it has real side effects, which matters even more for a schedule rule since an enabled cron fires unattended on its own cadence rather than waiting for something to happen; testing a rule's actions directly with `run_automation_rule` (skips matching entirely, still respects cooldown/maxRunsPerCard) versus exercising the real event/condition matching with `trigger_event`; and reading `list_automation_runs` (and a listed rule's `nextRunAt`/`lastRunAt`/`consecutiveFailures`/`disabledReason`) to debug why a rule did, didn't, or won't fire. Triggers include proposing a new automation rule, deciding between a scheduled job and an event reaction, wanting a rule to create a new card periodically or on an event with no obvious target card, reviewing a rule before enabling it, testing a rule without waiting for the real trigger, and a rule that silently isn't firing.
---

# Agent Board — Automation Rules

An automation rule is "quando X acontece (ou quando o relógio bate), faça Y" on top of the
project's event bus (`agent_board.events`). `list_event_types` gives the full event catalog (each
entry's description says whether it's already wired to actually emit). Rule tools are
admin/owner-only — RLS rejects anyone else, regardless of what the agent's own prompt asks for.

## `triggerType`: reacting to an event vs firing on a schedule

`triggerType` defaults to `"event"` — the long-standing behavior, kept for backward compatibility
with every rule created before `"schedule"` existed:

- `"event"` (default) — the rule fires when one of `eventTypes` (or `"*"` for any) is published on
  the bus, and its optional `conditions` (column/priority/labelNames/actor/source — each field's
  own array is OR'd, the fields themselves are AND'd) all match. Use this for "when this specific
  thing happens on a card (or project-wide), do that".
- `"schedule"` — the rule fires on a clock instead of reacting to anything. It takes `scheduleCron`
  (cron expression) and `scheduleTimezone` instead of `eventTypes`/`conditions` — passing
  `eventTypes`/`conditions` alongside `"schedule"`, or omitting `scheduleCron`/`scheduleTimezone`
  with `"event"` (or its default), is a contradiction the tool rejects.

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

## `create_card` as an action with no fixed target card

Every other action type (`move_card`, `add_label`, `remove_label`, `set_priority`, `add_comment`)
mutates a card the rule is already anchored to — the card whose event triggered the rule, or the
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
