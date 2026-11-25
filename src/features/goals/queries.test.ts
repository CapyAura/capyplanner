import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./queries.ts", import.meta.url), "utf8");
/** Only the `SessionView` body — a loose regex would match a line anywhere later in the file. */
const sessionViewBlock = source.match(/interface SessionView \{[\s\S]*?\n\}/)?.[0] ?? "";

test("a Session view carries the ids CapyBot needs to target it", () => {
  assert.match(sessionViewBlock, /projectId: number;/);
  assert.match(sessionViewBlock, /parentSessionId: number \| null;/);
});

test("the mapping fills both ids from the row", () => {
  assert.match(source, /projectId: session\.projectId,/);
  assert.match(source, /parentSessionId: session\.parentSessionId,/);
});
