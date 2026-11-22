import { asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { localDateOf, todayLocal } from "@/lib/dates/calendar";
import { dailyExtraTasks, sessions, weeklyPlanItems, weeklyPlans } from "@db/schema";
import { isInWeek } from "@/features/weekly-plans/close";
import {
  overallCompletion,
  streaks,
  weekdayStats,
  weeklyCompletion,
  type Membership,
  type Streak,
  type WeekCompletion,
  type WeekdayStat,
} from "./stats";

export interface StatsView {
  weeks: WeekCompletion[];
  overall: { planned: number; completed: number; percent: number | null };
  weekdays: WeekdayStat[];
  streak: Streak;
  /** True when no Weekly Plan membership and no completion exists yet. */
  isEmpty: boolean;
}

/** Every statistic in SDD §6, read from retained memberships and completions. */
export async function loadStats(today: string = todayLocal()): Promise<StatsView> {
  const [itemRows, extraRows] = await Promise.all([
    db
      .select({
        weekStart: weeklyPlans.weekStart,
        weekStatus: weeklyPlans.status,
        sessionId: weeklyPlanItems.sessionId,
        plannedDate: weeklyPlanItems.plannedDate,
        finalPlannedDate: weeklyPlanItems.finalPlannedDate,
        finalCompletedAt: weeklyPlanItems.finalCompletedAt,
        sessionCompletedAt: sessions.completedAt,
      })
      .from(weeklyPlanItems)
      .innerJoin(weeklyPlans, eq(weeklyPlanItems.weeklyPlanId, weeklyPlans.id))
      .innerJoin(sessions, eq(weeklyPlanItems.sessionId, sessions.id))
      .where(isNull(weeklyPlanItems.removedAt))
      .orderBy(asc(weeklyPlans.weekStart)),
    db.select({ completedDate: dailyExtraTasks.completedDate }).from(dailyExtraTasks),
  ]);

  const memberships: Membership[] = itemRows.map((row) => {
    const isClosed = row.weekStatus === "closed";
    const completedAt = isClosed ? row.finalCompletedAt : row.sessionCompletedAt;
    const completedDate = completedAt ? localDateOf(completedAt) : null;

    return {
      weekStart: row.weekStart,
      weekStatus: isClosed ? "closed" : "open",
      sessionId: row.sessionId,
      plannedDate: (isClosed ? row.finalPlannedDate : null) ?? row.plannedDate,
      // A completion outside this week never counts toward it.
      completedDate: completedDate && isInWeek(completedDate, row.weekStart) ? completedDate : null,
    };
  });

  const extraDates = extraRows.map((row) => row.completedDate);
  const weeks = weeklyCompletion(memberships);
  const completionDates = [
    ...memberships.flatMap((membership) => (membership.completedDate ? [membership.completedDate] : [])),
    ...extraDates,
  ];

  return {
    weeks,
    overall: overallCompletion(weeks),
    weekdays: weekdayStats(memberships, extraDates),
    streak: streaks(completionDates, today),
    isEmpty: memberships.length === 0 && extraDates.length === 0,
  };
}
