# Structure: the canonical section spec

## Contents

- [Order and required sections](#order-and-required-sections)
- [1. Header block](#1-header-block)
- [2. Lead paragraph](#2-lead-paragraph)
- [3. Overview](#3-overview)
- [4. Features](#4-features)
- [5. Prerequisites](#5-prerequisites)
- [6. Quick start](#6-quick-start)
- [7. Running locally](#7-running-locally)
- [8. Configuration](#8-configuration)
- [9. Usage and API](#9-usage-and-api)
- [10. Project structure](#10-project-structure)
- [11. Testing](#11-testing)
- [12. Deployment and environments](#12-deployment-and-environments)
- [13. Troubleshooting](#13-troubleshooting)
- [14. Documentation map](#14-documentation-map)
- [15. Contributing](#15-contributing)
- [16. Ownership and support](#16-ownership-and-support)
- [17. License](#17-license)
- [The runbook smell](#the-runbook-smell)
- [Adapting by repository type](#adapting-by-repository-type)

## Order and required sections

The order is fixed. A reader scanning a second repository should find the same thing in
the same place. Omit a section that does not apply; never reorder to make it fit.

| # | Section | Required when |
| --- | --- | --- |
| 1 | Header block | Always |
| 2 | Lead paragraph | Always |
| 3 | Overview | Always |
| 4 | Features | Library, CLI, or user-facing product |
| 5 | Prerequisites | The repository is runnable |
| 6 | Quick start | The repository is runnable |
| 7 | Running locally | The repository is runnable and quick start is not the whole story |
| 8 | Configuration | Anything is configurable |
| 9 | Usage and API | It exposes an interface others call |
| 10 | Project structure | More than four meaningful top-level directories |
| 11 | Testing | Tests exist |
| 12 | Deployment and environments | It is deployed anywhere |
| 13 | Troubleshooting | Known recurring failures exist |
| 14 | Documentation map | A `docs/` tree exists |
| 15 | Contributing | Contributions are expected |
| 16 | Ownership and support | Internal or team-owned repository |
| 17 | License | Always |

Sections 5 to 8 and 12 are the ones people come back for. They must be complete in the
README itself, not delegated to a link.

## 1. Header block

A centered block: logo if one exists, `# Title`, an italic one-line tagline, badges,
a navigation line for longer documents, and a hero image, diagram or demo GIF if one
exists. Mechanics and ready-made variants: `style.md` and `assets/header-and-badges.md`.

The tagline is one line, no period, and describes the thing rather than praising it.
"Synchronizes inventory between the warehouse system and the online store" — not
"A powerful, modern solution for inventory management".

Do not put a table of contents here. The navigation line covers five to seven anchors;
GitHub renders its own outline button for the rest.

## 2. Lead paragraph

Two to four sentences, immediately after the header block, outside the centered div.
Answer: what this is, who it is for, and what problem it removes. Name the concrete
technologies, because that is what tells a reader whether they are in the right place.

Do not open with "This repository contains". Do not restate the tagline.

## 3. Overview

The section a reader uses to build a mental model.

- Why the system exists — the business or engineering problem, in two or three sentences.
  If the repository replaced something, or was built to avoid a cost, say so; it explains
  more design decisions than a diagram does.
- How it works end to end — the request or data path, named component by named component.
- A diagram: an existing image if the repository has one, otherwise a mermaid block.
- A component table when there is more than one moving part:

  | Component | Technology | Location | Role |
  | --- | --- | --- | --- |

Keep it to about 25 lines. Architecture rationale, alternatives considered and ADRs
belong in `docs/`.

## 4. Features

Only for libraries, CLIs and products, where "what can it do" is the reader's question.
A service that one team operates does not need it — the Overview already answered it.

Bulleted, each starting with a bold capability then a short clause. Six to ten items.
Describe capabilities, not aspirations: no "blazing fast", no "enterprise-grade".

## 5. Prerequisites

Tools with versions, as a list. Version constraints must come from `engines`,
`.nvmrc`, `.tool-versions`, `go.mod`, `python_requires` or the Dockerfile — not from
what happens to be installed on your machine.

Include accounts and access as prerequisites when they gate a first run: a cloud
subscription, a VPN, an API key from a specific console, membership of a group. Those
block newcomers far more often than a missing runtime does.

## 6. Quick start

The shortest real path from clean clone to something running, as one copy-pasteable
block. Four to six commands. It may be a happy path with defaults that hides options —
that is the point.

```bash
git clone <repo-url>
cd <repo>
cp .env.example .env
make up
```

Follow it with what the reader should now see: a URL, a port, an expected log line, a
health check. Without that line the reader cannot tell success from silence.

If the quick start genuinely requires credentials that cannot be defaulted, say so in a
`> [!IMPORTANT]` admonition and point at the section that explains how to obtain them.

## 7. Running locally

The full version: what the quick start skipped. Optional services and how to enable
them, the migration or seed step, watch mode, how to run one component without the rest,
how to reach the database or admin UI, how to reset state, how to shut down.

Present the real commands as a table when there are more than a handful:

| Command | What it does |
| --- | --- |

Do not turn this into a first-time environment setup tutorial. Creating an OAuth app,
registering a webhook, provisioning a tunnel, generating certificates — all of that is
one line plus a link into `docs/`. See [the runbook smell](#the-runbook-smell).

## 8. Configuration

A table, one row per environment variable:

| Variable | Required | Default | Description | Source |
| --- | --- | --- | --- | --- |

`Source` is where a developer gets the value: "Vault `secret/x/y`", "GitHub App settings
page", "Google AI Studio", "generate with `openssl rand -hex 32`". This column is the
reason the section is useful and it is the one most READMEs omit.

Group into subsections when there are more than about fifteen variables (application,
database, integrations, observability). This section is allowed past the 30-line
guidance: a complete variable table is exactly what the reader came for, and splitting
it across the README and `docs/` means they have to check both to know what is required. Values never appear — not even example ones that
look harmless. Non-secret defaults that are already in `.env.example` are fine in the
`Default` column.

## 9. Usage and API

For a library or CLI: the two or three calls that cover most use, with real code. Full
option reference goes to `docs/`.

For a service: an endpoint table, one line each, plus one worked `curl` example.

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |

Request and response schemas, error codes and edge cases go to `docs/`, linked from here.

## 10. Project structure

A table of top-level directories, one line each. Only include what a reader needs to
navigate; skip `node_modules`, build output and config noise.

| Path | Contents |
| --- | --- |

Include non-obvious directories that carry meaning — a `prompts/` directory, a `schemas/`
directory, an `examples/` directory — because their existence is itself information.

## 11. Testing

How to run the suite, how to run one test, what kinds of tests exist, and anything
required first (a running database, fixtures, a compose profile). Coverage thresholds and
CI gating belong here only if a contributor will hit them.

## 12. Deployment and environments

The section that separates a README from a tutorial. Include:

- An environment table:

  | Environment | Branch | Namespace or resource group | URL |
  | --- | --- | --- | --- |

- What triggers a deploy, exactly: which branch, which event, whether it is automatic.
- What the pipeline does, in order, in three or four bullets. Name the CI platform.
- Where secrets come from — the mechanism and the path, never a value.
- What the pipeline does **not** cover: images pinned by hand, manual steps, dependencies
  deployed from another repository. This is the highest-value paragraph in the section
  and it is almost always missing.
- Rollback: one line plus a link to the runbook.

Full deploy runbooks, incident procedures and infrastructure detail go to `docs/`.

## 13. Troubleshooting

Only the three to five failures people actually hit, each as symptom then fix, then a
link to a fuller guide. If there is nothing recurring, omit the section rather than
inventing entries.

## 14. Documentation map

The index that makes the rest of the repository findable. One row per document, and the
one-line description has to say what the document answers, not restate its filename.

| Document | What it covers |
| --- | --- |

Group by audience when the tree is large (setup, operations, reference, background).
Every file in `docs/` should appear here or be a candidate for deletion — an unlisted
document is one nobody reads. Files that are pure historical record (experiment logs,
dated reports) can be covered by a single row pointing at the directory.

## 15. Contributing

Short. Branch naming, commit convention, how to open a pull request, what CI enforces.
Three to six lines, or a link to `CONTRIBUTING.md` when one exists. Do not paste a code
of conduct into the README.

## 16. Ownership and support

For internal repositories this outranks the license. Owning team, contact channel,
on-call or escalation path, and the service catalog entry if there is one. Take it from
`catalog-info.yaml` and `CODEOWNERS`; ask if neither exists.

## 17. License

One or two lines naming the license, linked to the `LICENSE` file.

If the README claims a license and no `LICENSE` file exists, do not carry the claim
forward silently — write what is true (for example, that the repository is internal and
unlicensed for external use) and flag it in the report.

## The runbook smell

The most common reason a README is too long: a numbered, first-time-only setup procedure
has been written into it. Registering a GitHub App, configuring a webhook tunnel,
provisioning cloud resources by hand, a manual QA checklist, a migration plan away from
a previous tool.

The test: **would a returning developer read this again?** If it is done once and never
revisited, it is `docs/`. The README keeps a single line:

```markdown
Local webhook delivery needs a tunnel. See [webhook tunnel setup](docs/tunnel.md).
```

The same test applies to any section that has grown past about 30 lines, and to any
numbered list running past step 5.

It does **not** apply to a table with one row per real thing. Twenty environment
variables are twenty rows, and the section is long because the system is. Prose,
numbered procedures and code dumps are what get compressed.

## Adapting by repository type

| Type | Emphasis | Usually omit |
| --- | --- | --- |
| Internal service | Overview, configuration, deployment, ownership, troubleshooting | Features, contributing |
| Library or SDK | Features, installation, usage, API | Deployment, running locally |
| CLI tool | Features, installation, usage with real examples | Project structure, deployment |
| Monorepo | Project structure, per-package table, shared workflows | Deep per-package usage, which belongs in each package README |
| Infrastructure | Environments, what is provisioned, apply and rollback | Features, testing |
| Sample or template | Overview, quick start, what to change first, deploy | Ownership, troubleshooting |

Whatever the type, sections 1, 2, 3 and 17 are always present.
