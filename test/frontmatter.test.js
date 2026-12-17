import test from "node:test";
import assert from "node:assert/strict";

import { parseFrontmatter, toPatterns } from "../src/frontmatter.js";

test("parses scalar and list frontmatter fields", () => {
  const parsed = parseFrontmatter(`---
description: "React rules"
alwaysApply: false
globs:
  - "src/**/*.tsx"
  - "app/**/*.tsx"
---
# Rule
Use semantic HTML.
`);

  assert.equal(parsed.hasFrontmatter, true);
  assert.equal(parsed.attributes.description, "React rules");
  assert.equal(parsed.attributes.alwaysApply, false);
  assert.deepEqual(parsed.attributes.globs, [
    "src/**/*.tsx",
    "app/**/*.tsx",
  ]);
  assert.match(parsed.body, /Use semantic HTML/);
});

test("normalizes inline pattern lists", () => {
  assert.deepEqual(toPatterns("src/**/*.ts, test/**/*.ts"), [
    "src/**/*.ts",
    "test/**/*.ts",
  ]);
  assert.deepEqual(toPatterns(["src/**", "!src/generated/**"]), [
    "src/**",
    "!src/generated/**",
  ]);
});

test("reports malformed frontmatter without discarding content", () => {
  const parsed = parseFrontmatter("---\ndescription: broken\n# no close");
  assert.equal(parsed.malformed, true);
  assert.equal(parsed.hasFrontmatter, false);
});

test("accepts a closing delimiter at EOF without a trailing newline", () => {
  // ---\nkey: v\n--- is valid frontmatter; previously flagged malformed.
  const parsed = parseFrontmatter('---\ndescription: "Edge"\n---');
  assert.equal(parsed.hasFrontmatter, true);
  assert.equal(parsed.malformed, false);
  assert.equal(parsed.attributes.description, "Edge");
  assert.equal(parsed.body, "");
});

test("accepts frontmatter ending at EOF followed by no body", () => {
  const parsed = parseFrontmatter('---\nglobs: ["a/**"]\n---\n');
  assert.equal(parsed.hasFrontmatter, true);
  assert.deepEqual(parsed.attributes.globs, ["a/**"]);
  assert.equal(parsed.body, "");
});
