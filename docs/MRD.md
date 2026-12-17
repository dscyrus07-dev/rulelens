# Market requirements — RuleLens

## 1. Problem

Every AI coding agent has its own instruction-file convention — `AGENTS.md`,
`CLAUDE.md`, `.cursor/rules/*.mdc`, `.github/instructions/`, `GEMINI.md`,
`.windsurfrules` — with different scoping (ancestor directories, frontmatter
globs, always-on, agent-selected). In a repo that carries several formats at
once, nobody can answer "what will agent X see for file Y" without simulating
each vendor's loading rules by hand. Drifted instructions silently feed agents
stale paths, wrong package managers, or duplicated context.

## 2. Target users

| Segment | Need |
| --- | --- |
| Maintainers of multi-agent repos | See the effective instruction map per file/agent before committing |
| DevEx / CI owners | A deterministic gate on instruction-file health |
| Agent-tool builders | A local model of cross-vendor applicability semantics |

## 3. Market context

- Vendor CLIs know only their own format; none explains the *others*.
- Linters check generic markdown, not agent scoping semantics.
- IDE plugins are per-vendor and don't run in CI.

Differentiator: **cross-agent, local, explainable** — every verdict carries a
reason, nothing calls a model or a network.

## 4. Requirements

### 4.1 Functional

- FR-1 `scan`: discover all supported formats with scope + token estimate.
- FR-2 `explain`: per-agent applies/conditional/does-not-apply with reasons,
  including Codex `AGENTS.override.md` same-scope replacement.
- FR-3 `check`: structural diagnostics (RL001–RL010) with CI-friendly exit
  codes and `--strict`.
- FR-4 Stable JSON output (`schemaVersion: 1`) + library API.
- FR-5 Frontmatter accepted at EOF without trailing newline. *(derivative fix)*
- FR-6 Percent-encoded/titled link targets resolve in RL008. *(derivative fix)*
- FR-7 `--version` prints the manifest version. *(derivative fix — flag was
  unreachable upstream)*

### 4.2 Non-functional

- NFR-1 Zero runtime dependencies; Node.js 20+.
- NFR-2 Deterministic, local-only output — no model/network calls ever.
- NFR-3 Honest uncertainty: semantic selection is `conditional`, not `applies`.

## 5. Out of scope

- Simulating any vendor's exact final prompt (private implementation detail).
- Semantic linting of instruction prose.
- MCP/agent integration — it's a CLI/library, not a server.
