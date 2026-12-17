<div align="center">

# RuleLens

### See which AI coding-agent instructions apply before the agent does.

`AGENTS.md`, `CLAUDE.md`, Cursor rules, Copilot instructions, and `GEMINI.md` all have different scopes. RuleLens turns that invisible context into an explainable map.

[![CI](https://github.com/dscyrus07-dev/rulelens/actions/workflows/ci.yml/badge.svg)](https://github.com/dscyrus07-dev/rulelens/actions/workflows/ci.yml)
[![Node.js 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)](package.json)
[![Zero dependencies](https://img.shields.io/badge/runtime_dependencies-0-2563eb)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-16a34a.svg)](LICENSE)

[Quick start](#quick-start) · [Supported formats](#supported-formats) · [Checks](#what-check-finds) · [JSON API](#automation-and-json) · [Contributing](CONTRIBUTING.md)

</div>

## The problem

A repository can contain all of these at once:

```text
AGENTS.md
packages/web/AGENTS.override.md
CLAUDE.md
.claude/rules/backend.md
.cursor/rules/react.mdc
.github/copilot-instructions.md
.github/instructions/tests.instructions.md
GEMINI.md
```

The rules visible to an agent change with the target file, nesting, frontmatter globs, overrides, and agent-specific behavior. When these files drift, agents quietly receive the wrong package manager, stale paths, duplicate context, or conflicting guidance.

RuleLens answers:

```text
For packages/web/src/page.tsx, what will Codex, Claude, Cursor,
Copilot, Gemini, and Windsurf see—and why?
```

It is deterministic, local-only, and makes no model or network calls.

## Quick start

Run directly from GitHub:

```bash
npx github:dscyrus07-dev/rulelens scan .
```

Explain one target for every supported agent:

```bash
npx github:dscyrus07-dev/rulelens explain src/api/users.ts --agent all
```

Clone for local development:

```bash
git clone https://github.com/dscyrus07-dev/rulelens.git
cd rulelens
npm link
rulelens --help
```

## Commands

### `rulelens scan`

Discover instruction files, their modeled scope, relevant agents, and approximate context cost.

```text
$ rulelens scan .

RuleLens found 4 instruction files

AGENTS.md                              codex,copilot,cursor | repository | ~412 tokens
.cursor/rules/react.mdc                cursor | src/**/*.tsx | ~188 tokens
.github/copilot-instructions.md        copilot | always | ~230 tokens
CLAUDE.md                              claude | repository | ~355 tokens

Total discoverable instruction context: ~1.2k tokens
```

### `rulelens explain`

Show rules that apply, rules whose activation is agent-decided, and the reason for each decision.

```bash
rulelens explain packages/web/src/page.tsx --agent cursor
rulelens explain packages/api/src/user.ts --agent all
```

```text
Effective instruction map for packages/web/src/page.tsx

cursor
  applies      AGENTS.md                    ~412 tokens
               target is inside repository scope
  applies      .cursor/rules/react.mdc      ~188 tokens
               matched packages/web/**/*.tsx
  conditional  .cursor/rules/review.mdc     ~95 tokens
               agent decides from the rule description
```

### `rulelens check`

Run structural checks suitable for local development and CI:

```bash
rulelens check .
rulelens check . --strict
rulelens check . --json
```

Default behavior exits non-zero for errors. `--strict` also fails on warnings.

## Supported formats

| Agent | Sources modeled | Scope behavior |
| --- | --- | --- |
| Codex | `AGENTS.md`, `AGENTS.override.md` | Ancestor directories; same-scope override replaces `AGENTS.md` |
| Claude Code | `CLAUDE.md`, `CLAUDE.local.md`, `.claude/CLAUDE.md`, `.claude/rules/**/*.md` | Ancestor or repository-wide; `paths` frontmatter for path rules |
| Cursor | `.cursor/rules/**/*.mdc`, `.cursor/rules/**/*.md`, `.cursorrules`, `AGENTS.md` | `alwaysApply`, `globs`, or agent-requested |
| GitHub Copilot | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md`, `AGENTS.md` | Repository-wide or `applyTo` patterns |
| Gemini CLI | `GEMINI.md` | Ancestor-directory scope |
| Windsurf | `.windsurfrules` | Repository-wide legacy rule |

RuleLens reports **modeled applicability**, not the private final prompt of a vendor runtime. Rules that depend on semantic selection are labeled `conditional` instead of being presented as certain.

## What `check` finds

| Rule | Severity | Finding |
| --- | --- | --- |
| `RL001` | Error | Unclosed YAML frontmatter |
| `RL002` | Error | Empty instruction body |
| `RL003` | Warning | Agent-requested rule without a description |
| `RL004` | Warning | Always-on rule that also declares path patterns |
| `RL005` | Warning | Always-loaded file above the context budget |
| `RL006` | Error | Hidden bidirectional Unicode control characters |
| `RL007` | Warning | Path patterns that match no repository files |
| `RL008` | Error | Broken `@file` import or relative Markdown link |
| `RL009` | Warning | Duplicate normalized instruction content |
| `RL010` | Warning | Multiple package managers named across instructions |

The checks intentionally focus on facts RuleLens can establish without an LLM. It does not pretend to prove that prose is correct or that two natural-language rules are semantically compatible.

## Automation and JSON

Every command supports stable JSON output:

```bash
rulelens scan . --json
rulelens explain src/index.ts --agent all --json
rulelens check . --json
```

Top-level output includes `"schemaVersion": 1`. The library API is also exported:

```js
import { checkRepository, explain, scanRepository } from "rulelens";

const scan = await scanRepository(".");
const map = await explain(".", "src/index.ts", ["codex", "cursor"]);
const report = await checkRepository(".");
```

CI example:

```yaml
- name: Check AI agent instructions
  run: npx github:dscyrus07-dev/rulelens check . --strict
```

## Design principles

- **Explain, do not guess.** Every applicability result includes a reason.
- **Local by default.** Repository instructions never leave the machine.
- **No model required.** CI stays deterministic, fast, and free.
- **Conditional means conditional.** Semantic runtime choices are not misreported as facts.
- **One target at a time.** Context only becomes meaningful relative to the file being changed.
- **Machine-readable first.** Human output and JSON come from the same result model.

## Current limits

- Frontmatter parsing covers the scalar and list fields used by supported rule formats; it is not a general YAML parser.
- Globs support `*`, `**`, `?`, brace alternatives, ordered negation, and comma-separated patterns.
- User-level rules outside the repository are not read.
- Vendor runtimes can change behavior. Compatibility fixes and sourced test cases are welcome.

## Development

Requires Node.js 20 or newer. There are no runtime dependencies.

```bash
npm test
npm run test:coverage
npm run check
node bin/rulelens.js check . --strict
```

## Why now

Coding agents increasingly load repository instructions automatically, while vendors support different nesting and path-scoping models. [VS Code documents repository and path-specific instructions](https://code.visualstudio.com/docs/agent-customization/custom-instructions), [Claude recommends keeping path-specific procedures out of always-loaded memory](https://code.claude.com/docs/en/memory), and [Cursor distinguishes always-on, glob-scoped, and agent-requested rules](https://docs.cursor.com/context/rules). RuleLens makes that growing context surface inspectable.

## Security

RuleLens only reads repository files. It does not execute discovered instructions, resolve remote imports, access secrets, invoke AI models, or send telemetry. See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © Divyanshu Mishra.

This repository is a maintained derivative of
[divyanshu-iitian/rulelens](https://github.com/divyanshu-iitian/rulelens)
(forked at the initial commit), published for portfolio purposes by
[dscyrus07-dev](https://github.com/dscyrus07-dev). Changes since the fork
point are recorded in `CHANGELOG.md` and
[`docs/technical-audit.md`](docs/technical-audit.md). The MIT license and
copyright notice are retained.
