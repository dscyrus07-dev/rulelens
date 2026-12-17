import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";

import { checkRepository, explain, scanRepository } from "../src/index.js";

const execFileAsync = promisify(execFile);

async function createFixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "rulelens-"));
  const files = {
    "AGENTS.md": "# Shared\nUse npm run test.\n",
    "packages/web/AGENTS.md": "# Web\nUse accessible components.\n",
    "packages/web/AGENTS.override.md":
      "# Web override\nUse pnpm test for this package.\n",
    "packages/web/src/page.tsx": "export default function Page() {}\n",
    "packages/api/src/user.ts": "export const user = {};\n",
    ".cursor/rules/react.mdc": `---
description: React component rules
globs: "packages/web/**/*.tsx"
alwaysApply: false
---
Use semantic HTML.
`,
    ".cursor/rules/dead.mdc": `---
description: Dead rule
globs: "legacy/**/*.php"
alwaysApply: false
---
Use strict types.
`,
    ".github/copilot-instructions.md": "# Copilot\nRun tests before finish.\n",
    ".github/instructions/tests.instructions.md": `---
applyTo: "**/*.test.js"
---
Do not over-mock.
`,
    "CLAUDE.md": "# Claude\nRead @docs/missing.md\n",
    ".claude/rules/api.md": `---
paths:
  - "packages/api/**/*.ts"
---
Keep handlers small.
`,
  };

  for (const [relativePath, content] of Object.entries(files)) {
    const destination = path.join(root, relativePath);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, content);
  }

  return root;
}

test("discovers instruction formats without reading unrelated files", async (t) => {
  const root = await createFixture();
  t.after(() => fs.rm(root, { recursive: true, force: true }));

  const scan = await scanRepository(root);
  assert.equal(scan.instructions.length, 9);
  assert.deepEqual(
    scan.instructions.find((item) => item.relativePath.endsWith("react.mdc"))
      .patterns,
    ["packages/web/**/*.tsx"],
  );
});

test("explains scoped rules and Codex overrides", async (t) => {
  const root = await createFixture();
  t.after(() => fs.rm(root, { recursive: true, force: true }));

  const report = await explain(root, "packages/web/src/page.tsx", [
    "codex",
    "cursor",
    "copilot",
  ]);

  const codex = report.agents.codex;
  assert.equal(
    codex.find((entry) => entry.instruction.relativePath === "AGENTS.md")
      .status,
    "applies",
  );
  assert.equal(
    codex.find(
      (entry) => entry.instruction.relativePath === "packages/web/AGENTS.md",
    ).status,
    "does-not-apply",
  );
  assert.equal(
    codex.find((entry) =>
      entry.instruction.relativePath.endsWith("AGENTS.override.md"),
    ).status,
    "applies",
  );
  assert.equal(
    report.agents.cursor.find((entry) =>
      entry.instruction.relativePath.endsWith("react.mdc"),
    ).status,
    "applies",
  );
});

test("reports broken references, dead globs, and instruction drift", async (t) => {
  const root = await createFixture();
  t.after(() => fs.rm(root, { recursive: true, force: true }));

  const report = await checkRepository(root);
  assert.ok(report.findings.some((item) => item.code === "RL007"));
  assert.ok(report.findings.some((item) => item.code === "RL008"));
  assert.ok(report.findings.some((item) => item.code === "RL010"));
  assert.equal(report.summary.errors, 1);
});

test("accepts percent-encoded and titled markdown references", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "rulelens-refs-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const files = {
    "CLAUDE.md":
      "# Claude\nSee [guide](docs/my%20guide.md) and [ref](docs/ref.md \"reference\").\n",
    "docs/my guide.md": "# Guide\n",
    "docs/ref.md": "# Ref\n",
  };
  for (const [relativePath, content] of Object.entries(files)) {
    const destination = path.join(root, relativePath);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await fs.writeFile(destination, content);
  }

  const report = await checkRepository(root);
  assert.equal(
    report.findings.filter((item) => item.code === "RL008").length,
    0,
  );
});

test("--version reads the package manifest", async (t) => {
  const bin = path.resolve("bin/rulelens.js");
  const { stdout } = await execFileAsync(process.execPath, [bin, "--version"], {
    cwd: path.resolve("."),
  });
  const manifest = JSON.parse(
    await fs.readFile(path.resolve("package.json"), "utf8"),
  );
  assert.equal(stdout.trim(), manifest.version);
});

test("CLI emits stable JSON output", async (t) => {
  const root = await createFixture();
  t.after(() => fs.rm(root, { recursive: true, force: true }));

  const bin = path.resolve("bin/rulelens.js");
  const { stdout } = await execFileAsync(
    process.execPath,
    [bin, "explain", "packages/api/src/user.ts", "--root", root, "--agent", "claude", "--json"],
    { cwd: path.resolve(".") },
  );
  const output = JSON.parse(stdout);
  assert.equal(output.schemaVersion, 1);
  assert.equal(output.target, "packages/api/src/user.ts");
  assert.equal(
    output.agents.claude.find((entry) =>
      entry.instruction.relativePath.endsWith("api.md"),
    ).status,
    "applies",
  );
});
