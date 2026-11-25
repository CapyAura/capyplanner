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

test("create_goal needs a title and an explicit priority", () => {
  assert.deepEqual(ok({ action: "create_goal", title: "Học SQL", priority: 1 }), {
    action: "create_goal",
    title: "Học SQL",
    priority: 1,
  });
  assert.match(err({ action: "create_goal", title: "Học SQL" }), /priority/);
  assert.match(err({ action: "create_goal", priority: 2 }), /title|Title/);
});

test("create_goal rejects an out-of-range priority and a javascript: link", () => {
  assert.match(err({ action: "create_goal", title: "X", priority: 7 }), /1, 2, or 3|Priority/);
  assert.match(
    err({ action: "create_project", goalId: 1, title: "P", url: "javascript:alert(1)" }),
    /http/,
  );
});

test("update_* need an id and accept a single field", () => {
  const edit = ok({ action: "update_goal", goalId: 4, priority: 2 });
  assert.deepEqual(edit, { action: "update_goal", goalId: 4, priority: 2 });
  assert.match(err({ action: "update_goal", priority: 2 }), /goalId/);
  assert.match(err({ action: "update_session", sessionId: 9 }), /Ít nhất|ít nhất|field/);
});

test("create_session targets a project and may nest under a parent", () => {
  assert.deepEqual(ok({ action: "create_session", projectId: 3, title: "Đọc 10 trang" }), {
    action: "create_session",
    projectId: 3,
    title: "Đọc 10 trang",
  });
  assert.deepEqual(
    ok({ action: "create_session", projectId: 3, title: "Ghi chú", parentSessionId: 12 }),
    {
      action: "create_session",
      projectId: 3,
      title: "Ghi chú",
      parentSessionId: 12,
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
