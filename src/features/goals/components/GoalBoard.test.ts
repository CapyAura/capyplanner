import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./GoalBoard.tsx", import.meta.url), "utf8");

test("Session title underlines on hover only while it is still open", () => {
  const span = source.match(/<span className=\{`truncate text-\[13px\] ([^`]*)`\}>/);
  assert.ok(span, "session title span not found");
  assert.match(span[1], /: "text-ink hover:underline"/);
});

test("Collapsible label underlines on hover, its marker does not", () => {
  assert.match(source, /<span className="hover:underline">\{label\}<\/span>/);
  assert.doesNotMatch(source, /hover:text-ink hover:underline/);
});
