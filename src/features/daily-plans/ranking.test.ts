import assert from "node:assert/strict";
import test from "node:test";
import { rankCandidates, selectionReason, splitDraft, type RankCandidate } from "./ranking.ts";

const candidate = (overrides: Partial<RankCandidate> & { sessionId: number }): RankCandidate => ({
  dueDate: null,
  difficulty: "medium",
  plannedDate: "2026-11-18",
  position: 0,
  ...overrides,
});

test("candidates with due dates rank before undated ones, earliest first", () => {
  const ranked = rankCandidates([
    candidate({ sessionId: 1 }),
    candidate({ sessionId: 2, dueDate: "2026-11-30" }),
    candidate({ sessionId: 3, dueDate: "2026-11-10" }),
    candidate({ sessionId: 4, dueDate: "2026-11-21" }),
  ]);
  assert.deepEqual(
    ranked.map((row) => row.sessionId),
    [3, 4, 2, 1],
  );
});

test("an overdue date ranks first, ahead of a later due date", () => {
  const ranked = rankCandidates([
    candidate({ sessionId: 1, dueDate: "2026-12-01" }),
    candidate({ sessionId: 2, dueDate: "2026-11-01" }),
  ]);
  assert.deepEqual(
    ranked.map((row) => row.sessionId),
    [2, 1],
  );
});

test("difficulty breaks due-date ties, then planned date, then list order", () => {
  const ranked = rankCandidates([
    candidate({ sessionId: 1, difficulty: "medium", plannedDate: "2026-11-18" }),
    candidate({ sessionId: 2, difficulty: "hard", plannedDate: "2026-11-20" }),
    candidate({ sessionId: 3, difficulty: "hard", plannedDate: "2026-11-18" }),
    candidate({ sessionId: 4, difficulty: "easy", plannedDate: "2026-11-17" }),
    candidate({ sessionId: 5, difficulty: "medium", plannedDate: "2026-11-18" }),
  ]);
  assert.deepEqual(
    ranked.map((row) => row.sessionId),
    [3, 2, 1, 5, 4],
  );
});

test("ranking is deterministic regardless of input order", () => {
  const rows = [
    candidate({ sessionId: 1, dueDate: "2026-11-20" }),
    candidate({ sessionId: 2 }),
    candidate({ sessionId: 3, difficulty: "hard" }),
    candidate({ sessionId: 4, plannedDate: "2026-11-16" }),
  ];
  const forward = rankCandidates(rows).map((row) => row.sessionId);
  const backward = rankCandidates([...rows].reverse()).map((row) => row.sessionId);
  assert.deepEqual(forward, backward);
});

test("a draft splits into three Primary then three Backup", () => {
  const ranked = Array.from({ length: 8 }, (_, index) => candidate({ sessionId: index + 1 }));
  const { primary, backups } = splitDraft(ranked);
  assert.deepEqual(
    primary.map((row) => row.sessionId),
    [1, 2, 3],
  );
  assert.deepEqual(
    backups.map((row) => row.sessionId),
    [4, 5, 6],
  );
});

test("a short candidate list stays short", () => {
  assert.deepEqual(splitDraft([candidate({ sessionId: 1 })]).backups, []);
  assert.deepEqual(splitDraft([]).primary, []);
});

test("selection reasons name the rule that applied", () => {
  assert.equal(
    selectionReason(candidate({ sessionId: 1, dueDate: "2026-11-19" }), "2026-11-21"),
    "Overdue since 19 Nov",
  );
  assert.equal(
    selectionReason(candidate({ sessionId: 1, dueDate: "2026-11-24" }), "2026-11-21"),
    "Due 24 Nov",
  );
  assert.equal(selectionReason(candidate({ sessionId: 1, difficulty: "hard" }), "2026-11-21"), "Hard task");
  assert.equal(selectionReason(candidate({ sessionId: 1 }), "2026-11-21"), "Planned for 18 Nov");
});
