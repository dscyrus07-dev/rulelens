import { readFileSync } from "node:fs";
import process from "node:process";

import {
  checkRepository,
  explain,
  scanRepository,
  SUPPORTED_AGENTS,
} from "./index.js";
import {
  printCheck,
  printExplanation,
  printScan,
  serializeInstruction,
} from "./format.js";

const { version: VERSION } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

const HELP = `RuleLens - see which AI coding-agent instructions apply before the agent does

Usage:
  rulelens scan [root] [--json]
  rulelens explain <target> [--root <path>] [--agent <name|all>] [--json]
  rulelens check [root] [--strict] [--json]

Commands:
  scan       Discover supported instruction files and estimate context cost
  explain    Show the effective instruction map for one target file
  check      Find broken references, dead globs, hidden Unicode, duplication, and bloat

Agents:
  ${SUPPORTED_AGENTS.join(", ")}

Examples:
  rulelens scan .
  rulelens explain src/api/users.ts --agent all
  rulelens explain packages/web/page.tsx --agent cursor --json
  rulelens check . --strict

RuleLens is local-only and makes no network or model calls.`;

function parseArguments(argv) {
  const positional = [];
  const options = {
    agent: "codex",
    json: false,
    root: ".",
    strict: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--json") options.json = true;
    else if (argument === "--strict") options.strict = true;
    else if (argument === "--agent" || argument === "-a") {
      options.agent = argv[++index];
      if (!options.agent) throw new Error("--agent requires a value");
    } else if (argument === "--root" || argument === "-r") {
      options.root = argv[++index];
      if (!options.root) throw new Error("--root requires a value");
    } else if (argument === "--help" || argument === "-h") {
      options.help = true;
    } else if (argument === "--version" || argument === "-v") {
      options.version = true;
    } else if (argument.startsWith("-")) {
      throw new Error(`unknown option: ${argument}`);
    } else {
      positional.push(argument);
    }
  }

  return { positional, options };
}

function selectedAgents(agent) {
  if (agent === "all") return SUPPORTED_AGENTS;
  if (!SUPPORTED_AGENTS.includes(agent)) {
    throw new Error(
      `unsupported agent "${agent}"; choose ${SUPPORTED_AGENTS.join(", ")}, or all`,
    );
  }
  return [agent];
}

export async function run(argv) {
  const { positional, options } = parseArguments(argv);
  const [command = "help", ...rest] = positional;

  if (options.version || command === "version") {
    console.log(VERSION);
    return;
  }
  if (options.help || command === "help") {
    console.log(HELP);
    return;
  }

  if (command === "scan") {
    const root = rest[0] ?? options.root;
    const scan = await scanRepository(root);
    if (options.json) {
      console.log(
        JSON.stringify(
          {
            schemaVersion: 1,
            root: scan.root,
            instructions: scan.instructions.map(serializeInstruction),
          },
          null,
          2,
        ),
      );
    } else {
      printScan(scan);
    }
    return;
  }

  if (command === "explain") {
    const target = rest[0];
    if (!target) throw new Error("explain requires a target file");
    const report = await explain(
      options.root,
      target,
      selectedAgents(options.agent),
    );
    if (options.json) console.log(JSON.stringify(report, null, 2));
    else printExplanation(report);
    return;
  }

  if (command === "check") {
    const root = rest[0] ?? options.root;
    const report = await checkRepository(root);
    if (options.json) console.log(JSON.stringify(report, null, 2));
    else printCheck(report);

    if (
      report.summary.errors > 0 ||
      (options.strict && report.summary.warnings > 0)
    ) {
      process.exitCode = 1;
    }
    return;
  }

  throw new Error(`unknown command: ${command}`);
}
