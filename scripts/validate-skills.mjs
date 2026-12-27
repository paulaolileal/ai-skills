#!/usr/bin/env node
// Validates the YAML frontmatter of every <skill>/SKILL.md in the repository.
//
// Checks, per skill:
//   * the file starts with a `---` delimited frontmatter block;
//   * the block parses as a flat `key: value` mapping (catches unquoted `: `
//     inside values, unterminated quotes, etc.);
//   * `name` and `description` are non-empty strings;
//   * `name` matches the skill's folder name;
//   * `description` is at most 1,024 characters (the Agent Skills spec's limit).
//
// Exits with status 1 and lists every problem found; exits 0 otherwise.
//
// No external dependencies: the runners that execute this script only need
// Node, so a minimal parser covers the flat two-field frontmatter used here.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const FRONTMATTER = /^---\n([\s\S]*?)\n---\n/;
const FIELD = /^([A-Za-z_][A-Za-z0-9_-]*):[ \t]*(.*)$/;
const PLAIN_SCALAR_BAD_START = new Set("-?:,[]{}#&*!|>'\"%@`");
const MAX_DESCRIPTION_LENGTH = 1024;

// Parses one single-line YAML scalar value; returns null if malformed.
function parseScalar(raw) {
  const value = raw.trim();
  if (!value) return "";

  if (value[0] === '"') {
    // Only \" and \\ escapes are supported, and no bare quote inside.
    const quoted = /^"((?:[^"\\]|\\["\\])*)"$/.exec(value);
    return quoted ? quoted[1].replace(/\\(["\\])/g, "$1") : null;
  }
  if (value[0] === "'") {
    const quoted = /^'((?:[^']|'')*)'$/.exec(value);
    return quoted ? quoted[1].replaceAll("''", "'") : null;
  }

  // Plain (unquoted) scalar: YAML forbids a leading indicator character,
  // an unquoted ": " (would start a nested mapping) and a trailing ":".
  if (PLAIN_SCALAR_BAD_START.has(value[0])) return null;
  if (value.includes(": ") || value.endsWith(":")) return null;
  return value;
}

// Returns a list of human-readable problems for one SKILL.md.
function validate(skillFile, folderName) {
  const text = readFileSync(skillFile, "utf8").replace(/\r\n?/g, "\n");
  const match = FRONTMATTER.exec(text);
  if (!match) return ["missing or unterminated frontmatter block"];

  const data = new Map();
  for (const [offset, line] of match[1].split("\n").entries()) {
    if (!line.trim()) continue;
    const lineNumber = offset + 2; // 1-based, after the opening `---` line
    const field = FIELD.exec(line);
    if (!field) return [`invalid YAML (line ${lineNumber}): not a \`key: value\` line`];
    const [, key, rawValue] = field;
    const value = parseScalar(rawValue);
    if (value === null) {
      return [`invalid YAML (line ${lineNumber}, key \`${key}\`): malformed scalar value`];
    }
    data.set(key, value);
  }

  const problems = [];
  for (const key of ["name", "description"]) {
    if (!data.get(key)?.trim()) problems.push(`\`${key}\` is missing or empty`);
  }
  const name = data.get("name");
  if (name !== undefined && name !== folderName) {
    problems.push(`\`name\` (${name}) does not match folder (${folderName})`);
  }
  const length = [...(data.get("description") ?? "")].length; // code points
  if (length > MAX_DESCRIPTION_LENGTH) {
    problems.push(
      `\`description\` is ${length} characters, over the ${MAX_DESCRIPTION_LENGTH}-character limit`,
    );
  }
  return problems;
}

function main() {
  const folders = readdirSync(REPO_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((folder) => existsSync(join(REPO_ROOT, folder, "SKILL.md")))
    .sort();

  let failures = 0;
  for (const folder of folders) {
    for (const problem of validate(join(REPO_ROOT, folder, "SKILL.md"), folder)) {
      failures += 1;
      console.error(`${join(folder, "SKILL.md")}: ${problem}`);
    }
  }
  if (failures) {
    console.error(`\n${failures} problem(s) found.`);
    return 1;
  }
  console.log(`OK: ${folders.length} skill(s) validated.`);
  return 0;
}

process.exitCode = main();
