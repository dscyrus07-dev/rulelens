# Contributing

Thanks for improving RuleLens.

## Good contributions

- A sourced compatibility fix for an agent's instruction semantics
- A minimal fixture reproducing a scope or frontmatter edge case
- A deterministic diagnostic with a low false-positive rate
- Clearer JSON output without breaking the current schema
- Cross-platform fixes for Windows, macOS, or Linux

## Before opening a pull request

```bash
npm run check
npm test
node bin/rulelens.js check . --strict
```

Keep pull requests focused. For a new agent format, include:

1. A link to primary vendor documentation.
2. A fixture-backed test.
3. The applicability mode and its uncertainty.
4. README support-matrix changes.

Do not add network calls, telemetry, model dependencies, or instruction execution without first opening a design issue.
