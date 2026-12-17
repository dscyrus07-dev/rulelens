# Product requirements — RuleLens

## 1. Product statement

RuleLens makes invisible agent context visible: for any file in a repository,
see which instruction files each coding agent will actually load, with the
reason — before the agent runs.

## 2. User stories

- As a **maintainer**, I run `rulelens explain src/api/users.ts --agent all`
  and see Codex, Claude, Cursor, Copilot, Gemini, and Windsurf's effective
  instruction sets for that file.
- As a **CI owner**, `rulelens check . --strict` fails the build on broken
  `@file` references, dead globs, hidden Unicode, or duplicated rules.
- As a **repo hygiene reviewer**, `rulelens scan . --json` feeds dashboards
  with per-file scope and context cost.

## 3. Feature requirements

| Requirement | Detail | Status |
| --- | --- | --- |
| Format coverage | AGENTS(.override).md, CLAUDE(.local).md, GEMINI.md, .cursorrules, .windsurfrules, .cursor/rules, .github/copilot-instructions + instructions/, .claude/rules | shipped |
| Scope model | always / ancestor / path-glob / agent-requested (conditional) | shipped |
| Codex override | same-scope AGENTS.override.md replaces AGENTS.md for codex | shipped |
| Diagnostics | RL001–RL010 (frontmatter, empty body, missing description, contradictions, bloat, bidi chars, dead globs, broken refs, duplication, PM drift) | shipped |
| JSON/API | `schemaVersion: 1` on every command + `src/index.js` exports | shipped |
| Exit codes | 0 clean, 1 findings, 2 usage/fs errors | shipped |
| EOF frontmatter | `---` at EOF without trailing newline accepted | **this derivative** |
| Reference decoding | %-encoded + titled markdown links resolve for RL008 | **this derivative** |
| `--version` | reachable, manifest-driven | **this derivative** (was dead code) |

## 4. Release-quality gates (this derivative)

- `node --test`: 13/13 (was 9; +4 fixture-backed tests per AGENTS.md policy).
- `npm run check` (`node --check` all sources): clean.
- `rulelens check . --strict`: clean on the repo itself.
- `npm audit`: 0 vulnerabilities (zero runtime deps).

## 5. Non-goals for this derivative

- No new diagnostics or agent formats (additions need upstream-sourced vendor
  semantics per CONTRIBUTING.md).
- No dependencies added — the zero-dep constraint is a feature.
- No schema changes (`schemaVersion` stays 1).
