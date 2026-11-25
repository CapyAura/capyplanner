import { and, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { db } from "@/lib/db/client";
import { goals, projects, sessions, weeklyPlanItems, weeklyPlans } from "@db/schema";
import type { GoalInput, ProjectInput, SessionInput } from "./schemas";
import { buildUpdate, isDuplicateTitle } from "./patch";

const CLOSED_WEEK_ERROR =
  "This belongs to a closed week. Closed weeks keep their membership and results, so it cannot be deleted.";

/**
 * Closed weeks are immutable: their membership and frozen dates must survive.
 * Deleting a Session cascades into `weekly_plan_items`, so refuse whenever a
 * closed plan still holds one of the affected Sessions.
 */
async function closedWeekError(scope: SQL): Promise<string | null> {
  const [row] = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(weeklyPlanItems)
    .innerJoin(weeklyPlans, eq(weeklyPlanItems.weeklyPlanId, weeklyPlans.id))
    .innerJoin(sessions, eq(weeklyPlanItems.sessionId, sessions.id))
    .innerJoin(projects, eq(sessions.projectId, projects.id))
    .innerJoin(goals, eq(projects.goalId, goals.id))
    .where(and(eq(weeklyPlans.status, "closed"), isNull(weeklyPlanItems.removedAt), scope));

  return row.count > 0 ? CLOSED_WEEK_ERROR : null;
}

/** All three hierarchy tables carry a `position` column. */
async function nextPosition(table: PgTable, scope?: SQL): Promise<number> {
  const [row] = await db
    .select({ position: sql<number>`coalesce(max("position"), -1) + 1`.mapWith(Number) })
    .from(table)
    .where(scope);

  return row.position;
}

export async function createGoal(input: GoalInput): Promise<number> {
  const [row] = await db
    .insert(goals)
    .values({
      title: input.title,
      description: emptyOrNull(input.description),
      priority: input.priority,
      dueDate: emptyOrNull(input.dueDate),
      position: await nextPosition(goals),
    })
    .returning({ id: goals.id });

  return row.id;
}

export interface GoalEditEcho {
  id: number;
  title: string;
}

export async function updateGoal(
  id: number,
  patch: Partial<GoalInput>,
): Promise<GoalEditEcho | null> {
  const rows = await db
    .update(goals)
    .set(buildUpdate(patch, ["description", "dueDate"]))
    .where(eq(goals.id, id))
    .returning({ id: goals.id, title: goals.title });

  return rows[0] ?? null;
}

/** Cascades to the goal's projects and sessions unless a closed week holds one. */
export async function deleteGoal(id: number): Promise<string | null> {
  const error = await closedWeekError(eq(goals.id, id));
  if (error) return error;

  await db.delete(goals).where(eq(goals.id, id));
  return null;
}

/** Goals reorder inside their priority group, which is how the list is displayed. */
export async function moveGoal(id: number, direction: -1 | 1): Promise<void> {
  const [goal] = await db.select({ priority: goals.priority }).from(goals).where(eq(goals.id, id));
  if (!goal) return;
  const rows = await db
    .select({ id: goals.id, position: goals.position })
    .from(goals)
    .where(eq(goals.priority, goal.priority))
    .orderBy(goals.position, goals.id);
  await swapPositions(goals, rows, id, direction);
}

export async function createProject(input: ProjectInput): Promise<number> {
  const [row] = await db
    .insert(projects)
    .values({
      goalId: input.goalId,
      title: input.title,
      url: emptyOrNull(input.url ?? ""),
      position: await nextPosition(projects, eq(projects.goalId, input.goalId)),
    })
    .returning({ id: projects.id });

  return row.id;
}

export async function updateProject(
  id: number,
  patch: Omit<Partial<ProjectInput>, "goalId">,
): Promise<GoalEditEcho | null> {
  const rows = await db
    .update(projects)
    .set(buildUpdate(patch, ["url"]))
    .where(eq(projects.id, id))
    .returning({ id: projects.id, title: projects.title });

  return rows[0] ?? null;
}

export async function deleteProject(id: number): Promise<string | null> {
  const error = await closedWeekError(eq(projects.id, id));
  if (error) return error;

  await db.delete(projects).where(eq(projects.id, id));
  return null;
}

export async function createSession(input: SessionInput): Promise<number> {
  const parentSessionId = await resolveParent(input.projectId, input.parentSessionId);

  // Compare only against open siblings under the same parent: two Sessions may
  // legitimately share a title once the first one is completed.
  const siblings = await db
    .select({ title: sessions.title })
    .from(sessions)
    .where(
      and(
        eq(sessions.projectId, input.projectId),
        parentSessionId === null
          ? isNull(sessions.parentSessionId)
          : eq(sessions.parentSessionId, parentSessionId),
        eq(sessions.status, "open"),
      ),
    );
  if (isDuplicateTitle(siblings.map((row) => row.title), input.title)) {
    throw new Error("Đã có Session cùng tên trong Project này");
  }

  const [row] = await db
    .insert(sessions)
    .values({
      projectId: input.projectId,
      parentSessionId,
      title: input.title,
      url: emptyOrNull(input.url ?? ""),
      dueDate: emptyOrNull(input.dueDate),
      position: await nextPosition(sessions, eq(sessions.projectId, input.projectId)),
    })
    .returning({ id: sessions.id });

  return row.id;
}

/**
 * A Subtask is an ordinary Session nested under another Session. Nesting depth
 * is not limited: the parent is fixed at creation and never reparented, so the
 * tree cannot contain a cycle.
 */
async function resolveParent(
  projectId: number,
  parentSessionId: string | number | undefined,
): Promise<number | null> {
  if (parentSessionId === undefined || parentSessionId === "") return null;

  const id = Number(parentSessionId);
  const [parent] = await db
    .select({ projectId: sessions.projectId })
    .from(sessions)
    .where(eq(sessions.id, id));

  if (!parent) throw new Error("That parent Session no longer exists");
  if (parent.projectId !== projectId) throw new Error("That Session belongs to another Project");

  return id;
}

export async function updateSession(
  id: number,
  patch: Omit<Partial<SessionInput>, "projectId" | "parentSessionId">,
): Promise<GoalEditEcho | null> {
  const rows = await db
    .update(sessions)
    .set(buildUpdate(patch, ["url", "dueDate"]))
    .where(eq(sessions.id, id))
    .returning({ id: sessions.id, title: sessions.title });

  return rows[0] ?? null;
}

export async function deleteSession(id: number): Promise<string | null> {
  // Deleting a Session cascades to its Subtasks, so the closed-week guard has to
  // cover the whole subtree, not just the row the user pressed.
  const error = await closedWeekError(inArray(sessions.id, await sessionSubtreeIds(id)));
  if (error) return error;

  await db.delete(sessions).where(eq(sessions.id, id));
  return null;
}

/** `id` plus every Session nested under it, in one pass over the tree. */
async function sessionSubtreeIds(id: number): Promise<number[]> {
  const rows = await db.select({ id: sessions.id, parentSessionId: sessions.parentSessionId }).from(sessions);

  const childrenByParent = new Map<number, number[]>();
  for (const row of rows) {
    if (row.parentSessionId === null) continue;
    const list = childrenByParent.get(row.parentSessionId) ?? [];
    list.push(row.id);
    childrenByParent.set(row.parentSessionId, list);
  }

  const ids = [id];
  for (let index = 0; index < ids.length; index += 1) {
    ids.push(...(childrenByParent.get(ids[index]) ?? []));
  }
  return ids;
}

/**
 * The Session's single shared completion state. `completed_at` records the
 * actual moment of completion and is cleared when the Session is reopened.
 */
export async function setSessionCompletion(id: number, completed: boolean): Promise<boolean> {
  const rows = await db
    .update(sessions)
    .set({
      status: completed ? "completed" : "open",
      completedAt: completed ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(sessions.id, id))
    .returning({ id: sessions.id });

  return rows.length > 0;
}

async function swapPositions(
  table: typeof goals | typeof projects,
  rows: { id: number; position: number }[],
  id: number,
  direction: -1 | 1,
): Promise<void> {
  const index = rows.findIndex((row) => row.id === id);
  const target = index + direction;
  if (index === -1 || target < 0 || target >= rows.length) return;

  const current = rows[index];
  const neighbour = rows[target];
  await db.transaction(async (tx) => {
    await tx.update(table).set({ position: neighbour.position }).where(eq(table.id, current.id));
    await tx.update(table).set({ position: current.position }).where(eq(table.id, neighbour.id));
  });
}

function emptyOrNull(value: string): string | null {
  return value === "" ? null : value;
}
