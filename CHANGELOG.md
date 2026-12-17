# Changelog

All notable changes to RuleLens will be documented here.

## Derivative maintenance entry (2026)

Maintained derivative fork: https://github.com/dscyrus07-dev/rulelens
(upstream `divyanshu-iitian/rulelens`, forked at the initial commit).
Entries below are the unchanged upstream history.

### Fixed

- **frontmatter:** a `---` closing delimiter at EOF without a trailing
  newline was flagged malformed (RL001 false positive); EOF-terminated
  frontmatter is now accepted
- **check (RL008):** percent-encoded and titled Markdown link targets
  (`[x](docs/my%20file.md)`, `[x](a.md "title")`) no longer false-positive
  as missing references — targets are URL-decoded and stop at whitespace
- **cli:** `--version`/`-v` was unreachable — the implicit `help` command
  short-circuited first; version now prints (read from `package.json`,
  ending the hardcoded-string drift)

### Added

- 4 regression tests: EOF frontmatter (2), reference decoding (1),
  `--version` manifest check (1)
- `docs/technical-audit.md`, `docs/system-design.md`, `docs/MRD.md`,
  `docs/PRD.md`, `docs/diagrams/*.mmd`

## [0.1.0] - 2026-07-23

### Added

- Discovery for Codex, Claude Code, Cursor, GitHub Copilot, Gemini CLI, and Windsurf instruction files.
- Target-specific applicability explanations with reasons.
- Structural diagnostics for broken references, dead globs, hidden Unicode, duplicate content, bloat, and package-manager drift.
- Stable JSON output and library API.
- Zero-runtime-dependency CLI with Node.js 20+ support.
