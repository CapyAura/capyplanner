import assert from "node:assert/strict";
import test from "node:test";
import { isArchived, partitionArchived } from "./visibility.ts";

type Node = {
  id: number;
  status: "open" | "completed";
  completedAt: string | null;
  subtasks: Node[];
};

const WEEK_START = "2026-12-07"; // a Monday

const node = (id: number, status: Node["status"], completedAt: string | null, subtasks: Node[] = []): Node => ({
  id,
  status,
  completedAt,
  subtasks,
});

test("a Session completed last week is archived", () => {
  assert.equal(isArchived(node(1, "completed", "2026-12-05T10:00:00+07:00"), WEEK_START), true);
});

test("a Session completed this week stays visible", () => {
  assert.equal(isArchived(node(1, "completed", "2026-12-08T09:00:00+07:00"), WEEK_START), false);
});

test("an open Session is never archived", () => {
  assert.equal(isArchived(node(1, "open", null), WEEK_START), false);
});

test("archived Sessions move out of the tree at any depth into the archived list", () => {
  const tree = [
    node(1, "open", null, [
      node(2, "open", null, [node(3, "completed", "2026-12-01T09:00:00+07:00")]),
      node(4, "completed", "2026-11-30T09:00:00+07:00"),
    ]),
    node(5, "completed", "2026-12-06T09:00:00+07:00"),
  ];

  const { visible, archived } = partitionArchived(tree, WEEK_START);

  assert.deepEqual(visible.map((n) => n.id), [1]);
  assert.deepEqual(visible[0].subtasks.map((n) => n.id), [2]);
  assert.deepEqual(visible[0].subtasks[0].subtasks, []);
  // The archived list is flat: a deep archived Subtask joins it on its own.
  assert.deepEqual(archived.map((n) => n.id), [3, 4, 5]);
});

test("a completed parent with an open Subtask stays visible as its container", () => {
  const tree = [node(1, "completed", "2026-11-01T09:00:00+07:00", [node(2, "open", null)])];

  const { visible, archived } = partitionArchived(tree, WEEK_START);

  assert.deepEqual(visible.map((n) => n.id), [1]);
  assert.deepEqual(visible[0].subtasks.map((n) => n.id), [2]);
  assert.deepEqual(archived, []);
});

test("a hidden parent drags its archived Subtasks into the archived list", () => {
  const tree = [
    node(1, "completed", "2026-11-01T09:00:00+07:00", [
      node(2, "completed", "2026-11-02T09:00:00+07:00"),
    ]),
  ];

  const { visible, archived } = partitionArchived(tree, WEEK_START);

  assert.deepEqual(visible, []);
  assert.deepEqual(archived.map((n) => n.id), [1]);
  assert.deepEqual(archived[0].subtasks.map((n) => n.id), [2]);
});
