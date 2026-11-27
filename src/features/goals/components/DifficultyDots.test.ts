import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./DifficultyDots.tsx", import.meta.url), "utf8");

test("The difficulty picker defaults to the first dot, Easy", () => {
  assert.match(source, /defaultValue = "easy"/);
});

test("The picker fills dots cumulatively, unfilling the ones past the picked level", () => {
  // Dots live on every label; the labels after the checked one get the empty colour.
  assert.match(source, /\[&>label:has\(~label>input:checked\)>span:first-of-type\]:bg-border-strong/);
});

test("A read-only dot group is announced to assistive tech", () => {
  assert.match(source, /role="img"/);
});
