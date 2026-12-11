#!/usr/bin/env python3
"""Validate the YAML frontmatter of every <skill>/SKILL.md in the repository.

Checks, per skill:
  * the file starts with a `---` delimited frontmatter block;
  * the block is valid YAML (catches unquoted `: ` inside values, etc.);
  * `name` and `description` are non-empty strings;
  * `name` matches the skill's folder name.

Exits with status 1 and lists every problem found; exits 0 otherwise.
Requires PyYAML (`pip install pyyaml`).
"""
import re
import sys
from pathlib import Path

import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent
FRONTMATTER = re.compile(r"\A---\r?\n(.*?)\r?\n---\r?\n", re.DOTALL)


def validate(skill_file: Path) -> list[str]:
    """Return a list of human-readable problems for one SKILL.md."""
    match = FRONTMATTER.match(skill_file.read_text(encoding="utf-8"))
    if not match:
        return ["missing or unterminated frontmatter block"]

    try:
        data = yaml.safe_load(match.group(1))
    except yaml.YAMLError as error:
        mark = getattr(error, "problem_mark", None)
        where = f" (line {mark.line + 2}, column {mark.column + 1})" if mark else ""
        problem = getattr(error, "problem", None) or str(error)
        return [f"invalid YAML{where}: {problem}"]

    if not isinstance(data, dict):
        return ["frontmatter is not a YAML mapping"]

    problems = []
    for key in ("name", "description"):
        value = data.get(key)
        if not isinstance(value, str) or not value.strip():
            problems.append(f"`{key}` is missing or empty")
    if isinstance(data.get("name"), str) and data["name"] != skill_file.parent.name:
        problems.append(f"`name` ({data['name']}) does not match folder ({skill_file.parent.name})")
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
