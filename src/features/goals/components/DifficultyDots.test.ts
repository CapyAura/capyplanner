import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./DifficultyDots.tsx", import.meta.url), "utf8");

test("The difficulty picker defaults to the first dot, Easy", () => {
  assert.match(source, /defaultValue = "easy"/);
});

test("A read-only dot group is announced to assistive tech", () => {
  assert.match(source, /role="img"/);
});
