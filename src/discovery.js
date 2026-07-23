import { promises as fs } from "node:fs";
import path from "node:path";

import { parseFrontmatter, toPatterns } from "./frontmatter.js";
import { normalizePath } from "./glob.js";

const SKIP_DIRECTORIES = new Set([
  ".git",
  ".next",
  ".turbo",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "target",
  "vendor",
]);

export const SUPPORTED_AGENTS = [
  "codex",
  "claude",
  "cursor",
  "copilot",
  "gemini",
  "windsurf",
];

function classify(relativePath, attributes) {
  const normalized = normalizePath(relativePath);
  const basename = path.posix.basename(normalized);
  const directory = path.posix.dirname(normalized);

  if (basename === "AGENTS.md" || basename === "AGENTS.override.md") {
    return {
      kind: basename === "AGENTS.override.md" ? "agents-override" : "agents",
      agents: ["codex", "copilot", "cursor"],
      mode: "ancestor",
      scopeDirectory: directory === "." ? "" : directory,
      patterns: [],
    };
  }

  if (
    basename === "CLAUDE.md" ||
    basename === "CLAUDE.local.md" ||
    normalized === ".claude/CLAUDE.md"
  ) {
    return {
      kind: "claude-memory",
      agents: ["claude"],
      mode: "ancestor",
      scopeDirectory: directory === ".claude" ? "" : directory,
      patterns: [],
    };
  }

  if (basename === "GEMINI.md") {
    return {
      kind: "gemini-context",
      agents: ["gemini"],
      mode: "ancestor",
      scopeDirectory: directory === "." ? "" : directory,
      patterns: [],
    };
  }

  if (normalized === ".cursorrules") {
    return {
      kind: "cursor-legacy",
      agents: ["cursor"],
      mode: "always",
      scopeDirectory: "",
      patterns: [],
    };
  }

  if (normalized === ".windsurfrules") {
    return {
      kind: "windsurf-legacy",
      agents: ["windsurf"],
      mode: "always",
      scopeDirectory: "",
      patterns: [],
    };
  }

  if (
    normalized.startsWith(".cursor/rules/") &&
    (basename.endsWith(".mdc") || basename.endsWith(".md"))
  ) {
    const patterns = toPatterns(attributes.globs);
    return {
      kind: "cursor-rule",
      agents: ["cursor"],
      mode:
        attributes.alwaysApply === true
          ? "always"
          : patterns.length
            ? "path"
            : "agent-requested",
      scopeDirectory: "",
      patterns,
    };
  }

  if (normalized === ".github/copilot-instructions.md") {
    return {
      kind: "copilot-repository",
      agents: ["copilot"],
      mode: "always",
      scopeDirectory: "",
      patterns: [],
    };
  }

  if (
    normalized.startsWith(".github/instructions/") &&
    basename.endsWith(".instructions.md")
  ) {
    const patterns = toPatterns(attributes.applyTo);
    return {
      kind: "copilot-path",
      agents: ["copilot"],
      mode: patterns.length ? "path" : "agent-requested",
      scopeDirectory: "",
      patterns,
    };
  }

  if (
    normalized.startsWith(".claude/rules/") &&
    basename.endsWith(".md")
  ) {
    const patterns = toPatterns(attributes.paths);
    return {
      kind: "claude-rule",
      agents: ["claude"],
      mode: patterns.length ? "path" : "always",
      scopeDirectory: "",
      patterns,
    };
  }

  return null;
}

async function walk(directory, root, files) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory() && SKIP_DIRECTORIES.has(entry.name)) continue;

    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(absolutePath, root, files);
    } else if (entry.isFile()) {
      files.push(normalizePath(path.relative(root, absolutePath)));
    }
  }
}

export async function listRepositoryFiles(root) {
  const files = [];
  await walk(root, root, files);
  return files.sort();
}

export async function discoverInstructions(root) {
  const files = await listRepositoryFiles(root);
  const instructions = [];

  for (const relativePath of files) {
    const normalized = normalizePath(relativePath);
    const basename = path.posix.basename(normalized);
    const isCandidate =
      ["AGENTS.md", "AGENTS.override.md", "CLAUDE.md", "CLAUDE.local.md", "GEMINI.md", ".cursorrules", ".windsurfrules"].includes(
        basename,
      ) ||
      normalized === ".claude/CLAUDE.md" ||
      normalized === ".github/copilot-instructions.md" ||
      normalized.startsWith(".cursor/rules/") ||
      normalized.startsWith(".github/instructions/") ||
      normalized.startsWith(".claude/rules/");
    if (!isCandidate) continue;

    const absolutePath = path.join(root, relativePath);
    const content = await fs.readFile(absolutePath, "utf8");
    const parsed = parseFrontmatter(content);
    const classification = classify(relativePath, parsed.attributes);
    if (!classification) continue;

    instructions.push({
      ...classification,
      path: absolutePath,
      relativePath,
      attributes: parsed.attributes,
      body: parsed.body,
      content,
      description:
        typeof parsed.attributes.description === "string"
          ? parsed.attributes.description
          : "",
      hasFrontmatter: parsed.hasFrontmatter,
      malformedFrontmatter: parsed.malformed === true,
      approximateTokens: Math.ceil(content.length / 4),
      bytes: Buffer.byteLength(content),
    });
  }

  return { root, files, instructions };
}
