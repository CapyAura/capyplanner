import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./GoalBoard.tsx", import.meta.url), "utf8");

test("Session title underlines on hover only while it is still open", () => {
  assert.match(source, /\$\{isDone \? "text-ink-muted line-through" : "text-ink hover:underline"\}/);
});

test("A title with a link opens it in a new tab", () => {
  const anchor = source.match(/<a href=\{url\} target="_blank" rel="noopener noreferrer" className=\{className\} title=\{url\}>/);
  assert.ok(anchor, "title anchor not found");
  // The checkbox stays independent of the title.
  assert.doesNotMatch(source, /<label className="flex min-w-0 flex-1 items-center gap-2">/);
});

test("Both Session and Project titles render through the link-aware title", () => {
  assert.match(source, /<TitleLink title=\{session\.title\} url=\{session\.url\}/);
  assert.match(source, /<TitleLink title=\{project\.title\} url=\{project\.url\}/);
});

test("A title without a link renders a plain span", () => {
  assert.match(source, /if \(!url\) return <span className=\{className\}>\{title\}<\/span>;/);
});

test("Subtasks render recursively under their parent Session", () => {
  assert.match(source, /\{session\.subtasks\.map\(\(subtask\) => \(\s*<SessionRow key=\{subtask\.id\} session=\{subtask\} project=\{project\} \/>/);
});

test("Subtask creation posts the parent Session id", () => {
  assert.match(source, /<input type="hidden" name="parentSessionId" value=\{parentSessionId\} \/>/);
  assert.match(source, /<Collapsible label="Add subtask">/);
});

test("Session and Project forms offer a link field", () => {
  assert.match(source, /<input type="url" name="url" defaultValue=\{session\.url \?\? ""\}/);
  assert.match(source, /<input type="url" name="url" defaultValue=\{project\.url \?\? ""\}/);
  assert.equal(source.match(/<input type="url" name="url" placeholder="https:\/\/"/g)?.length, 2);
});

test("Project rows show a description and both project forms can set one", () => {
  assert.match(source, /\{project\.description \? \(/);
  assert.match(source, /<textarea name="description" defaultValue=\{project\.description \?\? ""\}/);
  assert.match(source, /<textarea name="description" rows=\{1\} maxLength=\{2000\}/);
});

test("Project totals count Subtasks and come from the query, archived ones included", () => {
  assert.match(source, /\{project\.completedCount\}\/\{project\.sessionCount\} completed/);
});

test("Earlier weeks' completed Sessions stay reachable under a collapsed Completed list", () => {
  assert.match(source, /Completed \(\{project\.archivedSessions\.length\}\)/);
  assert.match(source, /project\.archivedSessions\.map\(\(session\) => \(/);
  assert.doesNotMatch(source, /<details open className="group\/done">/);
});

test("Collapsible label underlines on hover, its marker does not", () => {
  assert.match(source, /<span className="hover:underline">\{label\}<\/span>/);
  assert.doesNotMatch(source, /hover:text-ink hover:underline/);
});

test("A successful save closes the edit section and refreshes its fields", () => {
  assert.equal(source.match(/closeOn=\{state\.ok\}/g)?.length, 3);
  assert.match(source, /if \(closeOn\) ref\.current\?\.removeAttribute\("open"\);/);
  assert.equal(source.match(/<form key=\{state\.ok\} action=\{formAction\}/g)?.length, 3);
});
