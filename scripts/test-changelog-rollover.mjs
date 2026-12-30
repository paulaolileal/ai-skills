// End-to-end tests of changelog-keeper's rollover script on temporary git
// repositories. Run with: node --test scripts/test-changelog-rollover.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(dirname(fileURLToPath(import.meta.url))), "changelog-keeper/scripts/changelog-rollover.mjs");
// The developer's git settings (autocrlf, signing, hooks) must not leak in.
const ISOLATED_ENV = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
const HEADER = "# Changelog\n\n## [Unreleased]\n";
const OLD_SECTION = "\n## [2026-01-01]\n\n### Added\n\n- Initial release.\n";

function createRepo(t, { changelog = HEADER + OLD_SECTION } = {}) {
  const base = mkdtempSync(join(tmpdir(), "changelog-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const dir = join(base, "work");
  mkdirSync(dir);
  const repo = {
    dir,
    git(args, date) {
      const env = { ...ISOLATED_ENV };
      if (date) env.GIT_AUTHOR_DATE = env.GIT_COMMITTER_DATE = `${date}T12:00:00+00:00`;
      return execFileSync("git", args, { cwd: dir, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    },
    write(path, content) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content);
    },
    read: (path = "CHANGELOG.md") => readFileSync(join(dir, path), "utf8"),
    fragments: () => readdirSync(join(dir, ".changelog.d")).filter((n) => n !== ".gitkeep").sort(),
    commit(message = "change", date = "2026-02-01") {
      repo.git(["add", "-A"]);
      repo.git(["commit", "-qm", message], date);
    },
    run: (...args) => execFileSync("node", [SCRIPT, ...args], { cwd: dir, env: ISOLATED_ENV, encoding: "utf8" }),
    publish: () => repo.git(["push", "-q", "origin", "main"]),
  };
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", join(base, "origin.git")]);
  repo.git(["init", "-q", "-b", "main"]);
  repo.git(["config", "user.name", "test"]);
  repo.git(["config", "user.email", "test@example.invalid"]);
  repo.git(["remote", "add", "origin", join(base, "origin.git")]);
  repo.write("CHANGELOG.md", changelog);
  return repo;
}

// A repository already set up for fragments and published.
function preparedRepo(t) {
  const repo = createRepo(t);
  repo.run();
  repo.commit("setup", "2026-01-01");
  repo.publish();
  return repo;
}

function addFragment(repo, name, text, date) {
  repo.write(`.changelog.d/${name}`, text);
  repo.commit(name, date);
}

function mergeAll(repo, branches) {
  repo.git(["checkout", "-q", "main"]);
  for (const branch of branches) repo.git(["merge", "-q", "--no-ff", "--no-edit", branch]);
}

// No duplicated section, category within a section, or entry.
function assertNoDuplicates(changelog) {
  const seen = new Set();
  let section = "";
  let category = "";
  for (const line of changelog.split("\n")) {
    let key;
    if (line.startsWith("## ")) key = section = line;
    else if (line.startsWith("### ")) key = `${section}|${(category = line)}`;
    else if (line.startsWith("- ")) key = line;
    else continue;
    assert.ok(!seen.has(key), `duplicated "${key}" in:\n${changelog}`);
    seen.add(key);
  }
  assert.ok(!/\n\n\n/.test(changelog), `double blank line in:\n${changelog}`);
}

const FIVE = [
  ["a.added.md", "Alpha.", "2026-02-01"],
  ["b.changed.md", "Bravo.", "2026-02-01"],
  ["c.fixed.md", "Charlie.", "2026-02-02"],
  ["d.added.md", "Delta.", "2026-02-03"],
  ["e.removed.md", "Echo.", "2026-02-03"],
];

test("parallel branches adding only fragments merge without conflicts", (t) => {
  const repo = preparedRepo(t);
  for (const [name, text, date] of FIVE) {
    repo.git(["checkout", "-q", "-b", `card-${name}`, "main"]);
    repo.run();
    addFragment(repo, name, text, date);
  }
  mergeAll(repo, FIVE.map(([name]) => `card-${name}`));
  assert.deepEqual(repo.fragments(), FIVE.map(([name]) => name));
});

test("parallel branches compiling the same fragments produce no duplicates", (t) => {
  const repo = preparedRepo(t);
  for (const [name, text, date] of FIVE) addFragment(repo, name, text, date);
  repo.publish();
  const branches = [1, 2, 3, 4, 5].map((n) => `card-${n}`);
  for (const branch of branches) {
    repo.git(["checkout", "-q", "-b", branch, "main"]);
    repo.run();
    repo.commit(branch, "2026-03-01");
  }
  mergeAll(repo, branches);
  const changelog = repo.read();
  assertNoDuplicates(changelog);
  assert.deepEqual(repo.fragments(), []);
  assert.equal(
    changelog,
    `${HEADER}
## [2026-02-03]

### Added

- Delta.

### Removed

- Echo.

## [2026-02-02]

### Fixed

- Charlie.

## [2026-02-01]

### Added

- Alpha.

### Changed

- Bravo.
${OLD_SECTION}`,
  );
});

// "date|category|entry" of every dated item of a changelog.
function releases(changelog) {
  const found = [];
  let date;
  let category;
  for (const line of changelog.split("\n")) {
    if (line.startsWith("## ")) date = line;
    else if (line.startsWith("### ")) category = line;
    else if (line.startsWith("- ")) found.push(`${date}|${category}|${line}`);
  }
  return found.sort();
}

// Branch points after 1..n publications, so each branch compiles a different set.
// `union` may repeat lines then; the next run of the script must leave every
// entry exactly once, in the same place a single compilation would.
function staggeredScenario(t, fragments, order) {
  const repo = preparedRepo(t);
  const branches = [];
  for (const [index, [name, text, date]] of fragments.entries()) {
    addFragment(repo, name, text, date);
    repo.publish();
    repo.git(["branch", `card-${index}`]);
    branches.push(`card-${index}`);
  }
  repo.git(["checkout", "-q", "-b", "reference"]);
  repo.run();
  const expected = releases(repo.read());
  repo.git(["reset", "-q", "--hard"]);
  for (const branch of branches) {
    repo.git(["checkout", "-q", branch]);
    repo.run();
    repo.commit(branch, "2026-03-01");
  }
  mergeAll(repo, order(branches));
  repo.run();
  const changelog = repo.read();
  assertNoDuplicates(changelog);
  assert.deepEqual(releases(changelog), expected, changelog);
  repo.run();
  assert.equal(repo.read(), changelog, "the repair must be idempotent");
  return changelog;
}

const ORDERS = [(b) => b, (b) => [...b].reverse(), (b) => [b[2], b[0], b[4], b[1], b[3]]];

// Deterministic pseudo-random generator, so failures are reproducible.
function generator(seed) {
  return (limit) => {
    seed = (seed * 48271) % 2147483647;
    return seed % limit;
  };
}

test("branches compiling different sets merge without conflicts, in any order", (t) => {
  for (const order of ORDERS) staggeredScenario(t, FIVE, order);
});

test("staggered branches end up clean with random names, categories and dates", (t) => {
  const categories = ["added", "changed", "fixed"];
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 5); seed += 1) {
    const random = generator(seed);
    const fragments = [0, 1, 2, 3, 4].map((i) => [
      `${random(1000)}-${i}.${categories[random(3)]}.md`,
      `${"ABCDEFG"[random(7)]} entry ${i}.`,
      `2026-02-0${1 + random(3)}`,
    ]);
    staggeredScenario(t, fragments, ORDERS[seed % ORDERS.length]);
  }
});

test("a second commit keeps the branch's own unpublished fragment", (t) => {
  const repo = preparedRepo(t);
  repo.git(["checkout", "-q", "-b", "card"]);
  addFragment(repo, "mine.added.md", "Mine.");
  repo.run();
  assert.deepEqual(repo.fragments(), ["mine.added.md"]);
  assert.ok(!repo.read().includes("Mine."));
});

test("without a remote branch nothing is compiled", (t) => {
  const repo = createRepo(t);
  repo.run();
  addFragment(repo, "mine.added.md", "Mine.");
  assert.match(repo.run(), /nothing compiled/);
  assert.deepEqual(repo.fragments(), ["mine.added.md"]);
});

test("a published fragment edited locally is left untouched with a warning", (t) => {
  const repo = preparedRepo(t);
  addFragment(repo, "mine.added.md", "Mine.");
  repo.publish();
  repo.write(".changelog.d/mine.added.md", "Mine, rewritten.");
  assert.match(repo.run(), /WARNING: .*differs/);
  assert.equal(repo.read(".changelog.d/mine.added.md"), "Mine, rewritten.");
});

test("setup is created once and CRLF changelogs keep their line endings", (t) => {
  const repo = createRepo(t, { changelog: (HEADER + OLD_SECTION).replaceAll("\n", "\r\n") });
  repo.run();
  repo.run();
  assert.equal(repo.read(".gitattributes"), "CHANGELOG.md merge=union\n");
  assert.ok(existsSync(join(repo.dir, ".changelog.d/.gitkeep")));
  repo.commit("setup", "2026-01-01");
  addFragment(repo, "x.fixed.md", "- One.\n  More.\n- Two.\n", "2026-02-05");
  repo.publish();
  repo.run();
  assert.ok(repo.read().includes("## [2026-02-05]\r\n\r\n### Fixed\r\n\r\n- One.\r\n  More.\r\n- Two.\r\n\r\n## [2026-01-01]"));
});

test("an ignored fragment folder is an error", (t) => {
  const repo = createRepo(t);
  repo.write(".gitignore", ".changelog.d/\n");
  assert.throws(() => repo.run(), /ignored by git/);
});

test("--migrate dates published entries and turns the others into fragments", (t) => {
  const repo = createRepo(t, { changelog: `${HEADER}\n### Added\n\n- Published.\n${OLD_SECTION}` });
  repo.commit("published", "2026-02-10");
  repo.publish();
  repo.write("CHANGELOG.md", `${HEADER}\n### Added\n\n- Published.\n- Pending.\n${OLD_SECTION}`);
  repo.commit("pending", "2026-02-11");
  assert.match(repo.run(), /--migrate/);
  repo.run("--migrate");
  assert.equal(repo.read(), `${HEADER}\n## [2026-02-10]\n\n### Added\n\n- Published.\n${OLD_SECTION}`);
  const [fragment] = repo.fragments();
  assert.match(fragment, /^migrated-[0-9a-f]{8}\.added\.md$/);
  assert.equal(repo.read(`.changelog.d/${fragment}`), "- Pending.\n");
});
