# System design — RuleLens

How RuleLens is built as of the audited `main`. Single ESM package, zero
runtime dependencies, Node.js ≥20, `node --test` for tests.

## 1. Modules

```
bin/rulelens.js    → thin wrapper: run(argv).catch → "rulelens: <msg>", exit 2
src/
  cli.js           → arg parsing, command dispatch, --version (from package.json)
  index.js         → library API: scanRepository / checkRepository / explain
  discovery.js     → file walk + per-format classification (the agent model)
  frontmatter.js   → minimal YAML-frontmatter subset parser + toPatterns
  glob.js          → glob→RegExp (**, ?, {a,b}, !negation) + matchesPatterns
  analyze.js       → the ten RL diagnostics
  explain.js       → per-agent applicability + Codex override pass + ordering
  format.js        → human output (NO_COLOR aware) + JSON serializer shape
test/              → frontmatter, glob, and fixture-backed integration tests
```

## 2. Data flow

### 2.1 `scan`

`walk` lists all files (skipping `.git`, `node_modules`, `dist`, …) →
`classify` maps each candidate path to a *kind*, *agent set*, *mode*
(`always` | `ancestor` | `path` | `agent-requested`), *scopeDirectory*, and
frontmatter-derived *patterns*. Output: instruction list + token estimates
(`bytes/4`).

### 2.2 `explain <target>`

For each selected agent: filter to its instructions → `decisionFor` —
`always`→applies; `ancestor`→scope-directory prefix check; `path`→glob
match; `agent-requested`→conditional ("agent decides"). Then the Codex-only
pass marks an `AGENTS.md` `does-not-apply` when an `AGENTS.override.md` in the
same scope directory applies. Entries sort by scope depth then path.

### 2.3 `check`

Runs the instruction list through ten diagnostics: malformed frontmatter
(RL001), empty body (RL002), undocumented agent-requested rules (RL003),
always-on+patterns contradiction (RL004), >2k-token always-loaded files
(RL005), hidden bidirectional Unicode (RL006), dead globs (RL007), broken
`@file`/markdown references (RL008), duplicate normalized content (RL009),
package-manager drift (RL010). Errors → exit 1; `--strict` fails on warnings.

## 3. The agent model (discovery.js)

| Format | Agents | Mode |
| --- | --- | --- |
| `AGENTS.md` / `AGENTS.override.md` | codex, copilot, cursor | ancestor (owning dir) |
| `CLAUDE.md`, `CLAUDE.local.md`, `.claude/CLAUDE.md` | claude | ancestor |
| `GEMINI.md` | gemini | ancestor |
| `.cursorrules`, `.windsurfrules` | cursor, windsurf | always (root only) |
| `.cursor/rules/*.mdc|.md` | cursor | alwaysApply→always, globs→path, else agent-requested |
| `.github/copilot-instructions.md` | copilot | always |
| `.github/instructions/*.instructions.md` | copilot | applyTo→path, else agent-requested |
| `.claude/rules/**/*.md` | claude | paths→path, else always |

## 4. Trust boundaries

- Reads repository files only; never executes, fetches, or evals discovered
  content (AGENTS.md contract).
- Vendor semantic selection is reported `conditional`, never `applies`.
- `explain` refuses targets escaping the repository root (`../` rejected).

## 5. Failure modes

| Failure | Result |
| --- | --- |
| Unknown command/option | `rulelens: <error>`, exit 2 |
| Target escapes root | thrown error → exit 2 |
| Missing root dir | fs error → exit 2 |
| check with errors / strict+warnings | findings printed, exit 1 |

## 6. Diagrams

- `diagrams/architecture.mmd` — modules and data flow.
- `diagrams/explain-flow.mmd` — decision sequence for one target.
