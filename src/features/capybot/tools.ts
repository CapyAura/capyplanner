import { z } from "zod";
import { addDays, startOfWeek } from "@/lib/dates/calendar";
import { loadWeekSummaries, loadWeeklyPlan } from "@/features/weekly-plans/queries";
import { loadTomorrowDraft, loadLinkableSessions } from "@/features/daily-plans/queries";
import { loadStats } from "@/features/stats/queries";
import {
  createGoal,
  createProject,
  createSession,
  setSessionCompletion,
  updateGoal,
  updateProject,
  updateSession,
} from "@/features/goals/service";
import { loadGoalTree, type GoalView, type SessionView } from "@/features/goals/queries";
import type { Difficulty } from "@/features/goals/schemas";
import { logExtraTask } from "@/features/daily-plans/service";
import { addPlanItem, movePlanItem, removePlanItem } from "@/features/weekly-plans/service";
import { isWriteTool } from "./tool-catalog";
import { parseGoalEdit } from "./goal-edits";

export { availableTools, type ToolDefinition } from "./tool-catalog";

const weekPlanArgs = z.object({ weekStart: z.string() });
const completeSessionArgs = z.object({ sessionId: z.coerce.number().int().positive() });
const extraTaskArgs = z.object({ title: z.string().trim().min(1).max(200) });
const addPlanItemArgs = z.object({
  weekStart: z.string(),
  sessionId: z.coerce.number().int().positive(),
  plannedDate: z.string(),
});
const movePlanItemArgs = z.object({
  itemId: z.coerce.number().int().positive(),
  toDate: z.string(),
});
const removePlanItemArgs = z.object({ itemId: z.coerce.number().int().positive() });

async function plannerContext(today: string) {
  const weekStart = startOfWeek(today);
  const [plan, draft, stats, weeks, linkable] = await Promise.all([
    loadWeeklyPlan(weekStart, today),
    loadTomorrowDraft(addDays(today, 1)),
    loadStats(today),
    loadWeekSummaries(),
    loadLinkableSessions(),
  ]);

  return {
    today,
    timeZone: "Asia/Ho_Chi_Minh",
    currentWeekStart: weekStart,
    weekPlan: plan && {
      weekStart: plan.weekStart,
      weekEnd: plan.weekEnd,
      status: plan.status,
      items: plan.items.map((item) => ({
        itemId: item.itemId,
        sessionId: item.sessionId,
        title: item.title,
        goal: item.goalTitle,
        project: item.projectTitle,
        difficulty: item.difficulty,
        dueDate: item.dueDate,
        status: item.status,
        plannedDate: item.plannedDate,
        dateChanges: item.dateChanges.map((change) => `${change.fromDate ?? "none"} → ${change.toDate}`),
      })),
    },
    tomorrowPlan: draft && {
      planDate: draft.planDate,
      status: draft.status,
      backupsUnlocked: draft.backupsUnlocked,
      primary: draft.primary.map((item) => ({
        sessionId: item.sessionId,
        title: item.title,
        goal: item.goalTitle,
        difficulty: item.difficulty,
        dueDate: item.dueDate,
        plannedDate: item.plannedDate,
        status: item.isComplete ? "completed" : "open",
        reason: item.reason,
      })),
      backups: draft.backups.map((item) => ({ sessionId: item.sessionId, title: item.title, status: item.isComplete ? "completed" : "open", reason: item.reason })),
    },
    stats: {
      weeks: stats.weeks,
      overall: stats.overall,
      weekdays: stats.weekdays,
      streak: stats.streak,
    },
    weekHistory: weeks.map((week) => ({
      weekStart: week.weekStart,
      status: week.status,
      completed: week.completedCount,
      total: week.totalCount,
    })),
    openSessions: linkable,
  };
}

/**
 * The tool payload names each id `goalId`/`projectId`/`sessionId`, so the model
 * copies the right one into the right argument instead of inferring the level
 * from nesting. Page-only counts are dropped, and no plan data is included.
 */
function toToolTree(goals: GoalView[]) {
  interface ToolSession {
    sessionId: number;
    projectId: number;
    parentSessionId: number | null;
    title: string;
    notes: string | null;
    url: string | null;
    status: "open" | "completed";
    dueDate: string | null;
    difficulty: Difficulty;
    subtasks: ToolSession[];
  }

  const toSession = (session: SessionView): ToolSession => ({
    sessionId: session.id,
    projectId: session.projectId,
    parentSessionId: session.parentSessionId,
    title: session.title,
    notes: session.notes,
    url: session.url,
    status: session.status,
    dueDate: session.dueDate,
    difficulty: session.difficulty,
    subtasks: session.subtasks.map(toSession),
  });

  return goals.map((goal) => ({
    goalId: goal.id,
    title: goal.title,
    description: goal.description,
    dueDate: goal.dueDate,
    projects: goal.projects.map((project) => ({
      projectId: project.id,
      title: project.title,
      description: project.description,
      url: project.url,
      sessions: project.sessions.map(toSession),
      completedSessions: project.archivedSessions.map(toSession),
    })),
  }));
}

/** Executes one tool call against the same application use cases the UI uses. */

export async function runTool(
  name: string,
  rawArgs: string,
  options: { allowWrites: boolean; today: string },
): Promise<string> {
  const { allowWrites, today } = options;
  const args: unknown = rawArgs.trim() === "" ? {} : JSON.parse(rawArgs);

  if (!allowWrites && isWriteTool(name)) {
    return JSON.stringify({ error: "Người dùng chưa bật quyền ghi trong cuộc trò chuyện này." });
  }

  switch (name) {
    case "get_planner_context":
      return JSON.stringify(await plannerContext(today));

    case "get_week_plan": {
      const parsed = weekPlanArgs.safeParse(args);
      if (!parsed.success) return JSON.stringify({ error: "weekStart phải là YYYY-MM-DD" });
      const plan = await loadWeeklyPlan(parsed.data.weekStart, today);
      if (!plan) return JSON.stringify({ error: "Tuần này chưa có Weekly Plan" });
      return JSON.stringify({
        weekStart: plan.weekStart,
        weekEnd: plan.weekEnd,
        status: plan.status,
        items: plan.items.map((item) => ({
          itemId: item.itemId,
          sessionId: item.sessionId,
          title: item.title,
          goal: item.goalTitle,
          difficulty: item.difficulty,
          status: item.status,
          plannedDate: item.plannedDate,
        })),
      });
    }

    case "complete_session": {
      const parsed = completeSessionArgs.safeParse(args);
      if (!parsed.success) return JSON.stringify({ error: "sessionId không hợp lệ" });
      const updated = await setSessionCompletion(parsed.data.sessionId, true);
      // Never report success the database did not confirm.
      if (!updated) return JSON.stringify({ error: "Session không tồn tại" });
      return JSON.stringify({ ok: true, sessionId: parsed.data.sessionId });
    }

    case "log_extra_task": {
      const parsed = extraTaskArgs.safeParse(args);
      if (!parsed.success) return JSON.stringify({ error: "Cần tên task" });
      const error = await logExtraTask({ mode: "oneoff", title: parsed.data.title }, today);
      return JSON.stringify(error ? { error } : { ok: true, title: parsed.data.title });
    }

    case "add_plan_item": {
      const parsed = addPlanItemArgs.safeParse(args);
      if (!parsed.success) return JSON.stringify({ error: "weekStart, sessionId và plannedDate là bắt buộc" });
      const error = await addPlanItem(parsed.data);
      return JSON.stringify(error ? { error } : { ok: true, ...parsed.data });
    }

    case "move_plan_item": {
      const parsed = movePlanItemArgs.safeParse(args);
      if (!parsed.success) return JSON.stringify({ error: "itemId và toDate là bắt buộc" });
      const error = await movePlanItem(parsed.data.itemId, parsed.data.toDate);
      return JSON.stringify(error ? { error } : { ok: true, ...parsed.data });
    }

    case "remove_plan_item": {
      const parsed = removePlanItemArgs.safeParse(args);
      if (!parsed.success) return JSON.stringify({ error: "itemId không hợp lệ" });
      const error = await removePlanItem(parsed.data.itemId);
      return JSON.stringify(error ? { error } : { ok: true, ...parsed.data });
    }

    case "get_goal_tree":
      return JSON.stringify({ goals: toToolTree(await loadGoalTree()) });

    case "edit_goal_tree": {
      const parsed = parseGoalEdit(args);
      if (!parsed.ok) return JSON.stringify({ error: parsed.error });

      // Every create may reject the input (duplicate title, missing parent);
      // surface the service's message instead of crashing the tool.
      const { edit } = parsed;
      try {
        switch (edit.action) {
          case "create_goal": {
            const goalId = await createGoal({
              title: edit.title,
              description: edit.description ?? "",
              dueDate: edit.dueDate ?? "",
            });
            return JSON.stringify({ ok: true, goalId });
          }
          case "update_goal": {
            const { action: _action, goalId, ...rest } = edit;
            const row = await updateGoal(goalId, rest);
            if (!row) return JSON.stringify({ error: "Goal không tồn tại" });
            return JSON.stringify({ ok: true, goalId: row.id, title: row.title });
          }
          case "create_project": {
            const projectId = await createProject({
              goalId: edit.goalId,
              title: edit.title,
              description: edit.description ?? "",
              url: edit.url ?? "",
            });
            return JSON.stringify({ ok: true, projectId });
          }
          case "update_project": {
            const { action: _action, projectId, ...rest } = edit;
            const row = await updateProject(projectId, rest);
            if (!row) return JSON.stringify({ error: "Project không tồn tại" });
            return JSON.stringify({ ok: true, projectId: row.id, title: row.title });
          }
          case "create_session": {
            const sessionId = await createSession({
              projectId: edit.projectId,
              title: edit.title,
              parentSessionId: edit.parentSessionId ?? "",
              dueDate: edit.dueDate ?? "",
              url: edit.url ?? "",
              difficulty: edit.difficulty,
            });
            return JSON.stringify({ ok: true, sessionId });
          }
          case "update_session": {
            const { action: _action, sessionId, ...rest } = edit;
            const row = await updateSession(sessionId, rest);
            if (!row) return JSON.stringify({ error: "Session không tồn tại" });
            return JSON.stringify({ ok: true, sessionId: row.id, title: row.title });
          }
        }
      } catch (error) {
        return JSON.stringify({ error: error instanceof Error ? error.message : "Không lưu được thay đổi" });
      }
    }

    default:
      return JSON.stringify({ error: `Công cụ không tồn tại: ${name}` });
  }
}
