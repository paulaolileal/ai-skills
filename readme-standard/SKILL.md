---
name: readme-standard
description: Create a README.md from scratch or rewrite an existing one to a consistent standard, and sort repository documentation into README, docs/, and AI knowledge files. Use this skill whenever the user mentions a README, asks to document or "write up" a repository, says the docs are messy, scattered, outdated or duplicated, wants to standardize documentation across repos, is onboarding a new or unfamiliar repository, asks "what does this repo do and how do I run it", or wants to reorganize content between README, docs/ and CLAUDE.md/AGENTS.md — even when they never say the word "README" explicitly. Also use it before publishing or handing over a repository.
---

# README standard

A README is the front door. Someone who has never seen the repository should, within the
first screen, know what it is and why it exists; and within ten minutes, have it running
locally and know how it ships to production. Everything else is a link.

The two failure modes this skill exists to fix:

- **The stub** — a title and one paragraph. The reader has to go dig through `docs/`,
  the `Makefile` and CI config to answer basic questions.
- **The runbook** — 500 lines of numbered first-time-setup steps. Everything is technically
  there, but nothing is findable, and half of it is copy-pasted from `docs/`.

The target is in between: the README **repeats** the essential facts that live elsewhere
(purpose, how to run it, environment variables, how it deploys) because a reader should
not have to leave the page for those, and **links** for the depth.

## Non-negotiable rules

These stay in context for the whole task. The detail behind them is in `references/`.

1. **No emoji. Anywhere.** Not in headings, bullets, tables, badges, admonitions, or a
   "star this repo" line. Not GitHub shortcodes either (`:dash:`, `:star:`). GFM
   admonitions already render their own icon — that is the visual marker.
2. **GitHub Flavored Markdown, and use it.** Admonitions
   (`> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`), tables,
   `<details>`, language-tagged fences, relative links, mermaid. Not plain-text
   "Note:" lines, not ASCII art boxes.
3. **A logo or icon becomes the header.** If the repository has one, the README opens
   with a centered block built around it. If it has none, the same block without the
   image. Never invent, generate, or link to an external logo.
4. **One language throughout.** Match the repository's dominant documentation language;
   default to English when there is no signal. Code, commands, environment variable
   names and proper nouns stay as they are.
5. **State only what you read.** Every command, path, port, version, environment name
   and variable must come from a file you actually opened. Never infer a `make` target
   or a script name from convention.
6. **No secrets.** Variable names and descriptions, never values. No tokens, no
   credentialed URLs, no private hostnames that are not already public in the repo.
7. **Budget: about 250 lines.** Any section running past ~30 lines is a signal that its
   body belongs in `docs/` and the README should keep a summary plus a link. The
   exception is a table with one row per real thing — environment variables, endpoints,
   environments, commands. A table is scannable at any length; prose is not.

## Workflow

### 1. Establish mode and language

Check whether `README.md` exists.

- **Create** — no README, or a placeholder of a few lines. Go straight to discovery.
- **Update** — a real README exists. Read it fully before anything else. You will
  rewrite it, but you must first understand what knowledge it holds that exists
  nowhere else in the repository; that content gets preserved or relocated, never
  silently dropped.

Determine the language from the existing README, `docs/`, and code comments. If the
repository is mixed (a common symptom of the mess you are fixing), pick the dominant
one and normalize the whole document to it. Say which you picked in your final report.

### 2. Discover the facts

Follow `references/discovery.md`. It lists, per stack, which files to open and which
fact each one yields. Build a fact sheet before writing a single line of prose.

Anything you cannot establish from a file becomes an open question. Do not guess and
do not paper over it: collect these and raise them in the final report. If you must
ship the file with a hole, mark it with `<!-- TODO(readme): ... -->` — an HTML comment
is invisible when rendered — and list every marker in the report.

### 3. Classify existing content (update mode)

Read `references/boundaries.md` and map every section of the current README to exactly
one disposition:

| Disposition | Meaning |
| --- | --- |
| Keep | Belongs in the README, already in good shape |
| Compress | Belongs in the README as a summary; the detail moves to `docs/` |
| Move | Does not belong in the README at all; propose a destination in `docs/` |
| Convert | Is agent guidance, not human documentation; propose `CLAUDE.md` / `AGENTS.md` |
| Drop | Duplicated verbatim from a `docs/` file that already exists, or obsolete |

Do the same pass over orphan files in the repository root and over `docs/` itself —
a README cannot be fixed while the material around it is unsorted.

> [!IMPORTANT]
> Classification produces a proposal, not an edit. You write `README.md`. You do not
> create, move, or delete any other file until the user approves the proposal.

### 4. Draft

Start from `assets/README.template.md` and follow the section spec in
`references/structure.md` for what goes in each one and when to omit it. Use
`references/style.md` for the header block, badges, admonitions and code fences, and
`assets/header-and-badges.md` for ready-made header variants.

Write the prose yourself — the template is a skeleton, not a fill-in form. Two sentences
that describe this specific system beat six sentences of generic framing.

### 5. Verify

Run every check. This is the step that separates a README that looks right from one
that is right; a README with a `make` target that does not exist is worse than no README.

```bash
# No emoji, no GitHub emoji shortcodes
grep -nP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B00}-\x{2BFF}\x{FE0F}\x{2190}-\x{21FF}\x{2900}-\x{297F}]" README.md
grep -nE ':[a-z0-9_+-]{2,}:' README.md

# Every fenced block declares a language
grep -nE '^```$' README.md

# Only valid GFM admonition types
grep -oE '^> \[![A-Z]+\]' README.md | sort -u
```

All three greps must return nothing except, for the last one, admonition types drawn
from NOTE, TIP, IMPORTANT, WARNING, CAUTION. Then check by hand:

- [ ] Every command appears in `Makefile`, `package.json` scripts, `docker-compose.yml`,
      or an equivalent file you read. Grep for each one.
- [ ] Every relative link resolves to a file that exists.
- [ ] Every environment variable appears in `.env.example` or the config code.
- [ ] Every environment, namespace and deploy trigger matches the CI and chart files.
- [ ] The logo path resolves, or there is no logo block.
- [ ] Badges resolve. A public shields.io CI badge against a **private** repository
      renders broken — use a static badge there instead.
- [ ] One language throughout.
- [ ] No secret values.
- [ ] Under ~250 lines, no section over ~30 lines.
- [ ] The reader can answer, without leaving the page: what is this, who owns it,
      how do I run it, what do I configure, how does it ship.

### 6. Report

End with a short written report, not a wall of diff:

1. **What changed** — one line per section: added, rewritten, compressed, removed.
2. **Relocation proposal** — a table of `source -> destination`, one row per piece of
   content that left the README, with the reason. Include orphan root files and
   duplicate `docs/` entries found along the way.
3. **Open questions** — facts you could not establish, and every `TODO(readme)` marker
   left in the file.

Then stop and let the user decide on the relocations.

## Reference material

| File | Read it when |
| --- | --- |
| `references/discovery.md` | Step 2, always. Which files to open, which fact each yields. |
| `references/structure.md` | Step 4, always. Section-by-section spec, order, and omission rules. |
| `references/style.md` | Step 4, always. GFM, header block, badges, admonitions, code, tables. |
| `references/boundaries.md` | Step 3, and any time you are unsure whether something belongs in the README. |
| `assets/README.template.md` | Step 4. The skeleton to start from. |
| `assets/header-and-badges.md` | Step 4. Header variants and a badge catalogue. |
