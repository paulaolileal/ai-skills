<!--
  README template. Start here, then delete every instruction comment before shipping.

  Rules: no emoji anywhere. GFM only. One language throughout, matching the repository.
  Target ~250 lines; a section past ~30 lines belongs in docs/ with a summary here.
  Delete any section that does not apply. Never reorder the ones that remain.
  See references/structure.md for what belongs in each section.
-->

<!-- prettier-ignore -->
<div align="center">

<!-- Logo only if the repository has one. Delete this line if it does not. height 64-96. -->
<img src="./docs/images/logo.svg" alt="" align="center" height="80" />

# Project Name

*One line saying what this does, no period*

<!-- Up to six badges, one style family. Static badges on private repositories. -->
[![Build](https://img.shields.io/badge/build-passing-brightgreen?style=flat-square)](<ci-url>)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

<!-- Navigation only at six or more sections. Verify every anchor. -->
[Overview](#overview) • [Quick start](#quick-start) • [Configuration](#configuration) • [Deployment](#deployment-and-environments) • [Documentation](#documentation)

<!-- Hero image, demo GIF or architecture diagram, only if one already exists. -->

</div>

<!--
  Lead paragraph: two to four sentences, outside the div.
  What it is, who it is for, what problem it removes. Name the real technologies.
  Do not start with "This repository contains".
-->
Lead paragraph.

## Overview

<!--
  Why it exists (the problem, in business or engineering terms), then how it works
  end to end, component by component. Diagram: an existing image, or mermaid.
  About 25 lines. Rationale and ADRs go to docs/.
-->

```mermaid
flowchart LR
  A[Client] --> B[Service]
  B --> C[(Database)]
```

| Component | Technology | Location | Role |
| --- | --- | --- | --- |
|  |  |  |  |

## Features

<!--
  Libraries, CLIs and products only. Delete for an internal service.
  Six to ten items, bold capability then a short clause. No marketing adjectives.
-->

- **Capability** - what it does for the reader.

## Prerequisites

<!--
  Tools with versions, taken from engines / .nvmrc / .tool-versions / go.mod / Dockerfile.
  Include access prerequisites: accounts, VPN, group membership, API keys.
-->

- [Tool](https://example.com) version X or later
- Access to <system>, requested via <path>

## Quick start

<!-- Shortest real path from clean clone to running. Four to six commands. -->

```bash
git clone <repo-url>
cd <repo>
cp .env.example .env
<start-command>
```

<!-- Then say what the reader should now see. Never omit this line. -->
The app is available at <url>. Check it is up with `<health-check-command>`.

> [!IMPORTANT]
> Delete this admonition unless the quick start genuinely needs credentials that cannot
> be defaulted. If it does, say which, and link to where they come from.

## Running locally

<!--
  What the quick start skipped: optional services, migrations and seeds, watch mode,
  running one component alone, reaching the database, resetting state, shutting down.
  First-time setup procedures go to docs/ with a one-line pointer here.
-->

| Command | What it does |
| --- | --- |
| `<command>` |  |

## Configuration

<!--
  One row per variable. Source is where a developer gets the value, and it is the
  column that makes this section useful. Names and descriptions only, never values.
  Group into subsections past ~15 variables.
-->

| Variable | Required | Default | Description | Source |
| --- | --- | --- | --- | --- |
| `VAR_NAME` | Yes | - |  | Vault `<path>` |

## Usage

<!--
  Library or CLI: the two or three calls that cover most use.
  Service: an endpoint table plus one worked example. Full contract goes to docs/.
-->

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
|  |  |  |  |

```bash
curl -X POST <url>/<path> \
  -H 'Content-Type: application/json' \
  -d '{"key": "value"}'
```

## Project structure

<!-- Top-level directories a reader needs to navigate. Include the non-obvious ones. -->

| Path | Contents |
| --- | --- |
| `<dir>/` |  |

## Testing

<!-- How to run the suite, how to run one test, what has to be running first. -->

```bash
<test-command>
```

## Deployment and environments

<!--
  The environment table, the deploy trigger, the pipeline in three or four bullets,
  where secrets come from, and what the pipeline does NOT cover. Runbooks go to docs/.
-->

| Environment | Branch | Namespace | URL |
| --- | --- | --- | --- |
|  |  |  |  |

Deploys are triggered by <event> on <branch>. The pipeline:

1. Step
2. Step

Secrets come from <mechanism> at <path>.

> [!NOTE]
> State here what the pipeline does not handle: images pinned by hand, manual steps,
> dependencies deployed from another repository. Delete the admonition if there are none.

Rollback: see [<runbook>](docs/<path>.md).

## Troubleshooting

<!-- Three to five real recurring failures, symptom then fix. Omit the section if there are none. -->

**Symptom.** Fix, in one or two lines.

See the [troubleshooting guide](docs/<path>.md) for more.

## Documentation

<!--
  The index that makes the rest of the repository findable.
  Describe what each document answers, not what it is named.
-->

| Document | What it covers |
| --- | --- |
| [<title>](docs/<path>.md) |  |

## Contributing

<!-- Three to six lines, or a link to CONTRIBUTING.md. Branch naming, commits, PR flow, CI gates. -->

## Ownership and support

<!-- Internal repositories: team, channel, escalation, catalog entry. Take it from catalog-info.yaml and CODEOWNERS. -->

Maintained by <team>. Questions and issues: <channel>.

## License

<!-- Name the license and link the file. If no LICENSE file exists, say what is actually true. -->

[MIT](LICENSE)
