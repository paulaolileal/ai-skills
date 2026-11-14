# Header variants and badge catalogue

Copy a header, then delete what does not apply. Every badge URL here needs its
placeholders replaced and the result opened once to confirm it renders.

## Contents

- [Variant A: full, with logo](#variant-a-full-with-logo)
- [Variant B: no logo](#variant-b-no-logo)
- [Variant C: minimal](#variant-c-minimal)
- [Badge catalogue](#badge-catalogue)
- [Private repositories](#private-repositories)
- [Colors](#colors)

## Variant A: full, with logo

For a product, service or sample with an existing logo and a document long enough to
need navigation.

~~~markdown
<!-- prettier-ignore -->
<div align="center">

<img src="./docs/images/logo.svg" alt="" align="center" height="80" />

# Project Name

*One line describing what it does*

[![Build](https://img.shields.io/github/actions/workflow/status/<org>/<repo>/<workflow>.yml?style=flat-square&label=Build)](https://github.com/<org>/<repo>/actions)
[![Node](https://img.shields.io/badge/Node.js->=20-3c873a?style=flat-square)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[Overview](#overview) • [Quick start](#quick-start) • [Configuration](#configuration) • [Deployment](#deployment-and-environments) • [Documentation](#documentation)

<img src="./docs/images/architecture.png" alt="System architecture" width="720" />

</div>
~~~

## Variant B: no logo

The default for internal services. Same block, no image. Do not compensate for the
missing logo with anything else.

~~~markdown
<!-- prettier-ignore -->
<div align="center">

# internal-service

*One line describing what it does*

[![Build](https://img.shields.io/badge/CI-CircleCI-343434?style=flat-square&logo=circleci&logoColor=white)](<pipeline-url>)
[![Lifecycle](https://img.shields.io/badge/Lifecycle-Experimental-orange?style=flat-square)](catalog-info.yaml)
[![Node](https://img.shields.io/badge/Node.js->=20-3c873a?style=flat-square)](https://nodejs.org)

[Overview](#overview) • [Quick start](#quick-start) • [Configuration](#configuration) • [Deployment](#deployment-and-environments) • [Documentation](#documentation)

</div>
~~~

## Variant C: minimal

A small library or internal tool, where a centered block would be more ceremony than the
document deserves. Left-aligned, badges under the title, a blockquote tagline.

~~~markdown
# package-name

[![npm](https://img.shields.io/npm/v/<package>?style=flat-square)](https://www.npmjs.com/package/<package>)
[![Build](https://img.shields.io/github/actions/workflow/status/<org>/<repo>/ci.yml?style=flat-square)](https://github.com/<org>/<repo>/actions)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

> One line describing what it does
~~~

## Badge catalogue

Keep to six. Pick one style suffix and use it on all of them.

### Build status

| Platform | URL |
| --- | --- |
| GitHub Actions | `https://img.shields.io/github/actions/workflow/status/<org>/<repo>/<workflow-file>.yml?style=flat-square&label=Build` |
| CircleCI | `https://img.shields.io/circleci/build/github/<org>/<repo>/<branch>?style=flat-square&label=Build` |
| GitLab CI | `https://img.shields.io/gitlab/pipeline-status/<project-path>?branch=<branch>&style=flat-square` |

### Version

| Registry | URL |
| --- | --- |
| npm | `https://img.shields.io/npm/v/<package>?style=flat-square` |
| PyPI | `https://img.shields.io/pypi/v/<package>?style=flat-square` |
| Docker Hub | `https://img.shields.io/docker/v/<org>/<image>?style=flat-square&sort=semver` |
| GitHub release | `https://img.shields.io/github/v/release/<org>/<repo>?style=flat-square` |

### Runtime and language

Static badges, since these state a constraint rather than query a service.

| Label | URL |
| --- | --- |
| Node.js | `https://img.shields.io/badge/Node.js->=20-3c873a?style=flat-square` |
| Python | `https://img.shields.io/badge/Python->=3.12-3776ab?style=flat-square` |
| Go | `https://img.shields.io/badge/Go->=1.22-00add8?style=flat-square` |
| TypeScript | `https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white` |
| Docker | `https://img.shields.io/badge/Docker-2496ed?style=flat-square&logo=docker&logoColor=white` |
| Kubernetes | `https://img.shields.io/badge/Kubernetes-326ce5?style=flat-square&logo=kubernetes&logoColor=white` |

### License

| Case | URL |
| --- | --- |
| Detected from the repository | `https://img.shields.io/github/license/<org>/<repo>?style=flat-square` |
| Stated | `https://img.shields.io/badge/License-MIT-blue?style=flat-square` |
| Internal, no license file | `https://img.shields.io/badge/License-Internal-lightgrey?style=flat-square` |

### Internal and catalog

| Label | URL |
| --- | --- |
| Backstage | `https://img.shields.io/badge/Backstage-Catalog-9bf0e1?style=flat-square` |
| Lifecycle | `https://img.shields.io/badge/Lifecycle-<Experimental\|Production\|Deprecated>-<color>?style=flat-square` |
| Owner | `https://img.shields.io/badge/Owner-<team>-blue?style=flat-square` |
| Docs | `https://img.shields.io/badge/Documentation-0a7ea4?style=flat-square` |

## Private repositories

> [!WARNING]
> shields.io queries GitHub, CircleCI and package registries **unauthenticated**. Against
> a private repository every dynamic badge renders as "invalid" or "repo not found" for
> every reader. On a private repository, use static badges only.

Static form:

```text
https://img.shields.io/badge/<label>-<message>-<color>?style=flat-square
```

Hyphens inside a label or message are escaped by doubling them (`--`), spaces by `_` or
`%20`. Link the badge to the internal CI, catalog or dashboard page so it still does
something when clicked.

## Colors

Use the technology's own brand color where there is one, so badges are recognizable at a
glance, and a neutral for everything else.

| Use | Value |
| --- | --- |
| Success, passing | `brightgreen` |
| Node.js | `3c873a` |
| TypeScript | `3178c6` |
| Python | `3776ab` |
| Go | `00add8` |
| Docker | `2496ed` |
| Kubernetes | `326ce5` |
| Neutral, informational | `blue` or `0a7ea4` |
| Warning, experimental | `orange` |
| Inactive, internal, unknown | `lightgrey` |
