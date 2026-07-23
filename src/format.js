import path from "node:path";

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, value) => (useColor ? `\u001b[${code}m${value}\u001b[0m` : value);

export const colors = {
  bold: (value) => paint("1", value),
  dim: (value) => paint("2", value),
  cyan: (value) => paint("36", value),
  green: (value) => paint("32", value),
  yellow: (value) => paint("33", value),
  red: (value) => paint("31", value),
};

export function formatTokens(tokens) {
  if (tokens < 1000) return `~${tokens}`;
  return `~${(tokens / 1000).toFixed(1)}k`;
}

export function serializeInstruction(instruction) {
  return {
    path: instruction.relativePath,
    kind: instruction.kind,
    agents: instruction.agents,
    mode: instruction.mode,
    patterns: instruction.patterns,
    scopeDirectory: instruction.scopeDirectory,
    description: instruction.description,
    approximateTokens: instruction.approximateTokens,
    bytes: instruction.bytes,
  };
}

export function printScan(scan) {
  console.log(colors.bold(`RuleLens found ${scan.instructions.length} instruction files`));
  console.log(colors.dim(path.resolve(scan.root)));
  console.log();

  if (!scan.instructions.length) {
    console.log("No supported agent instruction files found.");
    return;
  }

  for (const instruction of scan.instructions) {
    const scope =
      instruction.mode === "path"
        ? instruction.patterns.join(", ")
        : instruction.mode === "ancestor"
          ? instruction.scopeDirectory || "repository"
          : instruction.mode;
    console.log(
      `${colors.cyan(instruction.relativePath)}  ${colors.dim(
        `${instruction.agents.join(",")} | ${scope} | ${formatTokens(
          instruction.approximateTokens,
        )} tokens`,
      )}`,
    );
  }

  const total = scan.instructions.reduce(
    (sum, item) => sum + item.approximateTokens,
    0,
  );
  console.log();
  console.log(colors.dim(`Total discoverable instruction context: ${formatTokens(total)} tokens`));
}

export function printCheck(report) {
  const { summary } = report;
  const status =
    summary.errors > 0
      ? colors.red("failed")
      : summary.warnings > 0
        ? colors.yellow("warnings")
        : colors.green("clean");

  console.log(
    `${colors.bold("RuleLens check")} ${status}  ${colors.dim(
      `${summary.instructions} files | ${summary.errors} errors | ${summary.warnings} warnings`,
    )}`,
  );

  for (const item of report.findings) {
    const label =
      item.severity === "error"
        ? colors.red("error")
        : colors.yellow("warning");
    console.log(
      `${label} ${colors.bold(item.code)} ${colors.cyan(item.path)} ${item.message}`,
    );
  }

  if (!report.findings.length) {
    console.log("No structural instruction issues found.");
  }
}

export function printExplanation(report) {
  console.log(colors.bold(`Effective instruction map for ${report.target}`));
  console.log();

  for (const [agent, entries] of Object.entries(report.agents)) {
    console.log(colors.bold(agent));
    const visible = entries.filter((entry) => entry.status !== "does-not-apply");
    if (!visible.length) {
      console.log(`  ${colors.dim("No applicable instructions found.")}`);
      continue;
    }

    for (const entry of visible) {
      const marker =
        entry.status === "applies"
          ? colors.green("applies")
          : colors.yellow("conditional");
      console.log(
        `  ${marker}  ${colors.cyan(entry.instruction.relativePath)}  ${colors.dim(
          `${formatTokens(entry.instruction.approximateTokens)} tokens`,
        )}`,
      );
      console.log(`           ${entry.reason}`);
    }

    const skipped = entries.length - visible.length;
    if (skipped > 0) {
      console.log(`  ${colors.dim(`${skipped} discovered rule(s) do not apply`)}`);
    }
    console.log();
  }
}
