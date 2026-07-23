import path from "node:path";

import { analyzeRepository } from "./analyze.js";
import { discoverInstructions, SUPPORTED_AGENTS } from "./discovery.js";
import { explainTarget } from "./explain.js";

export { SUPPORTED_AGENTS };

export async function scanRepository(root = ".") {
  return discoverInstructions(path.resolve(root));
}

export async function checkRepository(root = ".") {
  const scan = await scanRepository(root);
  const findings = await analyzeRepository(scan);
  return {
    schemaVersion: 1,
    root: scan.root,
    summary: {
      instructions: scan.instructions.length,
      errors: findings.filter((item) => item.severity === "error").length,
      warnings: findings.filter((item) => item.severity === "warning").length,
      approximateTokens: scan.instructions.reduce(
        (sum, item) => sum + item.approximateTokens,
        0,
      ),
    },
    findings,
  };
}

export async function explain(root, target, agents = ["codex"]) {
  const scan = await scanRepository(root);
  return explainTarget(scan, target, agents);
}
