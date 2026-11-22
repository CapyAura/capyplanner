import assert from "node:assert/strict";
import test from "node:test";
import { freezeItem, isInWeek, isWeekElapsed } from "./close.ts";

test("a week covers Monday through Sunday only", () => {
  const weekStart = "2026-11-16";
  assert.equal(isInWeek("2026-11-15", weekStart), false);
  assert.equal(isInWeek("2026-11-16", weekStart), true);
  assert.equal(isInWeek("2026-11-22", weekStart), true);
  assert.equal(isInWeek("2026-11-23", weekStart), false);
});

test("a week is elapsed from the next local Monday", () => {
  assert.equal(isWeekElapsed("2026-11-16", "2026-11-22"), false);
  assert.equal(isWeekElapsed("2026-11-16", "2026-11-23"), true);
  assert.equal(isWeekElapsed("2026-11-16", "2026-12-01"), true);
  assert.equal(isWeekElapsed("2026-11-23", "2026-11-23"), false);
});

test("freezing keeps a completion made inside the week", () => {
  const weekStart = "2026-11-16";
  const completedAt = new Date("2026-11-22T16:59:00Z"); // 23:59 local on Sunday
  const frozen = freezeItem("2026-11-18", completedAt, weekStart);
  assert.equal(frozen.finalPlannedDate, "2026-11-18");
  assert.equal(frozen.finalCompletedAt?.toISOString(), completedAt.toISOString());
});

test("freezing drops a completion made after the week ended", () => {
  const weekStart = "2026-11-16";
  // 17:00 UTC on Sunday is already Monday 00:00 local.
  const frozen = freezeItem("2026-11-18", new Date("2026-11-22T17:00:00Z"), weekStart);
  assert.equal(frozen.finalPlannedDate, "2026-11-18");
  assert.equal(frozen.finalCompletedAt, null);
});

test("freezing an unfinished item records no completion", () => {
  const frozen = freezeItem("2026-11-20", null, "2026-11-16");
  assert.deepEqual(frozen, { finalPlannedDate: "2026-11-20", finalCompletedAt: null });
});
