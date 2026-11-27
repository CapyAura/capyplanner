import assert from "node:assert/strict";
import test from "node:test";
import { parseGoalEdit } from "./goal-edits.ts";

const ok = (input: unknown) => {
  const result = parseGoalEdit(input);
  assert.equal(result.ok, true, `expected ok for ${JSON.stringify(input)}: ${result.ok ? "" : result.error}`);
  return result.ok ? result.edit : null;
};
const err = (input: unknown) => {
  const result = parseGoalEdit(input);
  assert.equal(result.ok, false, `expected failure for ${JSON.stringify(input)}`);
  return result.ok ? "" : result.error;
};

test("create_goal needs a title", () => {
  assert.deepEqual(ok({ action: "create_goal", title: "Học SQL" }), {
    action: "create_goal",
    title: "Học SQL",
  });
  assert.match(err({ action: "create_goal", dueDate: "2026-12-01" }), /title|Title/);
});

test("create_project rejects a javascript: link", () => {
  assert.match(
    err({ action: "create_project", goalId: 1, title: "P", url: "javascript:alert(1)" }),
    /http/,
  );
});

test("create_project accepts a description", () => {
  assert.deepEqual(ok({ action: "create_project", goalId: 1, title: "P", description: "Mô tả" }), {
    action: "create_project",
    goalId: 1,
    title: "P",
    description: "Mô tả",
  });
});

test("update_project leaves an omitted description undefined", () => {
  // Sending a default here would wipe the stored description on every rename.
  assert.deepEqual(ok({ action: "update_project", projectId: 5, title: "Đổi tên" }), {
    action: "update_project",
    projectId: 5,
    title: "Đổi tên",
  });
});

test("update_* need an id and accept a single field", () => {
  const edit = ok({ action: "update_goal", goalId: 4, dueDate: "2026-12-01" });
  assert.deepEqual(edit, { action: "update_goal", goalId: 4, dueDate: "2026-12-01" });
  assert.match(err({ action: "update_goal", dueDate: "2026-12-01" }), /goalId/);
  assert.match(err({ action: "update_session", sessionId: 9 }), /Ít nhất|ít nhất|field/);
});

test("create_session defaults difficulty to easy and rejects an unknown one", () => {
  assert.deepEqual(ok({ action: "create_session", projectId: 3, title: "Đọc 10 trang" }), {
    action: "create_session",
    projectId: 3,
    title: "Đọc 10 trang",
    difficulty: "easy",
  });
  assert.match(
    err({ action: "create_session", projectId: 3, title: "X", difficulty: "extreme" }),
    /difficulty/,
  );
});

test("update_session accepts difficulty alone", () => {
  assert.deepEqual(ok({ action: "update_session", sessionId: 9, difficulty: "hard" }), {
    action: "update_session",
    sessionId: 9,
    difficulty: "hard",
  });
});

test("update_session with no difficulty leaves it undefined", () => {
  // A default here would reset difficulty on every rename.
  assert.deepEqual(ok({ action: "update_session", sessionId: 9, title: "Đổi tên" }), {
    action: "update_session",
    sessionId: 9,
    title: "Đổi tên",
  });
});

test("create_session targets a project and may nest under a parent", () => {
  assert.deepEqual(
    ok({ action: "create_session", projectId: 3, title: "Ghi chú", parentSessionId: 12 }),
    {
      action: "create_session",
      projectId: 3,
      title: "Ghi chú",
      parentSessionId: 12,
      difficulty: "easy",
    },
  );
  assert.match(err({ action: "create_session", title: "Không có project" }), /projectId/);
});

test("an unknown action and a missing action are both rejected", () => {
  assert.match(err({ action: "delete_goal", goalId: 1 }), /action/);
  assert.match(err({}), /action/);
});

test("an id under the wrong name is rejected, not silently used", () => {
  // The most likely model mistake: sending `goalId` where the action wants `projectId`.
  assert.match(err({ action: "create_project", projectId: 3, title: "P" }), /goalId/);
  assert.match(err({ action: "create_session", goalId: 3, title: "S" }), /projectId/);
  assert.match(err({ action: "update_session", projectId: 3, title: "S" }), /sessionId/);
});
