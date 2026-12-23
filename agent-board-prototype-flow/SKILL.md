---
name: agent-board-prototype-flow
description: This skill should be used whenever an Agent Board card has prototypeFirst enabled — before writing any real code, when deciding between a from-scratch mockup and a screenshot-annotation page, before calling the publish_prototype MCP tool, right after calling it, and when a session resumes after a prototype review. Triggers include a card requiring a visual prototype gate, a card whose attachments include a screenshot asking for adjustments to an existing screen, being about to publish or republish a prototype Artifact, or a session being resumed with a prototype approval/feedback follow-up message.
---

# Agent Board — Visual Prototype Flow

When a card has `prototypeFirst` set (see [`agent-board-using-card`](../agent-board-using-card/SKILL.md)), the session must publish a visual-only Claude Artifact and get human approval before writing any real implementation code. This skill covers the full loop: which kind of prototype to build, how to publish it, why the turn must stop right after, and what to do on each resume.

## 1. Decide which of the two prototype shapes applies

Read the card's instructions/attachments first — there is no separate field for this, you decide from content:

- **New component/screen described in text** → build a **static** Claude Artifact: plain HTML/CSS mockup, no real logic, no real data integration, no backend calls. It only needs to *look* like the real thing.
- **Adjustment to an existing screen, with a screenshot attached asking for changes** → build an **interactive annotation** Artifact instead (see §3). Do not build a static redesign mockup for this case — the reviewer needs to point at specific spots on the existing screen, not look at a new draft.

## 2. Static mockup: reuse the target repo's real design system

Before drawing anything, read the **destination repository's** own design system — not Agent Board's, not a generic one:

- Tailwind config (`tailwind.config.*`), CSS variables / theme tokens, global stylesheet.
- Existing components in the repo (buttons, cards, inputs, nav) — match their shapes, spacing, and naming instead of inventing new ones.

Then load the `frontend-design` skill and call the claude-artifacts MCP's `guide` tool (`topic: "design"`) before publishing — together they cover aesthetic direction and Artifact-specific design fundamentals. Skipping this and defaulting to generic styling defeats the point of the prototype: a reviewer approving something that doesn't resemble the real app isn't approving anything useful.

## 3. Screenshot-adjustment case: interactive pin annotation

When the card is about adjusting an existing screen (print attached, asking for changes), publish a page that:

1. Shows the attached screenshot at full width.
2. Lets the reviewer click anywhere on it to drop a numbered pin.
3. Opens a text field per pin for the reviewer to describe what should change at that spot.
4. Persists every pin (position + number + text) so it survives a page reload and so you can read it back later.

Persistence must use the Artifact's `db` runtime capability — call the claude-artifacts MCP's `describe_capabilities` tool **before** declaring the capability or writing any `window.claude.*` call. Do not build a separate annotation widget inside Agent Board itself; the Artifact's own `db` is the mechanism (see "Why Artifact, not a custom viewer" below).

For this case, the `note` passed to `publish_prototype` must ask the reviewer to **mark adjustment points**, not to approve a finished result — the prototype at this stage is a blank canvas for feedback, not something to sign off on yet.

## 4. Publish via `publish_prototype` — never duplicate the link with `add_card_comment`

```json
publish_prototype({
  "projectId": "<project-id>",
  "cardId": "<card-id>",
  "url": "<published Claude Artifact URL>",
  "note": "Ajustes aplicados: botão maior, espaçamento reduzido — revise de novo"
})
```

This single call records the Artifact URL on the card, resets its approval back to "Não" (every publish or republish needs a fresh human review — nothing you do can grant it yourself), and posts `note` as a visible comment. Because the comment is already posted by the tool, calling `add_card_comment` with the same link afterwards is a duplicate — never do it.

## 5. Stop the turn right after calling `publish_prototype`

Do not loop checking for approval, poll the Artifact, or try to keep working on something else "while waiting." The runner pauses/resumes the session automatically once a human reviews it (see `docs/ai-knowledges/prototipacao-visual.md` in `agent-board` for the pause/resume mechanism). Continuing past this point before a review lands is wasted work: the review may ask for changes to exactly what you just built.

## 6. On resume: read the verdict and act accordingly

The follow-up message on resume says whether the prototype was approved:

- **Approved** → proceed to the real implementation now, using the prototype (and, for the annotation case, the pins read back from the Artifact's `db`) as the reference. If the marked adjustment points turn out large/numerous enough to be worth separating, split them into new cards (`create_card` + `prerequisiteCardId`, chaining dependent ones — see [`agent-board-using-card`](../agent-board-using-card/SKILL.md)) and repeat this same prototype flow on each one before implementing; resolve directly on this card when the adjustments are small.
- **Not approved** → read the Artifact's comments (and, for the annotation case, the saved pins), adjust the prototype, and publish the new version again via `publish_prototype` on the **same `url`** — it is still an update to the same Artifact, not a new one. Then stop the turn again, back to step 5.

## Why Artifact, and not a custom viewer inside Agent Board

Building mockup hosting/rendering inside Agent Board itself was considered and rejected: generation and iteration always depend on a live agent session anyway (it's the one reading the target repo's real design system), so there's no decoupling win — only the cost of reimplementing arbitrary-HTML sandboxing (a real XSS surface) and an anchored-comment system, both of which the Artifact already provides. The same reasoning applies to the screenshot-annotation case: an interactive Artifact with the `db` capability, not a bespoke annotation component inside the board.

## Quick reference

| Situation | Do this | Not this |
| --- | --- | --- |
| New component/screen described in text | Static Artifact mockup, no real logic, reusing the target repo's real design system | A generic mockup ignoring the repo's actual styles |
| Screenshot attached asking for adjustments | Interactive Artifact: screenshot + numbered pins + text field per pin, persisted via `db` | A redesign mockup, or an annotation widget inside Agent Board |
| Prototype ready for review | `publish_prototype` with the Artifact URL and a short note | Also posting the link via `add_card_comment` |
| Right after `publish_prototype` | Stop the turn | Looping to check for approval |
| Resumed, approved | Implement for real, using the prototype/pins as reference; split into subcards if adjustments are large | Re-publishing another prototype, or ignoring the pins |
| Resumed, not approved | Read comments/pins, adjust, republish on the same `url`, stop again | Publishing a brand-new Artifact URL, or continuing without a new review |
