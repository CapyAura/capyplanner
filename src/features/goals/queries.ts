import { asc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { startOfWeek, todayLocal } from "@/lib/dates/calendar";
import { goals, projects, sessions } from "@db/schema";
import type { Difficulty } from "./schemas";
import { partitionArchived } from "./visibility";

export interface SessionView {
  id: number;
  title: string;
  notes: string | null;
  url: string | null;
  status: "open" | "completed";
  difficulty: Difficulty;
  dueDate: string | null;
  completedAt: string | null;
  /** Both ids are here so a tool call can target the row; the board ignores them. */
  projectId: number;
  parentSessionId: number | null;
  /** Nested Subtasks; always empty for a Subtask itself. */
  subtasks: SessionView[];
}

export interface ProjectView {
  id: number;
  goalId: number;
  title: string;
  description: string | null;
  url: string | null;
  /** Visible Sessions: open work plus this week's completions. */
  sessions: SessionView[];
  /** Sessions completed in an earlier week; shown dimmed in the Completed list. */
  archivedSessions: SessionView[];
  /** Every Session under the Project, archived included, Subtasks counted too. */
  sessionCount: number;
  completedCount: number;
}

export interface GoalView {
  id: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  projects: ProjectView[];
  sessionCount: number;
  completedCount: number;
}

/**
 * Goal → Project → Session tree for the GOAL page. Sessions completed in an
 * earlier week are left out; they stay counted in the goal's totals.
 */
export async function loadGoalTree(today: string = todayLocal()): Promise<GoalView[]> {
  const [goalRows, projectRows, sessionRows] = await Promise.all([
    db
      .select()
      .from(goals)
      .orderBy(asc(goals.position), asc(goals.id)),
    db.select().from(projects).orderBy(asc(projects.position), asc(projects.id)),
    db.select().from(sessions).orderBy(asc(sessions.position), asc(sessions.id)),
  ]);

  const views = new Map<number, SessionView>();
  const projectOfSession = new Map<number, number>();
  const sessionsByProject = new Map<number, SessionView[]>();
  for (const session of sessionRows) {
    views.set(session.id, {
      id: session.id,
      title: session.title,
      notes: session.notes,
      url: session.url,
      status: session.status === "completed" ? "completed" : "open",
      difficulty: session.difficulty as Difficulty,
      dueDate: session.dueDate,
      completedAt: session.completedAt?.toISOString() ?? null,
      projectId: session.projectId,
      parentSessionId: session.parentSessionId,
      subtasks: [],
    });
    projectOfSession.set(session.id, session.projectId);
  }

  // `sessionRows` is already in user order. A view object is mutated in place as
  // its descendants attach, so every nesting depth resolves in one pass; walking
  // in reverse and prepending keeps siblings in `position` order.
  for (const session of [...sessionRows].reverse()) {
    const view = views.get(session.id)!;
    const parent = session.parentSessionId === null ? undefined : views.get(session.parentSessionId);
    if (parent) {
      parent.subtasks.unshift(view);
      continue;
    }
    const list = sessionsByProject.get(session.projectId) ?? [];
    list.unshift(view);
    sessionsByProject.set(session.projectId, list);
  }

  const projectsByGoal = new Map<number, ProjectView[]>();
  const weekStart = startOfWeek(today);
  for (const project of projectRows) {
    const list = projectsByGoal.get(project.goalId) ?? [];
    const projectSessions = sessionsByProject.get(project.id) ?? [];
    const totals = countSessions(projectSessions);
    const split = partitionArchived(projectSessions, weekStart);
    list.push({
      id: project.id,
      goalId: project.goalId,
      title: project.title,
      description: project.description,
      url: project.url,
      sessions: split.visible,
      archivedSessions: split.archived,
      sessionCount: totals.total,
      completedCount: totals.completed,
    });
    projectsByGoal.set(project.goalId, list);
  }

  return goalRows.map((goal) => {
    const goalProjectIds = new Set(projectRows.filter((project) => project.goalId === goal.id).map((project) => project.id));
    // Subtasks count too: every checklist item is one Session.
    const goalSessions = [...views.values()].filter((view) => goalProjectIds.has(projectOfSession.get(view.id)!));

    return {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      dueDate: goal.dueDate,
      projects: projectsByGoal.get(goal.id) ?? [],
      sessionCount: goalSessions.length,
      completedCount: goalSessions.filter((session) => session.status === "completed").length,
    };
  });
}

/** Subtasks are ordinary Sessions, so they count in the Project's totals too. */
function countSessions(sessions: SessionView[]): { completed: number; total: number } {
  return sessions.reduce(
    (totals, session) => {
      const nested = countSessions(session.subtasks);
      return {
        completed: totals.completed + (session.status === "completed" ? 1 : 0) + nested.completed,
        total: totals.total + 1 + nested.total,
      };
    },
    { completed: 0, total: 0 },
  );
}
