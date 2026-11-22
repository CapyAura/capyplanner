import assert from "node:assert/strict";
import test from "node:test";
import {
  addDays,
  endOfWeek,
  formatWeekRange,
  isIsoDate,
  startOfWeek,
  todayLocal,
  weekDates,
  weekdayIndex,
} from "./calendar.ts";

test("weeks run Monday through Sunday", () => {
  assert.equal(weekdayIndex("2026-11-16"), 0);
  assert.equal(startOfWeek("2026-11-16"), "2026-11-16");
  assert.equal(startOfWeek("2026-11-21"), "2026-11-16");
  assert.equal(startOfWeek("2026-11-22"), "2026-11-16");
  assert.equal(endOfWeek("2026-11-16"), "2026-11-22");
  assert.equal(startOfWeek("2026-11-23"), "2026-11-23");
  assert.deepEqual(weekDates("2026-11-16"), [
    "2026-11-16",
    "2026-11-17",
    "2026-11-18",
    "2026-11-19",
    "2026-11-20",
    "2026-11-21",
    "2026-11-22",
  ]);
});

test("today follows Asia/Ho_Chi_Minh, not UTC", () => {
  // 17:30 UTC is already the next day in Ho Chi Minh City (UTC+7).
  assert.equal(todayLocal(new Date("2026-11-20T16:30:00Z")), "2026-11-20");
  assert.equal(todayLocal(new Date("2026-11-20T17:30:00Z")), "2026-11-21");
  // Month and year roll over in local time.
  assert.equal(todayLocal(new Date("2026-12-31T17:00:00Z")), "2027-01-01");
});

test("date arithmetic crosses months and years", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("rejects malformed calendar dates", () => {
  assert.equal(isIsoDate("2026-11-21"), true);
  assert.equal(isIsoDate("2026-02-30"), false);
  assert.equal(isIsoDate("2026-13-01"), false);
  assert.equal(isIsoDate("21-11-2026"), false);
  assert.equal(isIsoDate(""), false);
});

test("formats week ranges", () => {
  assert.equal(formatWeekRange("2026-11-16"), "16–22 Nov 2026");
  assert.equal(formatWeekRange("2026-11-30"), "30 Nov – 6 Dec 2026");
  assert.equal(formatWeekRange("2026-12-28"), "28 Dec 2026 – 3 Jan 2027");
});
