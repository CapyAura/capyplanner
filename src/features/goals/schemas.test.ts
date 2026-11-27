import assert from "node:assert/strict";
import test from "node:test";
import {
  goalInputSchema,
  projectInputSchema,
  sessionInputSchema,
  sessionUpdateSchema,
} from "./schemas.ts";

test("accepts a Goal input and trims the title", () => {
  const result = goalInputSchema.safeParse({
    title: "  Ship the MVP  ",
    description: "  the whole thing  ",
    dueDate: "2026-12-01",
  });
  assert.equal(result.success, true);
  assert.equal(result.data?.title, "Ship the MVP");
  assert.equal(result.data?.description, "the whole thing");
});

test("defaults a Session difficulty to easy and rejects an unknown one", () => {
  const defaults = sessionInputSchema.parse({ projectId: "2", title: "S", dueDate: "" });
  assert.equal(defaults.difficulty, "easy");
  for (const difficulty of ["extreme", "", "HARD"]) {
    assert.equal(
      sessionInputSchema.safeParse({ projectId: "2", title: "S", dueDate: "", difficulty }).success,
      false,
      `difficulty ${JSON.stringify(difficulty)} should be rejected`,
    );
  }
  assert.equal(
    sessionInputSchema.parse({ projectId: "2", title: "S", dueDate: "", difficulty: "hard" }).difficulty,
    "hard",
  );
});

test("a Session update leaves an omitted difficulty undefined", () => {
  assert.equal(sessionUpdateSchema.parse({ title: "x", dueDate: "" }).difficulty, undefined);
  assert.equal(sessionUpdateSchema.parse({ title: "x", dueDate: "", difficulty: "hard" }).difficulty, "hard");
});

test("rejects a blank title and a malformed due date", () => {
  assert.equal(goalInputSchema.safeParse({ title: "   ", description: "", dueDate: "" }).success, false);
  assert.equal(goalInputSchema.safeParse({ title: "x", description: "", dueDate: "2026-13-01" }).success, false);
  assert.equal(goalInputSchema.safeParse({ title: "x", description: "", dueDate: "2026-02-30" }).success, false);
});

test("project and session inputs require a positive parent id", () => {
  assert.equal(projectInputSchema.safeParse({ goalId: "3", title: "P", description: "" }).success, true);
  assert.equal(projectInputSchema.safeParse({ goalId: "0", title: "P", description: "" }).success, false);
  assert.equal(sessionInputSchema.safeParse({ projectId: "abc", title: "S", dueDate: "" }).success, false);
  assert.equal(sessionInputSchema.safeParse({ projectId: "2", title: "S", dueDate: "2026-01-05" }).success, true);
});

test("a Project accepts a description and trims it", () => {
  const parsed = projectInputSchema.parse({ goalId: "3", title: "P", description: "  what it covers  " });
  assert.equal(parsed.description, "what it covers");
});

test("a Project rejects a description over 2000 characters", () => {
  assert.equal(
    projectInputSchema.safeParse({ goalId: "3", title: "P", description: "x".repeat(2001) }).success,
    false,
  );
});

test("a Session accepts an http(s) link, an empty link, or none at all", () => {
  for (const url of ["", undefined, "https://example.com/read/1", "http://example.com"]) {
    const result = sessionInputSchema.safeParse({ projectId: "2", title: "S", dueDate: "", url });
    assert.equal(result.success, true, `url ${JSON.stringify(url)} should be accepted`);
  }
});

test("a Session rejects non-http links so they cannot reach an href", () => {
  for (const url of ["javascript:alert(1)", "file:///etc/passwd", "example.com", "ftp://example.com"]) {
    assert.equal(
      sessionInputSchema.safeParse({ projectId: "2", title: "S", dueDate: "", url }).success,
      false,
      `url ${JSON.stringify(url)} should be rejected`,
    );
  }
});

test("a Session accepts a parent Session id or an empty one", () => {
  assert.equal(sessionInputSchema.safeParse({ projectId: "2", parentSessionId: "7", title: "S", dueDate: "" }).success, true);
  assert.equal(sessionInputSchema.safeParse({ projectId: "2", parentSessionId: "", title: "S", dueDate: "" }).success, true);
  assert.equal(sessionInputSchema.safeParse({ projectId: "2", parentSessionId: "0", title: "S", dueDate: "" }).success, false);
});
