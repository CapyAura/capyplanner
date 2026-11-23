import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./GoalBoard.tsx", import.meta.url), "utf8");

test("Session title underlines on hover only while it is still open", () => {
  assert.match(source, /\$\{isDone \? "text-ink-muted line-through" : "text-ink hover:underline"\}/);
});

test("A Session with a link opens it in a new tab from the title", () => {
  const anchor = source.match(/<a\s+href=\{session\.url\}\s+target="_blank"\s+rel="noopener noreferrer"/);
  assert.ok(anchor, "session title anchor not found");
  // The checkbox stays independent of the title.
  assert.doesNotMatch(source, /<label className="flex min-w-0 flex-1 items-center gap-2">/);
});

test("A Session without a link renders a plain span", () => {
  assert.match(source, /<span className=\{titleClass\}>\{session\.title\}<\/span>/);
});

test("Subtasks render recursively under their parent Session", () => {
  assert.match(source, /\{session\.subtasks\.map\(\(subtask\) => \(\s*<SessionRow key=\{subtask\.id\} session=\{subtask\} project=\{project\} \/>/);
});

test("Subtask creation posts the parent Session id", () => {
  assert.match(source, /<input type="hidden" name="parentSessionId" value=\{parentSessionId\} \/>/);
  assert.match(source, /<Collapsible label="Add subtask">/);
});

test("Session forms offer a link field", () => {
  assert.match(source, /<input type="url" name="url" defaultValue=\{session\.url \?\? ""\}/);
  assert.match(source, /<input type="url" name="url" placeholder="https:\/\/"/);
});

test("Project totals count Subtasks", () => {
  assert.match(source, /const \{ completed, total \} = countSessions\(project\.sessions\);/);
  assert.match(source, /countSessions\(session\.subtasks\)/);
});

test("Collapsible label underlines on hover, its marker does not", () => {
  assert.match(source, /<span className="hover:underline">\{label\}<\/span>/);
  assert.doesNotMatch(source, /hover:text-ink hover:underline/);
});
