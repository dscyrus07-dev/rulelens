# Repository Instructions

RuleLens is a zero-runtime-dependency Node.js CLI that explains which AI coding-agent instruction files apply to a target path.

## Development

- Support Node.js 20 and newer.
- Use ES modules and the Node.js standard library.
- Keep scanner output deterministic and local-only.
- Do not execute, evaluate, or remotely resolve discovered instructions.
- Treat vendor-dependent semantic selection as conditional, not certain.
- Preserve the versioned JSON result shape unless making an explicit schema change.

## Validation

Run before finishing:

```bash
npm run check
npm test
node bin/rulelens.js check . --strict
```

Add fixture-backed tests for every new rule format, glob behavior, or diagnostic.
