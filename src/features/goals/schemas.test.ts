import assert from "node:assert/strict";
import test from "node:test";
import { goalInputSchema, projectInputSchema, sessionInputSchema, PRIORITIES } from "./schemas.ts";

test("accepts priority 1..3 and trims the title", () => {
  for (const priority of PRIORITIES) {
    const result = goalInputSchema.safeParse({
      title: "  Ship the MVP  ",
      description: "",
      priority: String(priority),
      dueDate: "",
    });
    assert.equal(result.success, true);
    assert.equal(result.data?.title, "Ship the MVP");
    assert.equal(result.data?.priority, priority);
  }
});

test("rejects an out-of-range priority", () => {
  for (const priority of ["0", "4", "1.5", "high", ""]) {
    assert.equal(
      goalInputSchema.safeParse({ title: "x", description: "", priority, dueDate: "" }).success,
      false,
      `priority ${JSON.stringify(priority)} should be rejected`,
    );
  }
});

test("rejects a blank title and a malformed due date", () => {
  assert.equal(goalInputSchema.safeParse({ title: "   ", description: "", priority: "2", dueDate: "" }).success, false);
  assert.equal(goalInputSchema.safeParse({ title: "x", description: "", priority: "2", dueDate: "2026-13-01" }).success, false);
  assert.equal(goalInputSchema.safeParse({ title: "x", description: "", priority: "2", dueDate: "2026-02-30" }).success, false);
});

test("project and session inputs require a positive parent id", () => {
  assert.equal(projectInputSchema.safeParse({ goalId: "3", title: "P" }).success, true);
  assert.equal(projectInputSchema.safeParse({ goalId: "0", title: "P" }).success, false);
  assert.equal(sessionInputSchema.safeParse({ projectId: "abc", title: "S", dueDate: "" }).success, false);
  assert.equal(sessionInputSchema.safeParse({ projectId: "2", title: "S", dueDate: "2026-01-05" }).success, true);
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
