import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./GoalBoard.tsx", import.meta.url), "utf8");

test("Session title underlines on hover", () => {
  assert.match(source, /text-\[13px\] hover:underline/);
});

test("Collapsible label underlines on hover", () => {
  assert.match(source, /hover:text-ink hover:underline/);
});
