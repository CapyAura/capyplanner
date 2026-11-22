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
