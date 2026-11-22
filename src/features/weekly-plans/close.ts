// Relative with an explicit extension so `node --test` can load this module
// directly, without the bundler that understands the `@/` alias.
import { endOfWeek, localDateOf, startOfWeek } from "../../lib/dates/calendar.ts";

/** True when `date` falls inside the Monday–Sunday week starting at `weekStart`. */
export function isInWeek(date: string, weekStart: string): boolean {
  return date >= weekStart && date <= endOfWeek(weekStart);
}

/** A week is elapsed once the local calendar day has moved past its Sunday. */
export function isWeekElapsed(weekStart: string, today: string): boolean {
  return startOfWeek(today) > weekStart;
}

export interface FrozenItem {
  finalPlannedDate: string;
  finalCompletedAt: Date | null;
}

/**
 * Values frozen at close. `completed_at` is kept only when the completion
 * actually happened inside that week; a later completion must not rewrite it.
 */
export function freezeItem(plannedDate: string, completedAt: Date | null, weekStart: string): FrozenItem {
  const completedDate = completedAt ? localDateOf(completedAt) : null;

  return {
    finalPlannedDate: plannedDate,
    finalCompletedAt: completedAt && completedDate && isInWeek(completedDate, weekStart) ? completedAt : null,
  };
}
