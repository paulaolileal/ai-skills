#!/usr/bin/env python3
"""Validate the YAML frontmatter of every <skill>/SKILL.md in the repository.

Checks, per skill:
  * the file starts with a `---` delimited frontmatter block;
  * the block parses as a flat `key: value` mapping (catches unquoted
    `: ` inside values, unterminated quotes, etc.);
  * `name` and `description` are non-empty strings;
  * `name` matches the skill's folder name;
  * `description` is at most 1,024 characters (the Agent Skills spec's limit;
    see https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
    — Claude Code also truncates a longer description in the skill listing,
    which drops any trigger text placed near the end).

Exits with status 1 and lists every problem found; exits 0 otherwise.

No external dependencies: every SKILL.md frontmatter block in this repo is a
flat two-field mapping (`name`, `description`), each a single-line scalar, so
a minimal hand-rolled parser below replaces PyYAML. The runners that execute
this script (see the "deploy" column action) have no pip/ensurepip and no
reliable path to install a package, so depending on PyYAML made this check
fail outright rather than validate anything.
"""
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
FRONTMATTER = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n", re.DOTALL)
FIELD = re.compile(r"^([A-Za-z_][A-Za-z0-9_-]*):[ \t]*(.*)$")
PLAIN_SCALAR_BAD_START = set("-?:,[]{}#&*!|>'\"%@`")
MAX_DESCRIPTION_LENGTH = 1024


def _parse_scalar(raw: str) -> "str | None":
    """Parse one single-line YAML scalar value; None if malformed."""
    value = raw.strip()
    if not value:
        return ""

    quote = value[0]
    if quote == '"':
        if len(value) < 2 or value[-1] != '"':
            return None
        body = value[1:-1]
        chars = []
        escaped = False
        for char in body:
            if escaped:
                if char not in ('"', "\\"):
                    return None  # unsupported escape sequence
                chars.append(char)
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                return None  # unescaped quote before the closing one
            else:
                chars.append(char)
        if escaped:
            return None  # dangling backslash
        return "".join(chars)
    if quote == "'":
        if len(value) < 2 or value[-1] != "'":
            return None
        body = value[1:-1]
        if "'" in body.replace("''", ""):
            return None
        return body.replace("''", "'")

    # Plain (unquoted) scalar: YAML forbids a leading indicator character,
    # an unquoted ": " (would start a nested mapping) and a trailing ":".
    if value[0] in PLAIN_SCALAR_BAD_START:
        return None
    if ": " in value or value.endswith(":"):
        return None
    return value


def validate(skill_file: Path) -> list[str]:
    """Return a list of human-readable problems for one SKILL.md."""
    match = FRONTMATTER.match(skill_file.read_text(encoding="utf-8"))
    if not match:
        return ["missing or unterminated frontmatter block"]

    data: dict[str, str] = {}
    for offset, line in enumerate(match.group(1).split("\n")):
        if not line.strip():
            continue
        lineno = offset + 2  # +1 for 1-based, +1 for the opening `---` line
        field_match = FIELD.match(line)
        if not field_match:
            return [f"invalid YAML (line {lineno}): not a `key: value` line"]
        key, raw_value = field_match.groups()
        value = _parse_scalar(raw_value)
        if value is None:
            return [f"invalid YAML (line {lineno}, key `{key}`): malformed scalar value"]
        data[key] = value

    problems = []
    for key in ("name", "description"):
        value = data.get(key)
        if not isinstance(value, str) or not value.strip():
            problems.append(f"`{key}` is missing or empty")
    if isinstance(data.get("name"), str) and data["name"] != skill_file.parent.name:
        problems.append(f"`name` ({data['name']}) does not match folder ({skill_file.parent.name})")
    description = data.get("description")
    if isinstance(description, str) and len(description) > MAX_DESCRIPTION_LENGTH:
        problems.append(
            f"`description` is {len(description)} characters, over the "
            f"{MAX_DESCRIPTION_LENGTH}-character limit"
        )
    return problems


def main() -> int:
    failures = 0
    skill_files = sorted(REPO_ROOT.glob("*/SKILL.md"))
    for skill_file in skill_files:
        for problem in validate(skill_file):
            failures += 1
            print(f"{skill_file.relative_to(REPO_ROOT)}: {problem}", file=sys.stderr)
    if failures:
        print(f"\n{failures} problem(s) found.", file=sys.stderr)
        return 1
    print(f"OK: {len(skill_files)} skill(s) validated.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
