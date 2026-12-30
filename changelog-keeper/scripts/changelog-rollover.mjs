#!/usr/bin/env node
// Deterministic Keep a Changelog rollover based on fragments.
//
// Every change writes its own file in `.changelog.d/` (`<id>.<category>.md`)
// instead of editing CHANGELOG.md, so parallel branches never touch the same
// lines. This script moves the fragments already published on
// origin/main (or origin/master) into CHANGELOG.md, under the date of the
// commit that last changed each one, and deletes them.
//
// The output depends only on the published history, and CHANGELOG.md is merged
// with `merge=union`: two branches that compile the same fragments write exactly
// the same lines. When they compile different sets, `union` may repeat lines
// (git joins conflicting hunks up to 3 lines apart), so every run also repairs
// duplicated headings and entries, using the fragment history as the truth.
//
// Usage: node changelog-rollover.mjs [--migrate] [path/to/CHANGELOG.md]
//   --migrate  one-time move of the entries still under "## [Unreleased]":
//              published ones go to dated sections, the others to fragments.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const FRAGMENT_DIR = ".changelog.d";
const CATEGORIES = ["Added", "Changed", "Deprecated", "Removed", "Fixed", "Security"];
const PUBLISHED_REFS = ["origin/main", "origin/master"];
const FRAGMENT_NAME = new RegExp(`^.+\\.(${CATEGORIES.join("|").toLowerCase()})\\.md$`);
const UNRELEASED_HEADING = /^## \[Unreleased\][ \t]*$/i;
const SECTION_HEADING = /^## /;
const CATEGORY_HEADING = /^### +(.*?)[ \t]*$/;
const LINK_DEFINITION = /^\[[^\]]+\]:[ \t]/;
const BULLET = /^[-*] /;
const DATE_HEADING = /^## \[(\d{4}-\d{2}-\d{2})\][ \t]*$/;

// ---------- git ----------

function createGit(cwd) {
  return (...args) => {
    const input = typeof args[0] === "object" ? args.shift().input : undefined;
    try {
      return execFileSync("git", args, {
        cwd,
        input,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "ignore"],
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch {
      return null;
    }
  };
}

const findPublishedRef = (git) =>
  PUBLISHED_REFS.find((ref) => git("rev-parse", "--verify", "--quiet", `refs/remotes/${ref}`) !== null);

// Maps fragment file name -> blob id on the published branch.
function publishedBlobs(git, ref) {
  const listing = git("ls-tree", "-z", ref, "--", `${FRAGMENT_DIR}/`) ?? "";
  return new Map(
    listing
      .split("\0")
      .filter(Boolean)
      .map((record) => {
        const [meta, path] = record.split("\t");
        return [basename(path), meta.split(" ")[2]];
      }),
  );
}

// ---------- entries ----------

// An entry is a list item: its first line plus indented continuation lines.
// Text without a leading bullet is treated as a single entry.
function parseEntries(text) {
  const lines = text.split("\n").map((line) => line.trimEnd()).filter(Boolean);
  if (!lines.length) return [];
  if (!BULLET.test(lines[0])) {
    const [first, ...rest] = lines;
    return [[`- ${first}`, ...rest.map((line) => `  ${line.trimStart()}`)].join("\n")];
  }
  const entries = [];
  for (const line of lines) {
    if (BULLET.test(line)) entries.push(line);
    else entries[entries.length - 1] += `\n${/^\s/.test(line) ? line : `  ${line}`}`;
  }
  return entries;
}

// Code-unit comparison: independent of the machine's locale.
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

const compareReleases = (a, b) =>
  compare(b.date, a.date) ||
  CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) ||
  compare(a.entry, b.entry);

// ---------- CHANGELOG.md editing ----------

function sectionEnd(lines, start) {
  let end = start + 1;
  while (end < lines.length && !SECTION_HEADING.test(lines[end]) && !LINK_DEFINITION.test(lines[end])) end += 1;
  return end;
}

// Index where a section for `date` must be created: before the first older
// release, or after the last one (but before trailing link definitions).
function newSectionIndex(lines, date) {
  const older = lines.findIndex((line) => {
    if (!SECTION_HEADING.test(line) || UNRELEASED_HEADING.test(line)) return false;
    const found = /\d{4}-\d{2}-\d{2}/.exec(line);
    return found !== null && found[0] <= date;
  });
  if (older !== -1) return older;
  const links = lines.findIndex((line) => LINK_DEFINITION.test(line));
  return links === -1 ? lines.length : links;
}

// Inserts a block surrounded by exactly one blank line on each side.
function insertBlock(lines, index, block) {
  let start = index;
  while (start > 0 && lines[start - 1] === "") start -= 1;
  let end = index;
  while (end < lines.length && lines[end] === "") end += 1;
  lines.splice(start, end - start, ...(start > 0 ? [""] : []), ...block, ...(end < lines.length ? [""] : []));
}

function findOrCreateSection(lines, date) {
  const heading = `## [${date}]`;
  let start = lines.findIndex((line) => line.trimEnd() === heading);
  if (start === -1) {
    insertBlock(lines, newSectionIndex(lines, date), [heading]);
    start = lines.indexOf(heading);
  }
  return start;
}

// Returns the entries of a category block as { start, end, text }.
function entriesBetween(lines, from, to) {
  const entries = [];
  for (let i = from; i < to; i += 1) {
    if (BULLET.test(lines[i])) entries.push({ start: i, end: i + 1, text: lines[i] });
    else if (lines[i] !== "" && entries.length) {
      const last = entries[entries.length - 1];
      last.end = i + 1;
      last.text += `\n${lines[i]}`;
    }
  }
  return entries;
}

function addEntry(lines, { date, category, entry }) {
  const start = findOrCreateSection(lines, date);
  const end = sectionEnd(lines, start);
  const headings = [];
  for (let i = start + 1; i < end; i += 1) {
    const found = CATEGORY_HEADING.exec(lines[i]);
    if (found) headings.push({ index: i, name: found[1] });
  }

  const position = headings.findIndex((heading) => heading.name === category);
  if (position === -1) {
    const next = headings.find((heading) => CATEGORIES.indexOf(heading.name) > CATEGORIES.indexOf(category));
    insertBlock(lines, next ? next.index : end, [`### ${category}`, "", ...entry.split("\n")]);
    return;
  }

  const blockStart = headings[position].index + 1;
  const blockEnd = headings[position + 1]?.index ?? end;
  const entries = entriesBetween(lines, blockStart, blockEnd);
  if (entries.some((existing) => existing.text === entry)) return;
  if (!entries.length) {
    insertBlock(lines, blockStart, entry.split("\n"));
    return;
  }
  const next = entries.find((existing) => compare(existing.text, entry) > 0);
  lines.splice(next ? next.start : entries[entries.length - 1].end, 0, ...entry.split("\n"));
}

// ---------- repair of `merge=union` artifacts ----------

// Every dated section as { start, end, date, items, categories, foreign }.
function datedSections(lines) {
  const sections = [];
  lines.forEach((line, start) => {
    const found = DATE_HEADING.exec(line);
    if (!found) return;
    const end = sectionEnd(lines, start);
    const section = { start, end, date: found[1], items: [], categories: [], foreign: false };
    let category = null;
    for (const text of lines.slice(start + 1, end)) {
      const heading = CATEGORY_HEADING.exec(text);
      if (heading) {
        category = heading[1];
        section.categories.push(category);
        section.foreign ||= !CATEGORIES.includes(category);
      } else if (BULLET.test(text)) section.items.push({ date: found[1], category, entry: text });
      else if (/^\s+\S/.test(text) && section.items.length) section.items.at(-1).entry += `\n${text}`;
      else if (text !== "") section.foreign = true;
    }
    sections.push(section);
  });
  return sections;
}

const placement = ({ date, category }) => `${date}|${category}`;

// Maps entry -> the "date|category" places its published fragments gave it.
function fragmentHistory(git, ref) {
  const history = new Map();
  const log = ref && git("log", ref, "--format=date %cs", "--raw", "--no-abbrev", "--no-renames", "--relative", "--", `${FRAGMENT_DIR}/`);
  const versions = [];
  const seen = new Set();
  let date;
  for (const line of (log ?? "").split("\n")) {
    if (line.startsWith("date ")) date = line.slice(5);
    if (!line.startsWith(":")) continue;
    const [meta, path] = line.split("\t");
    const [, , , blob, status] = meta.split(" ");
    const found = FRAGMENT_NAME.exec(basename(path));
    // Newest first: the last published version of a file is the one compiled.
    if (seen.has(path)) continue;
    if (status === "D") continue;
    seen.add(path);
    if (found) versions.push({ blob, date, category: CATEGORIES.find((c) => c.toLowerCase() === found[1]) });
  }
  for (const version of versions) {
    const text = git("cat-file", "blob", version.blob) ?? "";
    for (const entry of parseEntries(text.replace(/\r\n/g, "\n"))) {
      if (!history.has(entry)) history.set(entry, new Set());
      history.get(entry).add(placement(version));
    }
  }
  return history;
}

const hasRepeats = (values) => new Set(values).size !== values.length;

function repair(git, ref, lines) {
  const sections = datedSections(lines);
  const items = sections.flatMap((section) => section.items);
  const repeatedHeading = hasRepeats(sections.map((s) => s.date)) || sections.some((s) => hasRepeats(s.categories));
  if (!repeatedHeading && !hasRepeats(items.map((item) => item.entry))) return false;

  const history = fragmentHistory(git, ref);
  const misplaced = (item) => history.has(item.entry) && !history.get(item.entry).has(placement(item));
  const dates = new Set();
  const places = new Set();
  for (const section of sections) {
    const duplicatedDate = sections.filter((s) => s.date === section.date).length > 1;
    if (duplicatedDate || hasRepeats(section.categories)) dates.add(section.date);
    for (const item of section.items) {
      const key = `${placement(item)}|${item.entry}`;
      if (places.has(key) || misplaced(item)) dates.add(item.date);
      places.add(key);
    }
  }
  for (const section of sections) {
    if (section.foreign && dates.delete(section.date)) {
      console.log(`WARNING: "[${section.date}]" has duplicates next to free text or unknown categories — fix it by hand.`);
    }
  }
  if (!dates.size) return false;

  const affected = sections.filter((section) => dates.has(section.date));
  const releases = new Map();
  const keep = (release) => releases.set(`${placement(release)}|${release.entry}`, release);
  for (const item of affected.flatMap((section) => section.items)) {
    if (!misplaced(item) && item.category) {
      keep(item);
      continue;
    }
    const places = history.get(item.entry);
    if (!places) {
      console.log(`WARNING: "${item.entry}" was left without a category — restored under "Changed", check it.`);
      keep({ ...item, category: "Changed" });
      continue;
    }
    // Restore the right copy only if no other section already holds it.
    if (items.some((other) => other.entry === item.entry && places.has(placement(other)))) continue;
    for (const place of places) {
      const [date, category] = place.split("|");
      keep({ date, category, entry: item.entry });
    }
  }
  for (const section of [...affected].reverse()) lines.splice(section.start, section.end - section.start);
  [...releases.values()].sort(compareReleases).forEach((release) => addEntry(lines, release));
  while (lines.at(-1) === "") lines.pop();
  console.log(`Repaired duplicated content left by a merge in: ${[...dates].sort(compare).join(", ")}.`);
  return true;
}

// ---------- [Unreleased] ----------

// Returns { start, end, items: [{ category, entry }] } or null without heading.
// Throws on content that cannot be moved without losing information.
function readUnreleased(lines) {
  const start = lines.findIndex((line) => UNRELEASED_HEADING.test(line));
  if (start === -1) return null;
  const end = sectionEnd(lines, start);
  const blocks = [];
  for (const line of lines.slice(start + 1, end)) {
    const found = CATEGORY_HEADING.exec(line);
    if (found) blocks.push({ category: found[1], body: [] });
    else if (line.trim() === "") continue;
    else if (blocks.length && (BULLET.test(line) || /^\s/.test(line))) blocks.at(-1).body.push(line);
    else throw new Error(`"[Unreleased]" has a line outside a category list: "${line}". Fix it by hand first.`);
  }
  const unknown = blocks.find((block) => !CATEGORIES.includes(block.category));
  if (unknown) throw new Error(`"[Unreleased]" has an unknown category "${unknown.category}". Use one of: ${CATEGORIES.join(", ")}.`);
  const items = blocks.flatMap((block) =>
    parseEntries(block.body.join("\n")).map((entry) => ({ category: block.category, entry })),
  );
  return { start, end, items };
}

// ---------- files ----------

function readDocument(path) {
  const raw = readFileSync(path, "utf8");
  return {
    lines: raw.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n"),
    eol: raw.includes("\r\n") ? "\r\n" : "\n",
    raw,
  };
}

function writeDocument(path, { lines, eol, raw }) {
  const content = `${lines.join(eol)}${eol}`;
  if (content !== raw) writeFileSync(path, content, "utf8");
}

// The fragment folder must be versioned and CHANGELOG.md merged with `union`.
function ensureSetup(git, root, changelogName) {
  const fragments = join(root, FRAGMENT_DIR);
  if (git("check-ignore", "-q", "--no-index", `${FRAGMENT_DIR}/probe.added.md`) !== null) {
    throw new Error(`${FRAGMENT_DIR}/ is ignored by git. Remove the matching rule from .gitignore.`);
  }
  if (!existsSync(join(fragments, ".gitkeep"))) {
    mkdirSync(fragments, { recursive: true });
    writeFileSync(join(fragments, ".gitkeep"), "");
    console.log(`Setup: created ${FRAGMENT_DIR}/.gitkeep — commit it.`);
  }
  const attribute = git("check-attr", "merge", "--", changelogName);
  if (attribute !== null && !attribute.trim().endsWith(": union")) {
    const path = join(root, ".gitattributes");
    const current = existsSync(path) ? readFileSync(path, "utf8") : "";
    const separator = current && !current.endsWith("\n") ? "\n" : "";
    appendFileSync(path, `${separator}${changelogName} merge=union\n`);
    console.log(`Setup: added "${changelogName} merge=union" to .gitattributes — commit it.`);
  }
}

// ---------- commands ----------

function compile(git, root, document) {
  const ref = findPublishedRef(git);
  if (!ref) {
    console.log("No origin/main or origin/master — nothing is published, nothing compiled.");
    return;
  }
  if (repair(git, ref, document.lines)) writeDocument(document.path, document);

  const published = publishedBlobs(git, ref);
  const releases = [];
  const compiled = [];
  for (const name of readdirSync(join(root, FRAGMENT_DIR)).sort(compare)) {
    if (name === ".gitkeep") continue;
    const relative = `${FRAGMENT_DIR}/${name}`;
    const found = FRAGMENT_NAME.exec(name);
    if (!found) {
      console.log(`WARNING: ${relative} is not named <id>.<category>.md (${CATEGORIES.join(", ").toLowerCase()}) — ignored.`);
      continue;
    }
    if (!published.has(name)) continue;
    if (git("hash-object", "--", relative)?.trim() !== published.get(name)) {
      console.log(
        `WARNING: ${relative} differs from the version published on ${ref} — left untouched. ` +
          `Move the new text to a fragment with a new name; if you edited the published one, restore it with ` +
          `git checkout ${ref} -- "${relative}".`,
      );
      continue;
    }
    const entries = parseEntries(readFileSync(join(root, relative), "utf8").replace(/\r\n/g, "\n"));
    if (!entries.length || entries.some((entry) => /^- #{1,6} /.test(entry))) {
      console.log(`WARNING: ${relative} must hold entry text only (no headings, not empty) — ignored.`);
      continue;
    }
    const date = git("log", "-1", "--format=%cs", ref, "--", relative).trim();
    const category = CATEGORIES.find((candidate) => candidate.toLowerCase() === found[1]);
    releases.push(...entries.map((entry) => ({ date, category, entry })));
    compiled.push({ relative, date });
  }

  if (!compiled.length) {
    console.log(`No published fragment to compile (${ref}).`);
    return;
  }
  releases.sort(compareReleases).forEach((release) => addEntry(document.lines, release));
  writeDocument(document.path, document);
  for (const { relative, date } of compiled) {
    unlinkSync(join(root, relative));
    console.log(`Compiled ${relative} into "[${date}]".`);
  }
}

// Maps "category\nentry" -> date, for the entries published under [Unreleased].
function publishedUnreleased(git, ref, changelogName) {
  const blame = ref && git("blame", "--line-porcelain", ref, "--", changelogName);
  if (!blame) return new Map();
  const lines = [];
  const dates = [];
  let time = 0;
  let zone = 0;
  for (const line of blame.split("\n")) {
    if (line.startsWith("committer-time ")) time = Number(line.slice(15));
    else if (line.startsWith("committer-tz ")) {
      const [, sign, hours, minutes] = /([+-])(\d\d)(\d\d)/.exec(line);
      zone = (sign === "-" ? -1 : 1) * (Number(hours) * 3600 + Number(minutes) * 60);
    } else if (line.startsWith("\t")) {
      lines.push(line.slice(1).replace(/\r$/, "").trimEnd());
      dates.push(new Date((time + zone) * 1000).toISOString().slice(0, 10));
    }
  }
  const unreleased = readUnreleased(lines);
  return new Map(
    (unreleased?.items ?? []).map(({ category, entry }) => {
      const entryLines = entry.split("\n");
      const at = lines.findIndex((line, i) => i > unreleased.start && line === entryLines[0]);
      const date = dates.slice(at, at + entryLines.length).sort(compare).at(-1);
      return [`${category}\n${entry}`, date];
    }),
  );
}

function migrate(git, root, document) {
  const unreleased = readUnreleased(document.lines);
  if (!unreleased?.items.length) {
    console.log('"[Unreleased]" has no entries — nothing to migrate.');
    return;
  }
  const published = publishedUnreleased(git, findPublishedRef(git), basename(document.path));
  document.lines.splice(unreleased.start + 1, unreleased.end - unreleased.start - 1, "");
  const releases = [];
  for (const { category, entry } of unreleased.items) {
    const date = published.get(`${category}\n${entry}`);
    if (date) {
      releases.push({ date, category, entry });
      console.log(`Published entry moved to "[${date}]": ${entry.split("\n")[0]}`);
      continue;
    }
    // Content-derived name: branches migrating the same entry create the same file.
    const id = createHash("sha256").update(entry).digest("hex").slice(0, 8);
    const relative = `${FRAGMENT_DIR}/migrated-${id}.${category.toLowerCase()}.md`;
    writeFileSync(join(root, relative), `${entry}\n`);
    console.log(`Unpublished entry moved to ${relative}`);
  }
  releases.sort(compareReleases).forEach((release) => addEntry(document.lines, release));
  while (document.lines.at(-1) === "") document.lines.pop();
  writeDocument(document.path, document);
}

function main(args) {
  const migrating = args.includes("--migrate");
  const changelogPath = resolve(args.find((arg) => !arg.startsWith("--")) ?? "CHANGELOG.md");
  if (!existsSync(changelogPath)) throw new Error(`CHANGELOG.md not found at ${changelogPath}`);

  const root = dirname(changelogPath);
  const git = createGit(root);
  ensureSetup(git, root, basename(changelogPath));
  const document = { path: changelogPath, ...readDocument(changelogPath) };

  if (migrating) {
    migrate(git, root, document);
    return;
  }
  compile(git, root, document);
  const unreleased = document.lines.findIndex((line) => UNRELEASED_HEADING.test(line));
  if (unreleased !== -1 && document.lines.slice(unreleased + 1, sectionEnd(document.lines, unreleased)).some((l) => l.trim())) {
    console.log('WARNING: "[Unreleased]" still has entries — run this script once with --migrate.');
  }
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
