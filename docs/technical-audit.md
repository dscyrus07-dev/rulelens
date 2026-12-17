# Technical audit — RuleLens

| | |
| --- | --- |
| Source repository | https://github.com/divyanshu-iitian/rulelens |
| Audited commit | `8bc4aea` (`main`, single-commit history) |
| Derivative repository | https://github.com/dscyrus07-dev/rulelens |
| License | MIT (`LICENSE` present, copyright Divyanshu Mishra retained) |
| Audit date | 2026 |

## 1. Summary

RuleLens is a zero-runtime-dependency Node.js 20+ CLI (ESM, ~700 LOC across 8
modules) that answers: *for a given target file, which AI coding-agent
instruction files apply to Codex, Claude Code, Cursor, Copilot, Gemini, and
Windsurf — and why?* Three commands: `scan` (discover + token estimates),
`explain` (per-agent applicability with reasons, including the Codex
`AGENTS.override.md` same-scope replacement rule), `check` (ten structural
diagnostics RL001–RL010). Library API in `src/index.js`; stable
`schemaVersion: 1` JSON output.

The codebase is small, honest about its limits ("modeled applicability, not
the vendor's private prompt"), and already fixture-tested. The audit found the
design faithful to its README; the issues below are edge-case defects, all
fixed in this derivative.

## 2. Audit method

1. Read all of `src/` + `bin/` + tests (every file — the codebase is small).
2. Verified README claims: command surface, per-agent scope table, the ten
   RL codes, JSON shape, zero dependencies, `--strict` exit semantics.
3. Baseline (Node 24): `npm run check` (syntax), `node --test` → **9/9 pass**,
   `rulelens check . --strict` → **clean**, `scan` smoke on the repo itself.
4. `npm audit` → 0 dependencies, trivially clean.
5. History secret scan — clean (1 commit).

## 3. Findings

### 3.1 Fixed in this derivative

| # | Severity | File | Issue |
| --- | --- | --- | --- |
| 1 | Medium | `src/frontmatter.js` | **EOF-terminated frontmatter flagged malformed.** `---\nkey: v\n---` (no trailing newline) is valid YAML frontmatter, but the closing-delimiter search required `\n---\n`, producing an RL001 false positive. **Fix:** accept `\n---` at EOF. |
| 2 | Medium | `src/cli.js` | **`--version` was dead code.** With no positional argument `command` defaults to `"help"`, and the help branch ran first — `rulelens --version` printed usage and exited. **Fix:** version check now precedes the help default; the value is read from `package.json` instead of a hardcoded literal. |
| 3 | Low | `src/analyze.js` | **RL008 false positives on encoded/titled links.** `[x](docs/my%20file.md)` (percent-encoded space) and `[x](a.md "title")` (title attribute) resolved as literal paths and reported missing. **Fix:** capture stops at whitespace and the target is `decodeURIComponent`'d before `fs.access`. |

### 3.2 Verified design choices (not bugs)

- **Nested `.cursorrules`/`.windsurfrules` ignored** — `classify` requires the
  exact root path; nested copies are discovered-then-dropped, matching vendor
  behavior (legacy files are root-only).
- **`AGENTS.override.md` replacement is Codex-only** — `applyCodexOverrides`
  runs solely for `agent === "codex"`; Copilot/Cursor see `AGENTS.md` but not
  the override mechanism, matching upstream's scope table.
- **Negated glob semantics** — `matchesPatterns` is last-match-wins, the
  gitignore model users expect.
- **`explain` on a nonexistent target succeeds** — the tool answers "what
  *would* apply," which is the documented contract.
- **Bracket expressions in globs** (`[abc]`) are treated literally — no
  vendor frontmatter uses them; documented limitation.

### 3.3 Residual risks / follow-ups (not addressed)

- `walk` reads every repository file name (contents only for candidates) —
  fine at repo scale, but no depth/size guard on monorepos.
- `explain` silently accepts nonexistent `--root` until `readdir` ENOENT —
  bin wrapper converts it to a clean `rulelens:` error + exit 2.
- Token estimate is `bytes/4` — a heuristic, clearly labeled `~`.

## 4. Validation evidence

| Check | Result |
| --- | --- |
| `npm test` (`node --test`) | 13/13 pass (was 9; +4) |
| `npm run check` (`node --check` ×9 files) | clean |
| `rulelens check . --strict` | clean |
| `rulelens --version` | prints manifest version |
| `npm audit` | 0 (no runtime dependencies) |
| History secret scan | clean |

## 5. Derivative changes

Tests added: EOF-frontmatter acceptance ×2 (`test/frontmatter.test.js`),
percent-encoded/titled reference acceptance (`test/integration.test.js`),
`--version`-reads-manifest (`test/integration.test.js`).

Docs added under `docs/`: `technical-audit.md` (this file),
`system-design.md`, `MRD.md`, `PRD.md`,
`diagrams/architecture.mmd`, `diagrams/explain-flow.mmd`. `CHANGELOG.md`
gained a derivative entry; README gained the derivative note; repository
metadata repointed; in-page GitHub/CI/npx links updated.
