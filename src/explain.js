import path from "node:path";

import { matchesPatterns, normalizePath } from "./glob.js";

function isInScope(target, scopeDirectory) {
  if (!scopeDirectory) return true;
  return target === scopeDirectory || target.startsWith(`${scopeDirectory}/`);
}

function decisionFor(instruction, target) {
  if (instruction.mode === "always") {
    return { status: "applies", reason: "repository-wide rule" };
  }
  if (instruction.mode === "ancestor") {
    return isInScope(target, instruction.scopeDirectory)
      ? {
          status: "applies",
          reason: instruction.scopeDirectory
            ? `target is under ${instruction.scopeDirectory}/`
            : "target is inside repository scope",
        }
      : {
          status: "does-not-apply",
          reason: `target is outside ${instruction.scopeDirectory}/`,
        };
  }
  if (instruction.mode === "path") {
    return matchesPatterns(target, instruction.patterns)
      ? {
          status: "applies",
          reason: `matched ${instruction.patterns.join(", ")}`,
        }
      : {
          status: "does-not-apply",
          reason: `did not match ${instruction.patterns.join(", ")}`,
        };
  }
  return {
    status: "conditional",
    reason: "agent decides from the rule description",
  };
}

function applyCodexOverrides(entries) {
  const overrideScopes = new Set(
    entries
      .filter(
        (entry) =>
          entry.status === "applies" &&
          entry.instruction.kind === "agents-override",
      )
      .map((entry) => entry.instruction.scopeDirectory),
  );

  return entries.map((entry) => {
    if (
      entry.instruction.kind === "agents" &&
      overrideScopes.has(entry.instruction.scopeDirectory)
    ) {
      return {
        ...entry,
        status: "does-not-apply",
        reason: "replaced by AGENTS.override.md in the same scope",
      };
    }
    return entry;
  });
}

function comparePrecedence(left, right) {
  const leftDepth = left.instruction.scopeDirectory.split("/").filter(Boolean).length;
  const rightDepth = right.instruction.scopeDirectory
    .split("/")
    .filter(Boolean).length;
  if (leftDepth !== rightDepth) return leftDepth - rightDepth;
  return left.instruction.relativePath.localeCompare(
    right.instruction.relativePath,
  );
}

export function explainTarget(scan, targetPath, agents) {
  const absoluteTarget = path.resolve(scan.root, targetPath);
  const target = normalizePath(path.relative(scan.root, absoluteTarget));

  if (target.startsWith("../") || path.isAbsolute(target)) {
    throw new Error("target must stay inside the repository root");
  }

  const selectedAgents = agents.length ? agents : ["codex"];
  const results = {};

  for (const agent of selectedAgents) {
    let entries = scan.instructions
      .filter((instruction) => instruction.agents.includes(agent))
      .map((instruction) => ({
        instruction,
        ...decisionFor(instruction, target),
      }));

    if (agent === "codex") entries = applyCodexOverrides(entries);
    results[agent] = entries.sort(comparePrecedence);
  }

  return {
    schemaVersion: 1,
    root: scan.root,
    target,
    agents: results,
  };
}
