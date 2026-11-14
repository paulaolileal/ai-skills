# Boundaries: README, docs/, and AI knowledge

## Contents

- [The three audiences](#the-three-audiences)
- [The duplication rule](#the-duplication-rule)
- [Decision table](#decision-table)
- [How to compress a section](#how-to-compress-a-section)
- [Identifying AI knowledge](#identifying-ai-knowledge)
- [Orphan files](#orphan-files)
- [Organizing docs/](#organizing-docs)
- [The relocation proposal](#the-relocation-proposal)

## The three audiences

Each destination has one reader and one question.

**README — a person who just arrived.** "What is this, and how do I get it running?"
They will read it once, linearly, and then use it as a reference for a handful of
commands. They should not need to open another file to run the project or understand
what it is for.

**docs/ — a person doing one specific thing.** "How do I set up the GitHub App?"
"What does this endpoint return on a 422?" "How do I roll back?" They arrive with a
question, follow a link, and leave. Depth is welcome; length is fine.

**AI knowledge (`CLAUDE.md`, `AGENTS.md`, `.cursor/rules/`) — a coding agent about to
edit the repository.** "What will I get wrong here if nobody tells me?" It is not a
description of the product. It is the set of constraints, conventions and traps that
are not visible from the code being edited.

A fact that serves two audiences is written twice, at two levels of detail. That is
correct, not redundant.

## The duplication rule

> [!IMPORTANT]
> The README may repeat any fact from `docs/`, but only as a compressed summary of at
> most five lines plus a link. Each detail has exactly one canonical location, and it is
> not the README.

Repeating is the point: a reader should learn what the environment variables are, how
to run the thing, and how it deploys without leaving the page. What is forbidden is
**copying a `docs/` section verbatim**, because two copies drift, and the reader cannot
tell which one is current.

Applying it:

- Detail lives in one place. The README carries the shape of it and a link.
- When the same paragraph exists in both, delete the README copy and write a summary.
- When the README copy is better than the `docs/` original, move the good text into
  `docs/` and summarize in the README. Do not leave the better version in the wrong place.
- When a fact exists only in the README and it is deep, propose a new `docs/` file rather
  than deleting the content.

## Decision table

| Content | README | docs/ | AI knowledge |
| --- | --- | --- | --- |
| What the repository is, why it exists | Canonical | No | Link only |
| Owning team, contact channel, escalation | Canonical | No | Link only |
| Architecture overview, component roles | Summary and diagram | Deep dive, ADRs, rationale | No |
| Prerequisites and versions | Canonical | No | Yes, if it constrains edits |
| Shortest path to running locally | Canonical | Variants, other operating systems | Link only |
| First-time environment setup (OAuth app, tunnel, certs, cloud provisioning) | One line and a link | Canonical | No |
| Environment variable names, purpose, source | Table | Provisioning detail, Vault paths, rotation | No |
| Environment variable values, secrets, tokens | Never | Never | Never |
| Command reference (make targets, scripts) | The ones people use | Exhaustive list | The ones an agent must run |
| How to verify the app came up | Canonical | No | Yes |
| API endpoint list | One line each and a link | Full contract, schemas, error codes | No |
| Library usage, common calls | Two or three examples | Full option reference | No |
| Environment table, deploy trigger, pipeline steps | Canonical summary | Full runbook, rollback, incident procedure | No |
| What CI does not cover, manual steps | Canonical | Detail | Yes, if it affects edits |
| Test command | Canonical | Test strategy, fixtures, coverage policy | Canonical for "run this before committing" |
| Coding conventions, formatting, lint rules | No | `CONTRIBUTING.md` | Canonical |
| Files not to edit, generated code, vendored code | No | No | Canonical |
| Traps an agent would fall into | No | No | Canonical |
| Preferred libraries and patterns for this codebase | No | `CONTRIBUTING.md` | Canonical |
| Architecture decisions and alternatives considered | No | Canonical | No |
| Experiment logs, calibration runs, benchmark rounds | No | Canonical, or archive | No |
| Migration plans away from a previous tool | No | Canonical | No |
| Changelog and release history | Link only | `CHANGELOG.md` | No |
| Troubleshooting | Top three to five | Full guide | Yes, for failures an agent will hit |
| Product prompts, model instructions (`prompts/`) | Named in project structure | Explained if the behaviour needs it | Link only |
| Database schema | No | Canonical | Link only |
| Roadmap, backlog, meeting notes | No | No, use the tracker | No |

## How to compress a section

The mechanical version, for update mode:

1. Read the section and find the one sentence a newcomer needs.
2. Find or propose the `docs/` file that holds the rest.
3. Replace the section with that sentence, the single most useful command if there is
   one, and the link.

Before, 40 lines walking through registering a GitHub App:

```markdown
## 1. Create the GitHub App

1. Go to Settings > Developer settings > GitHub Apps > New GitHub App
2. Set the name to ...
   [37 more lines]
```

After, in Running locally:

```markdown
The worker authenticates as a GitHub App. Create one and note its ID, private key and
webhook secret — see [GitHub App setup](docs/github-app/README.md).
```

The information did not disappear. It moved to where someone who needs it will look for
it, and stopped competing for attention with the commands people run daily.

## Identifying AI knowledge

Signals that a Markdown file is agent material rather than human documentation:

- Frontmatter with `tags`, `date` or `title` on a note that reads like a memory entry.
- It records an environment discovery ("the staging cluster is X", "local clones live
  in Y") rather than explaining a system.
- It is written as instruction to an assistant: "always run X before Y", "do not modify Z".
- It lives in `.cursor/rules/`, `.github/copilot-instructions.md`, `CLAUDE.md`, `AGENTS.md`,
  or an undirectory-linked `docs/knowledge/`.
- Nothing in the repository links to it.

What to do with them:

- Genuinely agent guidance, and durable: propose consolidating into `CLAUDE.md` or
  `AGENTS.md` at the repository root. One file that an agent loads beats a directory
  nothing points at.
- Human documentation that ended up in a knowledge directory: propose moving into `docs/`
  and listing it in the documentation map.
- Stale environment notes: flag for deletion, with the reason. Do not delete them
  yourself.

`CLAUDE.md` should point at the README for what the project is, and then only add what
the README does not say. Restating the project description in an agent file gives you
two documents to keep in sync and no extra information.

## Orphan files

Markdown in the repository root that nothing links to — reports, analyses, one-off
investigations, drafts. They are common in repositories that grew fast.

For each one, propose exactly one of:

- Move into `docs/` and add it to the documentation map, if it still has value.
- Move into a dated archive directory such as `docs/archive/`, if it is a historical
  record worth keeping but not worth indexing individually.
- Delete, if it is superseded.

Never leave one unaddressed and never move one without approval. An unmentioned orphan
is how the mess regrows.

## Organizing docs/

When proposing relocations, propose a shape too. A flat directory of twenty files is as
hard to navigate as no directory at all.

| Group | Holds |
| --- | --- |
| `docs/setup/` | First-time procedures: accounts, apps, tunnels, credentials |
| `docs/guides/` | Task-oriented how-tos for recurring work |
| `docs/reference/` | API contracts, schemas, configuration reference, database schema |
| `docs/operations/` | Deploy runbooks, rollback, monitoring, incident response |
| `docs/decisions/` | ADRs and design rationale |
| `docs/archive/` | Experiment logs, dated reports, superseded material |

Adopt the repository's existing convention if it already has a working one. Do not
propose a reorganization of `docs/` that is larger than the README work itself unless
the user asked for it; suggest it and let them choose.

## The relocation proposal

The output of classification. A table, in the final report, never applied without
approval:

| From | To | Action | Why |
| --- | --- | --- | --- |
| `README.md` section "1. Create the GitHub App" | `docs/github-app/README.md` | Drop from README | Already documented there, near-verbatim duplicate |
| `README.md` section "9. Migrating from the legacy queue" | `docs/migration/legacy-queue.md` | Drop from README | Migration plan, already documented there |
| `relatorio-cli-review.md` (root) | `docs/archive/` | Move | One-off report, nothing links to it |
| `docs/knowledge/*.md` | `CLAUDE.md` | Consolidate | Agent environment notes, not human documentation |

Pair it with the open questions list. Then stop.
