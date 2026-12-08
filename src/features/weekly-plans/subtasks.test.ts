import assert from "node:assert/strict";
import test from "node:test";
import { subtasksOf, type SubtaskView } from "./subtasks.ts";

type Row = SubtaskView & { parentSessionId: number | null };

const node = (id: number, parentSessionId: number | null): Row => ({
  id,
  parentSessionId,
  title: `Session ${id}`,
  status: "open",
  difficulty: "easy",
  subtasks: [],
});

test("children attach to their parent and never to the parent's own list", () => {
  const rows = [
    node(1, null),
    node(2, 1),
    node(3, 1),
    node(4, null),
  ];
  const byParent = subtasksOf(rows, [1, 4]);

  assert.deepEqual(byParent.get(1)?.map((n) => n.id), [2, 3]);
  assert.deepEqual(byParent.get(4), []);
});

test("nesting resolves at any depth", () => {
  const rows = [node(1, null), node(2, 1), node(3, 2), node(4, 3)];
  const byParent = subtasksOf(rows, [1]);

  const [child] = byParent.get(1)!;
  assert.equal(child.id, 2);
  assert.equal(child.subtasks[0].id, 3);
  assert.equal(child.subtasks[0].subtasks[0].id, 4);
});

test("requested Sessions without children still get an entry", () => {
  const byParent = subtasksOf([node(1, null), node(2, null)], [1, 2]);
  assert.deepEqual(byParent.get(1), []);
  assert.deepEqual(byParent.get(2), []);
});
