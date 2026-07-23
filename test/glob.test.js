import test from "node:test";
import assert from "node:assert/strict";

import { globToRegExp, matchesPatterns } from "../src/glob.js";

test("supports common agent-rule glob syntax", () => {
  assert.equal(globToRegExp("src/**/*.tsx").test("src/page.tsx"), true);
  assert.equal(globToRegExp("src/**/*.tsx").test("src/ui/card.tsx"), true);
  assert.equal(globToRegExp("**/*.{js,ts}").test("test/unit/a.ts"), true);
  assert.equal(globToRegExp("**/*.test.js").test("src/a.test.js"), true);
  assert.equal(globToRegExp("docs/*.md").test("docs/nested/a.md"), false);
});

test("applies negated patterns in order", () => {
  assert.equal(
    matchesPatterns("src/generated/api.ts", [
      "src/**/*.ts",
      "!src/generated/**",
    ]),
    false,
  );
  assert.equal(
    matchesPatterns("src/domain/user.ts", [
      "src/**/*.ts",
      "!src/generated/**",
    ]),
    true,
  );
});
