# Style: GFM, header, badges, and formatting rules

## Contents

- [No emoji](#no-emoji)
- [Admonitions](#admonitions)
- [The header block](#the-header-block)
- [Logos and icons](#logos-and-icons)
- [Badges](#badges)
- [Images and diagrams](#images-and-diagrams)
- [Code blocks](#code-blocks)
- [Tables](#tables)
- [Collapsible sections](#collapsible-sections)
- [Links](#links)
- [Headings and anchors](#headings-and-anchors)
- [Language and tone](#language-and-tone)
- [Placeholders](#placeholders)

## No emoji

None. Not in headings, list items, table cells, badge labels, admonition text, section
dividers, or a "star this repo" line. Not GitHub shortcodes either — `:rocket:`,
`:dash:`, `:star:` render as emoji and are equally out.

The replacement is structure: an admonition where you wanted a warning sign, a bold lead
word where you wanted a bullet icon, a table where you wanted a decorated list. GFM
admonitions render their own icon, which is why they cover the legitimate use.

Check with both greps, since the two forms fail differently:

```bash
grep -nP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B00}-\x{2BFF}\x{FE0F}\x{2190}-\x{21FF}\x{2900}-\x{297F}]" README.md
grep -nE ':[a-z0-9_+-]{2,}:' README.md
```

The second grep also matches things like `http://` fragments and `secret/path:key`, so
read the hits rather than trusting the count.

## Admonitions

Five types, exact syntax, nothing else:

~~~markdown
> [!NOTE]
> Worth knowing, but the reader succeeds without it.

> [!TIP]
> An optional shortcut or a better way.

> [!IMPORTANT]
> Skip this and the thing will not work.

> [!WARNING]
> Risk of failure, breakage, or wasted time.

> [!CAUTION]
> Risk of data loss, cost, or damage that is hard to undo.
~~~

Rules that keep them meaningful:

- At most one per section. Two in a row is noise; the second one stops being read.
- Never for ordinary prose. If the sentence would survive as a plain paragraph, make it one.
- One to three lines. A long admonition is a section wearing a costume.
- Multi-paragraph needs a bare `>` between paragraphs, and every line prefixed with `>`.
- The type name is uppercase and the block must start the line. `> [!Note]` does not render.
- Do not nest a fenced code block inside an admonition unless it is a single short
  command; indentation inside blockquotes is fragile across renderers.

Verify only valid types are present:

```bash
grep -oE '^> \[![A-Z]+\]' README.md | sort -u
```

## The header block

Everything above the lead paragraph sits in one centered HTML block. Order: logo, title,
tagline, badges, navigation, hero image.

~~~markdown
<!-- prettier-ignore -->
<div align="center">

<img src="./docs/images/logo.svg" alt="" align="center" height="80" />

# Project Name

*One line describing what it does*

[![Build](https://img.shields.io/circleci/build/github/org/repo/main?style=flat-square)](https://app.circleci.com/pipelines/github/org/repo)
[![Node](https://img.shields.io/badge/Node.js->=20-3c873a?style=flat-square)](https://nodejs.org)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[Overview](#overview) • [Quick start](#quick-start) • [Configuration](#configuration) • [Deployment](#deployment-and-environments)

<img src="./docs/images/architecture.png" alt="System architecture" width="720" />

</div>
~~~

Mechanics that matter:

- **Blank lines around the Markdown inside the div.** Without them GitHub treats the
  content as raw HTML and the heading, italics and links do not render.
- `<!-- prettier-ignore -->` on the first line only if the repository runs Prettier over
  Markdown; otherwise it reformats the block and breaks the spacing above.
- The `#` heading stays real Markdown, not `<h1>`, so the anchor and the repository
  outline still work.
- The navigation line earns its place at six or more sections. Five to seven anchors,
  separated by ` • `. Verify each anchor against its heading.
- Hero image only if the repository already has one: a demo GIF, a screenshot, or an
  architecture diagram. It goes last, inside the div, so it does not push the badges
  below the fold.

## Logos and icons

Find one before deciding there is none:

```bash
find . \( -iname '*logo*' -o -iname '*icon*' -o -iname 'favicon*' \) \
  \( -name '*.svg' -o -name '*.png' -o -name '*.webp' \) \
  -not -path './node_modules/*' -not -path './.git/*'
```

Look in `docs/images/`, `assets/`, `public/`, `static/`, `.github/`, and app-level
`public/` directories in a monorepo.

- Use a repository-relative path (`./docs/images/icon.png`), never an absolute URL to
  another host, and never a `blob` URL from the GitHub web UI.
- `height="64"` to `height="96"`. Set height, not width, so mixed aspect ratios stay
  visually consistent across repositories.
- `alt=""` when the logo sits directly above the title, since the title already carries
  the name and a screen reader would otherwise read it twice. Give real `alt` text to
  every other image.
- Prefer SVG, then PNG. A favicon at 32px will look poor scaled up; use it only if it
  is the only asset and it is at least 64px.

If there is no logo: keep the centered block, drop the `<img>` line. Never generate one,
never link an external image, never substitute an emoji or ASCII art.

## Badges

Six at most, and every one has to survive a click.

- One visual family: append `?style=flat-square` to every shields.io badge, or omit it
  from all of them. Mixed styles look accidental.
- Worth having: build status, package version, runtime version, license, primary
  language or framework, a docs or catalog link.
- Not worth having: download counts on an internal repository, dependency-freshness
  badges that nobody maintains, a badge per dependency.
- Every badge links somewhere useful. A badge that is not a link is a decoration.

> [!IMPORTANT]
> A shields.io badge that queries a **private** repository renders as "invalid" for
> everyone, because the shields backend is unauthenticated. On private repositories use
> static badges (`https://img.shields.io/badge/<label>-<message>-<color>?style=flat-square`)
> and link them to the internal CI or catalog page.

Full catalogue with copy-paste URLs: `assets/header-and-badges.md`.

## Images and diagrams

Use an image the repository already has. If there is none and the system has more than
two moving parts, write a mermaid diagram — GitHub renders it natively, it stays
readable in both light and dark themes, and it survives refactors because it is text.

~~~markdown
```mermaid
flowchart LR
  GH[GitHub webhook] --> Q[Queue]
  Q --> W[Worker]
  W --> EXT[External API]
  W --> DB[(Database)]
  DB --> DASH[Dashboard]
```
~~~

Keep it to about eight nodes. A diagram that needs more than that is documenting an
architecture, which belongs in `docs/`.

Every non-decorative image needs `alt` text, and a `width` attribute so it does not
render at full bleed on wide screens.

## Code blocks

- Always tag the language: `bash`, `json`, `yaml`, `sql`, `ts`, `tsx`, `python`, `go`,
  `dockerfile`, `hcl`, `text`. An untagged fence gets no highlighting and no copy-paste
  affordance in some renderers.
- No `$` prompt prefix. It breaks copy-paste and adds nothing.
- Comment multi-step blocks with `#` so the reader can tell the steps apart:

~~~markdown
```bash
# Start the stack
make up

# Watch the worker
docker compose logs -f worker
```
~~~

- Show output only when it is the verification step, and mark it as such. Do not paste
  a full log dump.
- Never inline a real secret, token, connection string with credentials, or private
  hostname. Use a placeholder.
- Long configuration dumps do not belong in a fence in the README. Link the file, or put
  it in a collapsible section if the reader genuinely needs it inline.

Find untagged fences:

```bash
grep -nE '^```$' README.md
```

Every hit is either a missing language tag or a closing fence; check each one.

## Tables

Use a table wherever the content is repeated fields: environment variables, environments,
directories, commands, endpoints, documentation index. A table is scannable and a bulleted
list of the same data is not.

- Header row states the field, not the value type: `Variable | Required | Default | Description | Source`.
- Keep cells short. A cell that needs a sentence and a half wants to be a subsection.
- No fenced code inside a cell; single backticks are fine.
- Alignment colons only when they help, for example a right-aligned numeric column.

## Collapsible sections

For content a minority of readers need, inline: alternative operating system
instructions, a long values file, a full option list.

~~~markdown
<details>
<summary>Windows setup</summary>

Content, with a blank line above and below so Markdown renders inside.

</details>
~~~

Do not hide anything from the required sections behind a `<details>`. Configuration and
deployment stay open. Two or three of these in a document is the ceiling.

## Links

- Repository-relative for anything in the repository: `[deployment runbook](docs/production.md)`.
  Relative links keep working in forks, on branches, and in offline clones.
- Verify each target exists before shipping. A README full of broken links reads as
  abandoned.
- Descriptive link text. Not "click here", not a bare URL in prose.
- Anchor links must match the generated slug: lowercase, spaces to hyphens, punctuation
  dropped. `## Deployment and environments` becomes `#deployment-and-environments`.
- External links only where they carry real weight: official documentation, a console
  a reader must visit, the upstream project.

## Headings and anchors

- One `#` heading, in the header block.
- `##` for sections, `###` for subsections. `####` is a sign the section belongs in `docs/`.
- Sentence case: "Running locally", not "Running Locally".
- No numbered headings (`## 1. Setup`). Numbering encodes a reading order that a README
  does not have, and it breaks the moment a section is inserted.
- Do not restate the project name in every heading.

## Language and tone

- One language for the whole document, matching the repository's documentation. Do not
  translate code, commands, variable names, service names or file paths.
- Direct and second person for instructions: "Copy `.env.example` to `.env`."
- Present tense for behaviour: "The worker posts findings as review comments."
- No marketing adjectives — powerful, seamless, robust, cutting-edge, blazing fast. State
  the capability and let it stand.
- Do not hard-wrap paragraphs at a column. Wrap on sentence boundaries or not at all;
  hard wraps produce unreadable diffs.
- Spell out an acronym on first use unless it is universal in the repository's domain.

## Placeholders

Angle brackets, lowercase, hyphenated, describing the value: `<your-github-token>`,
`<repo-url>`, `<environment-name>`.

Never invent a plausible-looking real value. A fabricated port, hostname, version or
resource name is worse than a placeholder, because the reader has no way to tell it is
fake and will use it.
