import assert from "node:assert/strict";
import test from "node:test";
import { buildUpdate, isDuplicateTitle } from "./patch.ts";

test("a field the caller did not send is left out of the update", () => {
  const set = buildUpdate({ title: "New" }, ["description", "dueDate", "url"]);
  assert.deepEqual(Object.keys(set).sort(), ["title", "updatedAt"]);
});

test("an empty string clears a nullable field instead of storing it", () => {
  const set = buildUpdate({ title: "New", description: "", dueDate: "", url: "" }, [
    "description",
    "dueDate",
    "url",
  ]);
  assert.equal(set.description, null);
  assert.equal(set.dueDate, null);
  assert.equal(set.url, null);
});

test("a non-nullable field is always updated with its given value", () => {
  const set = buildUpdate({ difficulty: "hard" }, []);
  assert.equal(set.difficulty, "hard");
});

test("an undefined value counts as not sent", () => {
  const set = buildUpdate({ title: "New", dueDate: undefined }, ["dueDate"]);
  assert.deepEqual(Object.keys(set).sort(), ["title", "updatedAt"]);
});

test("a duplicate title is detected regardless of case and spacing", () => {
  const existing = ["Read chapter 1", "Practice listening"];
  assert.equal(isDuplicateTitle(existing, "  read CHAPTER 1 "), true);
  assert.equal(isDuplicateTitle(existing, "Read chapter 2"), false);
  assert.equal(isDuplicateTitle([], "Anything"), false);
});
