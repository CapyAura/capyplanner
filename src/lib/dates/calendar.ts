/**
 * Calendar-day rules for the application timezone. Dates are ISO `YYYY-MM-DD`
 * strings; arithmetic happens in UTC so no daylight-saving rules apply.
 */

export const APP_TIME_ZONE = "Asia/Ho_Chi_Minh";

const DAY_MS = 86_400_000;

/** Month/day labels stay stable between server and client renders. */
export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Today's calendar date in `Asia/Ho_Chi_Minh`. */
export function todayLocal(now: Date = new Date()): string {
  return localDateOf(now);
}

/** The local calendar date (in `Asia/Ho_Chi_Minh`) that a timestamp falls on. */
export function localDateOf(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/**
 * The instant a local calendar day starts. Vietnam is UTC+7 year-round with no
 * daylight saving, so a fixed offset is exact.
 */
export function localMidnightInstant(iso: string): Date {
  return new Date(`${iso}T00:00:00+07:00`);
}

function toUtc(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = toUtc(value);
  return Number.isFinite(ms) && fromUtc(ms) === value;
}

export function addDays(iso: string, days: number): string {
  return fromUtc(toUtc(iso) + days * DAY_MS);
}

/** Monday-based index: Monday is 0, Sunday is 6. */
export function weekdayIndex(iso: string): number {
  return (new Date(toUtc(iso)).getUTCDay() + 6) % 7;
}

/** The Monday of the Monday–Sunday week containing `iso`. */
export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export function endOfWeek(weekStart: string): string {
  return addDays(weekStart, 6);
}

/** The seven dates of a Monday–Sunday week. */
export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
}

/** `2026-11-20` → `20 Nov`. */
export function formatDayMonth(iso: string): string {
  const [, month, day] = iso.split("-").map(Number);
  return `${String(day).padStart(2, "0")} ${MONTHS_SHORT[month - 1]}`;
}

/** `2026-11-16` → `16–22 Nov 2026` (or `30 Nov – 6 Dec 2026`). */
export function formatWeekRange(weekStart: string): string {
  const end = endOfWeek(weekStart);
  const [startYear, startMonth, startDay] = weekStart.split("-").map(Number);
  const [endYear, endMonth, endDay] = end.split("-").map(Number);

  if (startYear !== endYear) {
    return `${startDay} ${MONTHS_SHORT[startMonth - 1]} ${startYear} – ${endDay} ${MONTHS_SHORT[endMonth - 1]} ${endYear}`;
  }

  if (startMonth === endMonth) {
    return `${startDay}–${endDay} ${MONTHS_SHORT[startMonth - 1]} ${startYear}`;
  }

  return `${startDay} ${MONTHS_SHORT[startMonth - 1]} – ${endDay} ${MONTHS_SHORT[endMonth - 1]} ${endYear}`;
}
