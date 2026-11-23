import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { todayLocal } from "@/lib/dates/calendar";
import { sessions, weeklyPlanItemDateChanges, weeklyPlanItems, weeklyPlans } from "@db/schema";
import { addPlanItemSchema, movePlanItemSchema, weekStartSchema, type AddPlanItemInput } from "./schemas";
import { freezeItem, isInWeek, isWeekElapsed } from "./close";

const CLOSED_PLAN_ERROR = "This week is closed. Its membership and planned dates are read-only.";

/**
 * Idempotent close of elapsed weeks, run before plan reads and mutations so a
 * week that ended while the app was offline is frozen on the next request.
 */
export async function closeElapsedWeeks(now: Date = new Date()): Promise<void> {
  const today = todayLocal(now);
  const open = await db
    .select({ id: weeklyPlans.id, weekStart: weeklyPlans.weekStart })
    .from(weeklyPlans)
    .where(eq(weeklyPlans.status, "open"));

  for (const plan of open) {
    if (!isWeekElapsed(plan.weekStart, today)) continue;

    await db.transaction(async (tx) => {
      const items = await tx
        .select({
          id: weeklyPlanItems.id,
          plannedDate: weeklyPlanItems.plannedDate,
          completedAt: sessions.completedAt,
        })
        .from(weeklyPlanItems)
        .innerJoin(sessions, eq(weeklyPlanItems.sessionId, sessions.id))
        .where(and(eq(weeklyPlanItems.weeklyPlanId, plan.id), isNull(weeklyPlanItems.removedAt)));

      for (const item of items) {
        const frozen = freezeItem(item.plannedDate, item.completedAt, plan.weekStart);
        await tx
          .update(weeklyPlanItems)
          .set({
            finalPlannedDate: frozen.finalPlannedDate,
            finalCompletedAt: frozen.finalCompletedAt,
            updatedAt: now,
          })
          .where(eq(weeklyPlanItems.id, item.id));
      }

      await tx
        .update(weeklyPlans)
        .set({ status: "closed", closedAt: now, updatedAt: now })
        .where(eq(weeklyPlans.id, plan.id));
    });
  }
}

/** The one official plan for a Monday week. Elapsed weeks cannot be started. */
export async function createPlan(rawWeekStart: string): Promise<string | null> {
  const weekStart = weekStartSchema.parse(rawWeekStart);
  if (isWeekElapsed(weekStart, todayLocal())) {
    return "That week has already ended. Add its work to this week's plan instead.";
  }

  await db.insert(weeklyPlans).values({ weekStart }).onConflictDoNothing();
  return null;
}

interface PlanRow {
  id: number;
  status: string;
}

async function loadPlanFor(weekStart: string): Promise<PlanRow | null> {
  const [plan] = await db
    .select({ id: weeklyPlans.id, status: weeklyPlans.status })
    .from(weeklyPlans)
    .where(eq(weeklyPlans.weekStart, weekStart));
  return plan ?? null;
}

/** Assignment needs an open plan that already exists. */
function assignmentError(plan: PlanRow | null): string | null {
  if (!plan) return "Create this week's plan before assigning Sessions.";
  if (plan.status === "closed") return CLOSED_PLAN_ERROR;
  return null;
}

export async function addPlanItem(input: AddPlanItemInput): Promise<string | null> {
  const parsed = addPlanItemSchema.parse(input);
  const plan = await loadPlanFor(parsed.weekStart);
  const error = assignmentError(plan);
  if (error || !plan) return error;

  if (!isInWeek(parsed.plannedDate, parsed.weekStart)) {
    return "Choose a day inside this week.";
  }

  // CapyBot can propose any Session id; only an open Session may be planned.
  const [session] = await db
    .select({ status: sessions.status })
    .from(sessions)
    .where(eq(sessions.id, parsed.sessionId));
  if (!session) return "That Session does not exist.";
  if (session.status === "completed") return "That Session is already completed.";

  const [existing] = await db
    .select({ id: weeklyPlanItems.id, removedAt: weeklyPlanItems.removedAt })
    .from(weeklyPlanItems)
    .where(
      and(eq(weeklyPlanItems.weeklyPlanId, plan.id), eq(weeklyPlanItems.sessionId, parsed.sessionId)),
    );

  if (existing) {
    // Re-adding a removed Session revives its membership instead of duplicating it.
    await db
      .update(weeklyPlanItems)
      .set({ plannedDate: parsed.plannedDate, removedAt: null, confirmedAt: new Date(), updatedAt: new Date() })
      .where(eq(weeklyPlanItems.id, existing.id));
    return null;
  }

  const [row] = await db
    .select({ position: sql<number>`coalesce(max("position"), -1) + 1`.mapWith(Number) })
    .from(weeklyPlanItems)
    .where(eq(weeklyPlanItems.weeklyPlanId, plan.id));

  await db.insert(weeklyPlanItems).values({
    weeklyPlanId: plan.id,
    sessionId: parsed.sessionId,
    plannedDate: parsed.plannedDate,
    position: row.position,
    confirmedAt: new Date(),
  });
  return null;
}

/** A confirmed move between days; the previous date is retained as history. */
export async function movePlanItem(itemId: number, toDate: string): Promise<string | null> {
  const parsed = movePlanItemSchema.parse({ itemId, toDate });

  const [item] = await db
    .select({
      id: weeklyPlanItems.id,
      plannedDate: weeklyPlanItems.plannedDate,
      weekStart: weeklyPlans.weekStart,
      status: weeklyPlans.status,
    })
    .from(weeklyPlanItems)
    .innerJoin(weeklyPlans, eq(weeklyPlanItems.weeklyPlanId, weeklyPlans.id))
    .where(eq(weeklyPlanItems.id, parsed.itemId));

  if (!item) return "That Session is not in this week's plan.";
  if (item.status === "closed") return CLOSED_PLAN_ERROR;
  if (!isInWeek(parsed.toDate, item.weekStart)) return "Choose a day inside this week.";
  if (item.plannedDate === parsed.toDate) return null;

  await db.transaction(async (tx) => {
    await tx
      .update(weeklyPlanItems)
      .set({ plannedDate: parsed.toDate, confirmedAt: new Date(), updatedAt: new Date() })
      .where(eq(weeklyPlanItems.id, item.id));
    await tx.insert(weeklyPlanItemDateChanges).values({
      weeklyPlanItemId: item.id,
      fromDate: item.plannedDate,
      toDate: parsed.toDate,
    });
  });
  return null;
}

/** Explicit removal before close excludes the Session from that plan's denominator. */
export async function removePlanItem(itemId: number): Promise<string | null> {
  const [item] = await db
    .select({ id: weeklyPlanItems.id, status: weeklyPlans.status })
    .from(weeklyPlanItems)
    .innerJoin(weeklyPlans, eq(weeklyPlanItems.weeklyPlanId, weeklyPlans.id))
    .where(and(eq(weeklyPlanItems.id, itemId), isNull(weeklyPlanItems.removedAt)));

  if (!item) return "That Session is not in this week's plan.";
  if (item.status === "closed") return CLOSED_PLAN_ERROR;

  await db
    .update(weeklyPlanItems)
    .set({ removedAt: new Date(), updatedAt: new Date() })
    .where(eq(weeklyPlanItems.id, item.id));
  return null;
}
