# Discovery: turning a repository into a fact sheet

Read before drafting. The goal is a fact sheet where every entry has a file behind it.
A README is only as good as the accuracy of its commands, so treat this as evidence
gathering, not as a survey.

## Contents

- [The rule](#the-rule)
- [Pass 1: orientation](#pass-1-orientation)
- [Pass 2: identity and ownership](#pass-2-identity-and-ownership)
- [Pass 3: how it runs locally](#pass-3-how-it-runs-locally)
- [Pass 4: configuration](#pass-4-configuration)
- [Pass 5: how it ships](#pass-5-how-it-ships)
- [Pass 6: existing documentation](#pass-6-existing-documentation)
- [Pass 7: assets and branding](#pass-7-assets-and-branding)
- [The fact sheet](#the-fact-sheet)
- [Open questions](#open-questions)

## The rule

Never write a fact into the README that you did not read out of a file.

The tempting failures are all conventions that are true most of the time:
`npm install && npm start`, `make test`, "deploys on merge to `main`", "runs on port 3000".
Each one is wrong often enough that a reader who hits it stops trusting the whole
document. If you did not open the file, it is an open question.

## Pass 1: orientation

```bash
ls -A                      # top-level shape
git remote -v              # canonical repository URL, for links and badges
git branch --show-current  # and: git branch -r, to see which branches CI targets
find . -maxdepth 2 -name '*.md' -not -path './node_modules/*' | head -50
```

You are looking for the shape of the thing: monorepo or single app, which ecosystems
are present, whether there is a `docs/` tree and how big it is.

## Pass 2: identity and ownership

| File | Yields |
| --- | --- |
| `README.md` (existing) | Prior claims, all of which need re-verifying |
| `package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `*.csproj`, `pom.xml` | Canonical name, description, version, runtime version, scripts, dependencies |
| `catalog-info.yaml` (Backstage) | Owning team, system, lifecycle, component type, links |
| `CODEOWNERS` | Owning team or individuals, per path |
| `LICENSE` | The actual license. If a README claims a license and no file exists, that is a finding |
| `CHANGELOG.md` | Whether releases are tracked, and where |
| `.github/ISSUE_TEMPLATE/`, `PULL_REQUEST_TEMPLATE.md` | Contribution conventions |

For internal repositories, ownership matters more than for public ones: a reader who
gets stuck needs a team name and a channel, not a "contributions welcome" line.

## Pass 3: how it runs locally

This is the section readers use most, so verify it hardest.

| File | Yields |
| --- | --- |
| `Makefile`, `Justfile`, `Taskfile.yml` | The canonical commands. Prefer these over raw tool invocations when they exist |
| `package.json` `scripts`, `pyproject.toml` `[tool.poetry.scripts]` | Runnable entry points |
| `docker-compose.yml` | Services, images, ports, profiles, volumes, dependency order |
| `Dockerfile` | Base image, exposed ports, build args, runtime |
| `.devcontainer/`, `.github/codespaces` | A one-click alternative worth mentioning |
| `db/migrations/`, `db/init/`, `prisma/`, `alembic/` | Whether a migration or seed step is required before first run |
| `scripts/` | Helper scripts a reader will need (tunnels, seeding, local certs) |

Extract, for the fact sheet:

- The shortest command sequence from clean clone to running.
- Which optional pieces exist and how they are enabled (compose profiles, extra targets).
- Ports and local URLs, read from the compose file or config, never assumed.
- **How to verify it actually came up** — a health endpoint, an expected log line, a URL.
  Most READMEs stop at "run this" and leave the reader unsure whether it worked.

```bash
# Enumerate real targets and scripts rather than trusting the old README
grep -E '^[a-zA-Z0-9_-]+:' Makefile
node -e 'console.log(Object.keys(require("./package.json").scripts||{}).join("\n"))'
grep -nE '^\s{2}[a-z0-9_-]+:|ports:|profiles:|image:' docker-compose.yml
```

## Pass 4: configuration

`.env.example` is the primary source. Read `.env`, `.env.local` and similar files **only**
to confirm which variables exist — never copy a value out of them, and never quote one
in the README or in your report.

For each variable capture: name, whether it is required, its default, one line on what
it controls, and where a developer obtains it (a provider console, Vault, a teammate).
That last column is the one people actually need and it is almost always missing.

Cross-check against the config loader in code (search for `process.env`, `os.environ`,
`viper`, `Config` structs, or a zod/pydantic schema) — `.env.example` drifts, and
variables consumed by code but absent from the example file are a finding worth reporting.

## Pass 5: how it ships

| File | Yields |
| --- | --- |
| `.github/workflows/*.yml` | Pipelines, triggers, branches, environments, deploy steps |
| `.circleci/config.yml` | Same, for CircleCI. Note orbs — they often hide the deploy target |
| `.gitlab-ci.yml`, `azure-pipelines.yml`, `Jenkinsfile` | Same, other platforms |
| `charts/`, `helm/`, `k8s/`, `kustomize/` | Environments, namespaces, clusters, replica counts |
| `values.yaml` and `values-<env>.yaml` overlays | The environment list, and per-environment differences |
| `argocd/`, `.argocd-source*.yaml` | GitOps application names and sync behaviour |
| `terraform/`, `infra/`, `main.bicep`, `azure.yaml` | Provisioned infrastructure |

Extract: the environment table (name, branch, namespace or resource group, URL),
what triggers a deploy, what the pipeline does in order, and where secrets come from
(Vault path, sealed secret, CI variable group) — the path, never the secret.

Note when the pipeline does **not** cover something. Sidecar images pinned by hand in
a values file, or a service deployed manually, are exactly the facts a newcomer gets
wrong, and they belong in the README.

## Pass 6: existing documentation

Walk the whole `docs/` tree and any Markdown outside it.

```bash
find docs -name '*.md' | sort
for f in $(find docs -name '*.md'); do echo "== $f"; head -5 "$f"; done
ls *.md
```

For each file record: what it covers in one line, and whether it duplicates the README.
Three categories to watch for, because they change what you do next:

- **Duplicates** — a README section copy-pasted from a `docs/` file, or vice versa.
  The `docs/` file is usually the canonical one; the README keeps a summary and a link.
- **Agent knowledge** — files with tag/date frontmatter, notes written to be read by a
  coding assistant, `.cursor/rules`, `CLAUDE.md`, `AGENTS.md`. See `boundaries.md`.
- **Orphans** — Markdown in the repository root that nothing links to (reports,
  analyses, one-off notes). They are neither README nor docs until someone decides;
  propose a destination.

## Pass 7: assets and branding

```bash
find . \( -iname '*logo*' -o -iname '*icon*' -o -iname 'favicon*' \) \
  \( -name '*.svg' -o -name '*.png' -o -name '*.webp' -o -name '*.jpg' \) \
  -not -path './node_modules/*' -not -path './.git/*'
ls docs/images assets public static .github 2>/dev/null
```

Also look for an architecture diagram, a demo GIF, or screenshots — a hero image under
the title is worth more than a paragraph. If there is no diagram and the system has
more than two moving parts, write a mermaid diagram instead; GitHub renders it natively.

If there is no logo, there is no logo. Do not generate one, do not link an external
image, do not substitute an emoji. Mention the gap in the report if it seems worth
raising.

## The fact sheet

Assemble before drafting. If a row is empty, it is an open question, not a blank to fill
with a plausible guess.

```markdown
- Name / canonical repo URL:
- One-line description:
- Owning team / contact channel:
- Lifecycle (experimental, production, deprecated):
- Problem it solves, in the words of the code and existing docs:
- Components and how they connect:
- Prerequisites (tools + versions):
- Shortest path to running locally:
- How to verify it is up:
- Environment variables (name, required, default, purpose, source):
- Test command:
- Environments (name, branch, namespace/cluster, URL):
- Deploy trigger and pipeline steps:
- Secret source:
- docs/ inventory (path -> one line):
- Agent knowledge files:
- Orphan files:
- Logo / diagram / demo assets:
- License:
- Documentation language:
```

## Open questions

Typical things a repository does not tell you, worth asking rather than inventing:

- Who to contact when it breaks, and on which channel.
- Whether the service is actually in production, and its URL.
- Why the project exists, in business terms, when only the mechanics are documented.
- Whether an undocumented script or directory is still in use or is dead weight.
- Which of two conflicting instructions in the old documentation is the current one.

Ask these at the end, in one batch, alongside the relocation proposal. Do not block the
draft on them.
