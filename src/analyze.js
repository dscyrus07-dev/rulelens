import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

import { matchesPatterns } from "./glob.js";

const BIDI_PATTERN = /[\u202A-\u202E\u2066-\u2069]/u;

function finding(severity, code, instruction, message) {
  return {
    severity,
    code,
    path: instruction.relativePath,
    message,
  };
}

function normalizedBody(body) {
  return body
    .toLowerCase()
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function referencedPaths(instruction) {
  const references = [];
  for (const match of instruction.body.matchAll(
    /(?:^|[\s(])@([A-Za-z0-9_./-]+\.[A-Za-z0-9]+)(?=$|[\s),.;:])/g,
  )) {
    references.push(match[1]);
  }
  for (const match of instruction.body.matchAll(
    /\[[^\]]+\]\((?!https?:|mailto:|#)([^)\s#]+)(?:#[^)]+)?\)/g,
  )) {
    // Markdown links may carry %-encoding (spaces) or a "title" attribute;
    // both would false-positive as missing files.
    let reference = match[1];
    try {
      reference = decodeURIComponent(reference);
    } catch {
      // Leave undecodable escapes untouched; fs.access will report them.
    }
    references.push(reference);
  }
  return references;
}

export async function analyzeRepository(scan) {
  const findings = [];
  const hashes = new Map();

  for (const instruction of scan.instructions) {
    if (instruction.malformedFrontmatter) {
      findings.push(
        finding(
          "error",
          "RL001",
          instruction,
          "frontmatter opens with --- but has no closing delimiter",
        ),
      );
    }

    if (!instruction.body.trim()) {
      findings.push(
        finding("error", "RL002", instruction, "instruction body is empty"),
      );
    }

    if (
      instruction.mode === "agent-requested" &&
      !instruction.description.trim()
    ) {
      findings.push(
        finding(
          "warning",
          "RL003",
          instruction,
          "agent-requested rule has no description for discovery",
        ),
      );
    }

    if (
      instruction.mode === "always" &&
      instruction.patterns.length > 0
    ) {
      findings.push(
        finding(
          "warning",
          "RL004",
          instruction,
          "always-on rule also declares path patterns",
        ),
      );
    }

    if (
      ["always", "ancestor"].includes(instruction.mode) &&
      instruction.approximateTokens > 2000
    ) {
      findings.push(
        finding(
          "warning",
          "RL005",
          instruction,
          `always-loaded context is approximately ${instruction.approximateTokens} tokens`,
        ),
      );
    }

    if (BIDI_PATTERN.test(instruction.content)) {
      findings.push(
        finding(
          "error",
          "RL006",
          instruction,
          "contains hidden bidirectional control characters",
        ),
      );
    }

    if (
      instruction.mode === "path" &&
      !scan.files.some((file) => matchesPatterns(file, instruction.patterns))
    ) {
      findings.push(
        finding(
          "warning",
          "RL007",
          instruction,
          `path patterns match no repository files: ${instruction.patterns.join(", ")}`,
        ),
      );
    }

    for (const reference of referencedPaths(instruction)) {
      const resolved = path.resolve(path.dirname(instruction.path), reference);
      try {
        await fs.access(resolved);
      } catch {
        findings.push(
          finding(
            "error",
            "RL008",
            instruction,
            `referenced file does not exist: ${reference}`,
          ),
        );
      }
    }

    const body = normalizedBody(instruction.body);
    if (body.length > 80) {
      const hash = crypto.createHash("sha256").update(body).digest("hex");
      const existing = hashes.get(hash);
      if (existing) {
        findings.push(
          finding(
            "warning",
            "RL009",
            instruction,
            `duplicates instruction content from ${existing}`,
          ),
        );
      } else {
        hashes.set(hash, instruction.relativePath);
      }
    }
  }

  const packageManagers = new Map([
    ["npm", /\bnpm\s+(?:ci|install|run)\b/i],
    ["pnpm", /\bpnpm\s+(?:install|run|exec|test|build)\b/i],
    ["yarn", /\byarn\s+(?:install|run|test|build|workspace)\b/i],
    ["bun", /\bbun\s+(?:install|run|test|build)\b/i],
  ]);
  const detected = [];
  for (const instruction of scan.instructions) {
    for (const [manager, pattern] of packageManagers) {
      if (pattern.test(instruction.body)) {
        detected.push({ manager, instruction });
      }
    }
  }
  const managers = new Set(detected.map((item) => item.manager));
  if (managers.size > 1) {
    const first = detected[0].instruction;
    findings.push(
      finding(
        "warning",
        "RL010",
        first,
        `multiple package managers appear in agent instructions: ${[...managers].join(", ")}`,
      ),
    );
  }

  return findings.sort(
    (left, right) =>
      ["error", "warning"].indexOf(left.severity) -
        ["error", "warning"].indexOf(right.severity) ||
      left.path.localeCompare(right.path) ||
      left.code.localeCompare(right.code),
  );
}
