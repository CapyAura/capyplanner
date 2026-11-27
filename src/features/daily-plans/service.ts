import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { startOfWeek, todayLocal } from "@/lib/dates/calendar";
import {
  dailyExtraTasks,
  dailyPlanItems,
  dailyPlans,
  goals,
  projects,
  sessions,
  weeklyPlanItemDateChanges,
  weeklyPlanItems,
  weeklyPlans,
} from "@db/schema";
import { rankCandidates, selectionReason, splitDraft, type RankCandidate } from "./ranking";
import type { ExtraTaskInput } from "./schemas";
import type { Difficulty } from "../goals/schemas";

const NO_PLAN_ERROR =
  "No Weekly Plan covers tomorrow yet. Create that week's plan on PLAN before using Plan Tomorrow.";
const CONFIRMED_DRAFT_ERROR = "Tomorrow is already confirmed. Its Primary Sessions are assigned.";
const BACKUP_LOCKED_ERROR = "Backups unlock once every Primary Session is complete.";

interface DraftCandidate extends RankCandidate {
  title: string;
  goalTitle: string;
  projectTitle: string;
  itemId: number;
}

/**
 * Creates the one draft for `planDate`, or refreshes the existing unconfirmed
 * draft. Ranking is application logic (SDD §3); nothing else may reorder it.
 */
export async function buildDraft(planDate: string, today: string): Promise<string | null> {
  const weekStart = startOfWeek(planDate);
  const [weekPlan] = await db
    .select({ id: weeklyPlans.id, status: weeklyPlans.status })
    .from(weeklyPlans)
    .where(eq(weeklyPlans.weekStart, weekStart));
  if (!weekPlan) return NO_PLAN_ERROR;
  if (weekPlan.status === "closed") return "That week is closed. Its plan is read-only.";

  const [existing] = await db.select().from(dailyPlans).where(eq(dailyPlans.planDate, planDate));
  if (existing?.status === "confirmed") return CONFIRMED_DRAFT_ERROR;

  const rows = await db
    .select({
      itemId: weeklyPlanItems.id,
      sessionId: sessions.id,
      title: sessions.title,
      goalTitle: goals.title,
      projectTitle: projects.title,
      difficulty: sessions.difficulty,
      dueDate: sessions.dueDate,
      plannedDate: weeklyPlanItems.plannedDate,
      position: sessions.position,
    })
    .from(weeklyPlanItems)
    .innerJoin(sessions, eq(weeklyPlanItems.sessionId, sessions.id))
    .innerJoin(projects, eq(sessions.projectId, projects.id))
    .innerJoin(goals, eq(projects.goalId, goals.id))
    .where(
      and(
        eq(weeklyPlanItems.weeklyPlanId, weekPlan.id),
        isNull(weeklyPlanItems.removedAt),
        eq(sessions.status, "open"),
      ),
    )
    .orderBy(asc(weeklyPlanItems.plannedDate), asc(weeklyPlanItems.position), asc(sessions.id));

  const { primary, backups } = splitDraft(rankCandidates(rows as DraftCandidate[]));

  await db.transaction(async (tx) => {
    const planId = existing?.id ?? (await tx.insert(dailyPlans).values({ planDate }).returning({ id: dailyPlans.id }))[0].id;
    await tx.delete(dailyPlanItems).where(eq(dailyPlanItems.dailyPlanId, planId));

    const values = [...primary, ...backups].map((candidate, index) => {
      const isPrimary = index < primary.length;
      return {
        dailyPlanId: planId,
        sessionId: candidate.sessionId,
        role: isPrimary ? "primary" : "backup",
        position: isPrimary ? index : index - primary.length,
        reason: selectionReason(candidate, today),
        plannedDateBefore: candidate.plannedDate,
      };
    });
    if (values.length > 0) await tx.insert(dailyPlanItems).values(values);
  });

  return null;
}

export interface DraftRow {
  dailyPlanItemId: number;
  sessionId: number;
  title: string;
  goalTitle: string;
  projectTitle: string;
  difficulty: Difficulty;
  dueDate: string | null;
  role: string;
  position: number;
  reason: string;
  plannedDateBefore: string | null;
  assignedAt: Date | null;
  sessionStatus: string;
  itemId: number;
  plannedDate: string;
  weekStart: string;
  planStatus: string;
}

export async function loadDraftItems(planDate: string): Promise<{ planId: number; status: string; rows: DraftRow[] } | null> {
  const [plan] = await db.select().from(dailyPlans).where(eq(dailyPlans.planDate, planDate));
  if (!plan) return null;

  const rows = await db
    .select({
      dailyPlanItemId: dailyPlanItems.id,
      sessionId: sessions.id,
      title: sessions.title,
      goalTitle: goals.title,
      projectTitle: projects.title,
      difficulty: sessions.difficulty,
      dueDate: sessions.dueDate,
      role: dailyPlanItems.role,
      position: dailyPlanItems.position,
      reason: dailyPlanItems.reason,
      plannedDateBefore: dailyPlanItems.plannedDateBefore,
      assignedAt: dailyPlanItems.assignedAt,
      sessionStatus: sessions.status,
      itemId: weeklyPlanItems.id,
      plannedDate: weeklyPlanItems.plannedDate,
      weekStart: weeklyPlans.weekStart,
      planStatus: weeklyPlans.status,
    })
    .from(dailyPlanItems)
    .innerJoin(sessions, eq(dailyPlanItems.sessionId, sessions.id))
    .innerJoin(projects, eq(sessions.projectId, projects.id))
    .innerJoin(goals, eq(projects.goalId, goals.id))
    .innerJoin(weeklyPlans, eq(weeklyPlans.weekStart, startOfWeek(planDate)))
    .innerJoin(
      weeklyPlanItems,
      and(eq(weeklyPlanItems.weeklyPlanId, weeklyPlans.id), eq(weeklyPlanItems.sessionId, sessions.id)),
    )
    .where(eq(dailyPlanItems.dailyPlanId, plan.id))
    .orderBy(asc(dailyPlanItems.role), asc(dailyPlanItems.position));

  // `difficulty` is a varchar column; the check constraint keeps it in the union.
  return { planId: plan.id, status: plan.status, rows: rows as DraftRow[] };
}

/** A suggestion the user removes is dropped from the draft; regenerate restores it. */
export async function removeSuggestion(itemId: number): Promise<string | null> {
  const [item] = await db
    .select({ id: dailyPlanItems.id, status: dailyPlans.status })
    .from(dailyPlanItems)
    .innerJoin(dailyPlans, eq(dailyPlanItems.dailyPlanId, dailyPlans.id))
    .where(eq(dailyPlanItems.id, itemId));

  if (!item) return "That suggestion is no longer in the draft.";
  if (item.status === "confirmed") return CONFIRMED_DRAFT_ERROR;

  await db.delete(dailyPlanItems).where(eq(dailyPlanItems.id, item.id));
  return null;
}

/**
 * The only point where Primary Sessions' planned dates change. Backups and
 * removed suggestions keep their Weekly Plan date until activated.
 */
export async function confirmPrimary(planDate: string): Promise<string | null> {
  const draft = await loadDraftItems(planDate);
  if (!draft) return "Press Plan Tomorrow to create the draft first.";
  if (draft.status === "confirmed") return CONFIRMED_DRAFT_ERROR;
  if (draft.rows.some((row) => row.planStatus === "closed")) {
    return "That week is closed. Its planned dates are read-only.";
  }

  const primary = draft.rows.filter((row) => row.role === "primary");
  if (primary.length === 0) return "No Primary Sessions remain. Regenerate the list first.";

  await assignToDay(draft.planId, primary, planDate, true);
  return null;
}

/** Backups unlock only when every remaining Primary Session is complete. */
export async function activateBackups(planDate: string, itemIds: number[]): Promise<string | null> {
  const draft = await loadDraftItems(planDate);
  if (!draft) return "Press Plan Tomorrow to create the draft first.";
  if (draft.status !== "confirmed") return "Confirm the Primary Sessions before activating Backups.";
  if (draft.rows.some((row) => row.planStatus === "closed")) {
    return "That week is closed. Its planned dates are read-only.";
  }

  const primary = draft.rows.filter((row) => row.role === "primary");
  if (primary.some((row) => row.sessionStatus !== "completed")) return BACKUP_LOCKED_ERROR;

  const backups = draft.rows.filter(
    (row) => row.role === "backup" && itemIds.includes(row.dailyPlanItemId) && row.assignedAt === null,
  );
  if (backups.length === 0) return "Choose at least one Backup to activate.";

  await assignToDay(draft.planId, backups, planDate, false);
  return null;
}

/** Confirmed date changes are retained as history, like a manual move. */
async function assignToDay(
  planId: number,
  rows: DraftRow[],
  planDate: string,
  confirmDraft: boolean,
): Promise<void> {
  const now = new Date();

  await db.transaction(async (tx) => {
    for (const row of rows) {
      if (row.plannedDate !== planDate) {
        await tx
          .update(weeklyPlanItems)
          .set({ plannedDate: planDate, confirmedAt: now, updatedAt: now })
          .where(eq(weeklyPlanItems.id, row.itemId));
        await tx
          .insert(weeklyPlanItemDateChanges)
          .values({ weeklyPlanItemId: row.itemId, fromDate: row.plannedDate, toDate: planDate });
      }
      await tx
        .update(dailyPlanItems)
        .set({ assignedAt: now })
        .where(eq(dailyPlanItems.id, row.dailyPlanItemId));
    }

    if (confirmDraft) {
      await tx
        .update(dailyPlans)
        .set({ status: "confirmed", confirmedAt: now, updatedAt: now })
        .where(eq(dailyPlans.id, planId));
    }
  });
}

/**
 * A task completed outside the suggestions. Linking an existing Session reuses
 * its shared completion state; otherwise a one-off entry is stored and never
 * joins GOAL or a Weekly Plan.
 */
export async function logExtraTask(input: ExtraTaskInput, today: string = todayLocal()): Promise<string | null> {
  if (input.mode === "session") {
    const [row] = await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.id, input.sessionId));
    if (!row) return "That Session no longer exists.";

    await db
      .update(sessions)
      .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
      .where(eq(sessions.id, input.sessionId));
    return null;
  }

  await db.insert(dailyExtraTasks).values({ title: input.title, completedDate: today });
  return null;
}

/** Open Sessions offered when linking a completed task. */
export async function loadLinkableSessions(): Promise<{ id: number; title: string; goalTitle: string }[]> {
  return db
    .select({ id: sessions.id, title: sessions.title, goalTitle: goals.title })
    .from(sessions)
    .innerJoin(projects, eq(sessions.projectId, projects.id))
    .innerJoin(goals, eq(projects.goalId, goals.id))
    .where(eq(sessions.status, "open"))
    .orderBy(asc(sessions.position), asc(sessions.id));
}
