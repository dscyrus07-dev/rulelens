function parseScalar(raw) {
  const value = raw.trim();

  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "null" || value === "~") return null;
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);

  if (value.startsWith("[") && value.endsWith("]")) {
    return value
      .slice(1, -1)
      .split(",")
      .map((item) => parseScalar(item))
      .filter((item) => item !== "");
  }

  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}

export function parseFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { attributes: {}, body: normalized, hasFrontmatter: false };
  }

  // The closing delimiter may sit at EOF without a trailing newline —
  // `---\nkey: v\n---` is valid frontmatter, not malformed.
  let end = normalized.indexOf("\n---\n", 4);
  if (end === -1 && normalized.endsWith("\n---")) {
    end = normalized.length - 4;
  }
  if (end === -1) {
    return {
      attributes: {},
      body: normalized,
      hasFrontmatter: false,
      malformed: true,
    };
  }

  const attributes = {};
  let listKey = null;

  for (const line of normalized.slice(4, end).split("\n")) {
    const listItem = line.match(/^\s+-\s+(.+)$/);
    if (listItem && listKey) {
      if (!Array.isArray(attributes[listKey])) attributes[listKey] = [];
      attributes[listKey].push(parseScalar(listItem[1]));
      continue;
    }

    const field = line.match(/^([A-Za-z][\w-]*):(?:\s*(.*))?$/);
    if (!field) continue;

    const [, key, raw = ""] = field;
    listKey = key;
    attributes[key] = raw.trim() ? parseScalar(raw) : [];
  }

  return {
    attributes,
    body: normalized.slice(end + 5),
    hasFrontmatter: true,
    malformed: false,
  };
}

export function toPatterns(value) {
  if (Array.isArray(value)) {
    return value.flatMap(toPatterns).filter(Boolean);
  }
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
