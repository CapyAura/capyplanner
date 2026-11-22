// Relative with an explicit extension so `node --test` can load this module
// directly, without the bundler that understands the `@/` alias.
import { addDays, endOfWeek, WEEKDAYS_SHORT, weekdayIndex } from "../../lib/dates/calendar.ts";

export type PlanStatus = "open" | "closed";

/**
 * One retained WeeklyPlanItem with local calendar dates. Closed weeks carry the
 * frozen final date and completion, so past results never move.
 */
export interface Membership {
  weekStart: string;
  weekStatus: PlanStatus;
  sessionId: number;
  /** Latest confirmed planned date; the frozen final date on a closed week. */
  plannedDate: string;
  /** Local date of the completion attributed to this week; null when none. */
  completedDate: string | null;
}

export interface WeekCompletion {
  weekStart: string;
  weekEnd: string;
  weekStatus: PlanStatus;
  planned: number;
  completed: number;
  /** null when the week has no retained memberships. */
  percent: number | null;
}

export interface WeekdayStat {
  /** Sessions and one-off tasks completed on this weekday. */
  actual: number;
  planned: number;
  completedOnPlannedDay: number;
  /** null when nothing was planned for this weekday (`N/A`). */
  rate: number | null;
}

export interface Streak {
  current: number;
  longest: number;
}

/** Rounded whole percentage, or null for an empty denominator. */
export function percent(part: number, total: number): number | null {
  return total === 0 ? null : Math.round((part / total) * 100);
}

/** Weekly Completion, newest week first. */
export function weeklyCompletion(memberships: Membership[]): WeekCompletion[] {
  const totals = new Map<string, { weekStatus: PlanStatus; planned: number; completed: number }>();

  for (const membership of memberships) {
    const current = totals.get(membership.weekStart) ?? {
      weekStatus: membership.weekStatus,
      planned: 0,
      completed: 0,
    };
    totals.set(membership.weekStart, {
      weekStatus: current.weekStatus,
      planned: current.planned + 1,
      completed: current.completed + (membership.completedDate ? 1 : 0),
    });
  }

  return [...totals.entries()]
    .map(([weekStart, total]) => ({
      weekStart,
      weekEnd: endOfWeek(weekStart),
      weekStatus: total.weekStatus,
      planned: total.planned,
      completed: total.completed,
      percent: percent(total.completed, total.planned),
    }))
    .sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
}

/** Overall Completion: summed memberships, never an average of week percentages. */
export function overallCompletion(weeks: WeekCompletion[]): {
  planned: number;
  completed: number;
  percent: number | null;
} {
  const planned = weeks.reduce((total, week) => total + week.planned, 0);
  const completed = weeks.reduce((total, week) => total + week.completed, 0);
  return { planned, completed, percent: percent(completed, planned) };
}

/**
 * Actual completion count and planned-day completion rate per weekday.
 * One-off tasks add to `actual` only; a Session is counted once per date even
 * when it is retained by more than one week.
 */
export function weekdayStats(memberships: Membership[], extraDates: string[]): WeekdayStat[] {
  const actual = WEEKDAYS_SHORT.map(() => 0);
  const planned = WEEKDAYS_SHORT.map(() => 0);
  const completedOnPlannedDay = WEEKDAYS_SHORT.map(() => 0);
  const counted = new Set<string>();

  for (const membership of memberships) {
    const plannedDay = weekdayIndex(membership.plannedDate);
    planned[plannedDay] += 1;
    if (!membership.completedDate) continue;

    const completedDay = weekdayIndex(membership.completedDate);
    const key = `${membership.sessionId}:${membership.completedDate}`;
    if (!counted.has(key)) {
      counted.add(key);
      actual[completedDay] += 1;
    }
    if (completedDay === plannedDay) completedOnPlannedDay[plannedDay] += 1;
  }

  for (const date of extraDates) actual[weekdayIndex(date)] += 1;

  return WEEKDAYS_SHORT.map((_, day) => ({
    actual: actual[day],
    planned: planned[day],
    completedOnPlannedDay: completedOnPlannedDay[day],
    rate: percent(completedOnPlannedDay[day], planned[day]),
  }));
}

/**
 * Consecutive local dates with at least one completion. The current streak
 * survives today until the day ends, so a quiet today does not reset it.
 */
export function streaks(completionDates: string[], today: string): Streak {
  const days = [...new Set(completionDates)].sort();

  let longest = 0;
  let run = 0;
  for (let index = 0; index < days.length; index += 1) {
    run = index > 0 && addDays(days[index - 1], 1) === days[index] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  const completed = new Set(days);
  let current = 0;
  for (let cursor = completed.has(today) ? today : addDays(today, -1); completed.has(cursor); cursor = addDays(cursor, -1)) {
    current += 1;
  }

  return { current, longest };
}
