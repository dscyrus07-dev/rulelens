import path from "node:path";

export function normalizePath(value) {
  return value.split(path.sep).join("/").replace(/^\.\//, "");
}

function escapeRegex(character) {
  return /[\\^$.*+?()[\]{}|]/.test(character)
    ? `\\${character}`
    : character;
}

export function globToRegExp(glob) {
  const pattern = normalizePath(glob);
  let output = "^";

  for (let index = 0; index < pattern.length; index += 1) {
    const character = pattern[index];

    if (character === "*") {
      if (pattern[index + 1] === "*") {
        index += 1;
        if (pattern[index + 1] === "/") {
          index += 1;
          output += "(?:.*/)?";
        } else {
          output += ".*";
        }
      } else {
        output += "[^/]*";
      }
      continue;
    }

    if (character === "?") {
      output += "[^/]";
      continue;
    }

    if (character === "{") {
      const close = pattern.indexOf("}", index + 1);
      if (close !== -1) {
        const choices = pattern
          .slice(index + 1, close)
          .split(",")
          .map((choice) => choice.split("").map(escapeRegex).join(""));
        output += `(?:${choices.join("|")})`;
        index = close;
        continue;
      }
    }

    output += escapeRegex(character);
  }

  return new RegExp(`${output}$`);
}

export function matchesPatterns(file, patterns) {
  if (!patterns.length) return false;

  const normalized = normalizePath(file);
  let matched = false;

  for (const rawPattern of patterns) {
    const negated = rawPattern.startsWith("!");
    const pattern = negated ? rawPattern.slice(1) : rawPattern;
    if (globToRegExp(pattern).test(normalized)) {
      matched = !negated;
    }
  }

  return matched;
}
