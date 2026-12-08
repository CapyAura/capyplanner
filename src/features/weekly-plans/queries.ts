import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { endOfWeek, startOfWeek, todayLocal } from "@/lib/dates/calendar";
import {
  goals,
  projects,
  sessions,
  weeklyPlanItemDateChanges,
  weeklyPlanItems,
  weeklyPlans,
} from "@db/schema";
import type { Difficulty } from "../goals/schemas";
import { subtasksOf, type SubtaskView } from "./subtasks.ts";

export interface WeeklyPlanItemView {
  itemId: number;
  sessionId: number;
  title: string;
  goalTitle: string;
  projectTitle: string;
  difficulty: Difficulty;
  dueDate: string | null;
  status: "open" | "completed";
  plannedDate: string;
  /** Confirmed planned date frozen at close; set only on a closed week. */
  finalPlannedDate: string | null;
  /** Completion frozen at close; set only on a closed week. */
  finalCompletedAt: string | null;
  /** Confirmed date changes, oldest first. */
  dateChanges: { fromDate: string | null; toDate: string; changedAt: string }[];
  /** Read-only checklist shown when the row is expanded; each is its own Session. */
  subtasks: SubtaskView[];
}

export interface PlanCandidateView {
  id: number;
  title: string;
  goalTitle: string;
  projectTitle: string;
  difficulty: Difficulty;
  dueDate: string | null;
}

export interface WeeklyPlanView {
  id: number;
  weekStart: string;
  weekEnd: string;
  status: "open" | "closed";
  closedAt: string | null;
  /** Whether this plan covers today's local date. */
  isCurrent: boolean;
  items: WeeklyPlanItemView[];
  /** Open Sessions not yet in this plan; only offered for an open week. */
  candidates: PlanCandidateView[];
}

/** The plan for one Monday–Sunday week, or `null` if it has not been created. */
export async function loadWeeklyPlan(
  weekStart: string,
  today: string = todayLocal(),
): Promise<WeeklyPlanView | null> {
  const [plan] = await db.select().from(weeklyPlans).where(eq(weeklyPlans.weekStart, weekStart));
  if (!plan) return null;

  const itemRows = await db
    .select({
      itemId: weeklyPlanItems.id,
      sessionId: sessions.id,
      title: sessions.title,
      goalTitle: goals.title,
      projectTitle: projects.title,
      difficulty: sessions.difficulty,
      dueDate: sessions.dueDate,
      status: sessions.status,
      plannedDate: weeklyPlanItems.plannedDate,
      finalPlannedDate: weeklyPlanItems.finalPlannedDate,
      finalCompletedAt: weeklyPlanItems.finalCompletedAt,
    })
    .from(weeklyPlanItems)
    .innerJoin(sessions, eq(weeklyPlanItems.sessionId, sessions.id))
    .innerJoin(projects, eq(sessions.projectId, projects.id))
    .innerJoin(goals, eq(projects.goalId, goals.id))
    .where(and(eq(weeklyPlanItems.weeklyPlanId, plan.id), isNull(weeklyPlanItems.removedAt)))
    .orderBy(asc(weeklyPlanItems.plannedDate), asc(weeklyPlanItems.position), asc(weeklyPlanItems.id));

  const changesByItem = await loadDateChanges(itemRows.map((row) => row.itemId));
  const subtasksBySession = await loadSubtasks(itemRows.map((row) => row.sessionId));
  const isClosed = plan.status === "closed";

  return {
    id: plan.id,
    weekStart: plan.weekStart,
    weekEnd: endOfWeek(plan.weekStart),
    status: isClosed ? "closed" : "open",
    closedAt: plan.closedAt?.toISOString() ?? null,
    isCurrent: startOfWeek(today) === plan.weekStart,
    items: itemRows.map((row) => ({
      itemId: row.itemId,
      sessionId: row.sessionId,
      title: row.title,
      goalTitle: row.goalTitle,
      projectTitle: row.projectTitle,
      // varchar column; the check constraint keeps it in the union.
      difficulty: row.difficulty as Difficulty,
      dueDate: row.dueDate,
      status: row.status === "completed" ? "completed" : "open",
      plannedDate: row.plannedDate,
      finalPlannedDate: row.finalPlannedDate,
      finalCompletedAt: row.finalCompletedAt?.toISOString() ?? null,
      dateChanges: changesByItem.get(row.itemId) ?? [],
      subtasks: subtasksBySession.get(row.sessionId) ?? [],
    })),
    candidates: isClosed ? [] : await loadCandidates(plan.id),
  };
}

/** Open Sessions that are not members of this plan yet. */
async function loadCandidates(planId: number): Promise<PlanCandidateView[]> {
  const members = await db
    .select({ sessionId: weeklyPlanItems.sessionId })
    .from(weeklyPlanItems)
    .where(eq(weeklyPlanItems.weeklyPlanId, planId));
  const taken = new Set(members.map((row) => row.sessionId));

  const rows = await db
    .select({
      id: sessions.id,
      title: sessions.title,
      goalTitle: goals.title,
      projectTitle: projects.title,
      difficulty: sessions.difficulty,
      dueDate: sessions.dueDate,
    })
    .from(sessions)
    .innerJoin(projects, eq(sessions.projectId, projects.id))
    .innerJoin(goals, eq(projects.goalId, goals.id))
    .where(eq(sessions.status, "open"))
    .orderBy(asc(projects.position), asc(sessions.position), asc(sessions.id));

  // varchar column; the check constraint keeps it in the union.
  return rows.filter((row) => !taken.has(row.id)) as PlanCandidateView[];
}

/** Every Session nested under the planned ones, in user order, at any depth. */
async function loadSubtasks(sessionIds: number[]): Promise<Map<number, SubtaskView[]>> {
  if (sessionIds.length === 0) return new Map();

  const rows = (
    await db
      .select({
        id: sessions.id,
        parentSessionId: sessions.parentSessionId,
        title: sessions.title,
        status: sessions.status,
        difficulty: sessions.difficulty,
      })
      .from(sessions)
      .orderBy(asc(sessions.position), asc(sessions.id))
  ).map((row) => ({
    ...row,
    status: (row.status === "completed" ? "completed" : "open") as SubtaskView["status"],
    // varchar column; the check constraint keeps it in the union.
    difficulty: row.difficulty as Difficulty,
    subtasks: [] as SubtaskView[],
  }));

  return subtasksOf(rows, sessionIds);
}

async function loadDateChanges(itemIds: number[]) {
  const byItem = new Map<number, WeeklyPlanItemView["dateChanges"]>();
  if (itemIds.length === 0) return byItem;

  const rows = await db
    .select({
      itemId: weeklyPlanItemDateChanges.weeklyPlanItemId,
      fromDate: weeklyPlanItemDateChanges.fromDate,
      toDate: weeklyPlanItemDateChanges.toDate,
      changedAt: weeklyPlanItemDateChanges.changedAt,
    })
    .from(weeklyPlanItemDateChanges)
    .where(inArray(weeklyPlanItemDateChanges.weeklyPlanItemId, itemIds))
    .orderBy(asc(weeklyPlanItemDateChanges.id));

  for (const row of rows) {
    const list = byItem.get(row.itemId) ?? [];
    list.push({ fromDate: row.fromDate, toDate: row.toDate, changedAt: row.changedAt.toISOString() });
    byItem.set(row.itemId, list);
  }
  return byItem;
}

export interface WeekSummary {
  id: number;
  weekStart: string;
  weekEnd: string;
  status: "open" | "closed";
  completedCount: number;
  totalCount: number;
}

/** Every official weekly plan, newest first, for WEEKS and week navigation. */
export async function loadWeekSummaries(): Promise<WeekSummary[]> {
  const [plans, itemRows] = await Promise.all([
    db.select().from(weeklyPlans).orderBy(asc(weeklyPlans.weekStart)),
    db
      .select({
        weeklyPlanId: weeklyPlanItems.weeklyPlanId,
        finalCompletedAt: weeklyPlanItems.finalCompletedAt,
        sessionStatus: sessions.status,
      })
      .from(weeklyPlanItems)
      .innerJoin(sessions, eq(weeklyPlanItems.sessionId, sessions.id))
      .where(isNull(weeklyPlanItems.removedAt)),
  ]);

  const byId = new Map<number, WeekSummary>(
    plans.map((plan) => [
      plan.id,
      {
        id: plan.id,
        weekStart: plan.weekStart,
        weekEnd: endOfWeek(plan.weekStart),
        status: plan.status === "closed" ? "closed" : "open",
        completedCount: 0,
        totalCount: 0,
      },
    ]),
  );

  for (const row of itemRows) {
    const summary = byId.get(row.weeklyPlanId);
    if (!summary) continue;

    const isCompleted =
      summary.status === "closed" ? row.finalCompletedAt !== null : row.sessionStatus === "completed";
    summary.totalCount += 1;
    if (isCompleted) summary.completedCount += 1;
  }

  return [...byId.values()].sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
}
