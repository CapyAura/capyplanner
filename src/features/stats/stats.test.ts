import assert from "node:assert/strict";
import test from "node:test";
import {
  overallCompletion,
  percent,
  streaks,
  weekdayStats,
  weeklyCompletion,
  type Membership,
} from "./stats.ts";

const membership = (overrides: Partial<Membership> = {}): Membership => ({
  weekStart: "2026-11-16",
  weekStatus: "open",
  sessionId: 1,
  plannedDate: "2026-11-18",
  completedDate: null,
  ...overrides,
});

test("weekly completion counts memberships, not goals or projects", () => {
  const weeks = weeklyCompletion([
    membership({ sessionId: 1, completedDate: "2026-11-18" }),
    membership({ sessionId: 2, plannedDate: "2026-11-19" }),
  ]);
  assert.deepEqual(weeks, [
    {
      weekStart: "2026-11-16",
      weekEnd: "2026-11-22",
      weekStatus: "open",
      planned: 2,
      completed: 1,
      percent: 50,
    },
  ]);
});

test("a week with nothing planned has no percentage", () => {
  assert.equal(percent(0, 0), null);
});

test("overall completion sums memberships instead of averaging weeks", () => {
  const weeks = weeklyCompletion([
    membership({ weekStart: "2026-11-09", sessionId: 1, plannedDate: "2026-11-11", completedDate: "2026-11-11" }),
    membership({ weekStart: "2026-11-16", sessionId: 2 }),
    membership({ weekStart: "2026-11-16", sessionId: 3 }),
    membership({ weekStart: "2026-11-16", sessionId: 4 }),
  ]);
  // 100% and 0% would average to 50%; the real figure is 1 of 4 memberships.
  assert.deepEqual(overallCompletion(weeks), { planned: 4, completed: 1, percent: 25 });
});

test("a session retained in two weeks counts once per actual weekday", () => {
  const stats = weekdayStats(
    [
      membership({ weekStart: "2026-11-09", sessionId: 7, plannedDate: "2026-11-11", completedDate: "2026-11-14" }),
      membership({ weekStart: "2026-11-16", sessionId: 7, plannedDate: "2026-11-17", completedDate: "2026-11-14" }),
    ],
    [],
  );
  // 2026-11-14 is a Saturday.
  assert.equal(stats[5].actual, 1);
  // Saturday was never a planned day, so no rate.
  assert.equal(stats[5].rate, null);
  // Wednesday planned, completed on Saturday.
  assert.deepEqual(
    { planned: stats[2].planned, completed: stats[2].completedOnPlannedDay, rate: stats[2].rate },
    { planned: 1, completed: 0, rate: 0 },
  );
  // Tuesday planned, completed on Saturday.
  assert.equal(stats[1].planned, 1);
  assert.equal(stats[1].rate, 0);
});

test("completing on the planned day counts toward that weekday's rate", () => {
  const stats = weekdayStats(
    [
      membership({ sessionId: 1, plannedDate: "2026-11-18", completedDate: "2026-11-18" }),
      membership({ sessionId: 2, plannedDate: "2026-11-18" }),
    ],
    [],
  );
  assert.equal(stats[2].actual, 1);
  assert.deepEqual(
    { planned: stats[2].planned, completed: stats[2].completedOnPlannedDay, rate: stats[2].rate },
    { planned: 2, completed: 1, rate: 50 },
  );
});

test("one-off tasks add to the actual count but never to the rate", () => {
  const stats = weekdayStats([], ["2026-11-21", "2026-11-21"]);
  // 2026-11-21 is a Saturday.
  assert.equal(stats[5].actual, 2);
  assert.equal(stats[5].planned, 0);
  assert.equal(stats[5].rate, null);
});

test("a weekday with no planned task shows N/A", () => {
  const stats = weekdayStats([membership({ plannedDate: "2026-11-18" })], []);
  assert.equal(stats[0].rate, null);
  assert.equal(stats[2].rate, 0);
});

test("streak needs consecutive dates and today does not have to be done yet", () => {
  const dates = ["2026-11-18", "2026-11-19", "2026-11-20", "2026-11-22"];
  assert.deepEqual(streaks(dates, "2026-11-21"), { current: 3, longest: 3 });
});

test("today's completion extends the current streak", () => {
  assert.deepEqual(streaks(["2026-11-20", "2026-11-21"], "2026-11-21"), { current: 2, longest: 2 });
});

test("an empty day breaks the streak even with nothing planned", () => {
  assert.deepEqual(streaks(["2026-11-18", "2026-11-20"], "2026-11-20"), { current: 1, longest: 1 });
});

test("multiple completions on one date count as one streak day", () => {
  assert.deepEqual(streaks(["2026-11-20", "2026-11-20"], "2026-11-20"), { current: 1, longest: 1 });
});

test("no completions at all is a zero streak", () => {
  assert.deepEqual(streaks([], "2026-11-20"), { current: 0, longest: 0 });
});
