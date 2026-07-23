# Security Policy

## Model

RuleLens treats every discovered instruction file as untrusted text.

It:

- reads files inside the selected repository;
- parses limited frontmatter and Markdown references;
- never executes instruction content;
- never resolves remote imports;
- never reads user-level rules outside the selected repository;
- makes no network or AI-provider calls;
- sends no telemetry.

Repository traversal skips common generated and dependency directories including `.git`, `node_modules`, build output, and coverage.

## Reporting

Please report a vulnerability through GitHub's private security advisory flow:

https://github.com/divyanshu-iitian/rulelens/security/advisories/new

Do not open a public issue for vulnerabilities that could expose user data or enable code execution.
