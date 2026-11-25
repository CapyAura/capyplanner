import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { goals, projects, sessions } from "@db/schema";

export interface SessionView {
  id: number;
  title: string;
  notes: string | null;
  url: string | null;
  status: "open" | "completed";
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
  url: string | null;
  sessions: SessionView[];
}

export interface GoalView {
  id: number;
  title: string;
  description: string | null;
  priority: number;
  dueDate: string | null;
  projects: ProjectView[];
  sessionCount: number;
  completedCount: number;
}

/** Goal → Project → Session tree for the GOAL page. */
export async function loadGoalTree(): Promise<GoalView[]> {
  const [goalRows, projectRows, sessionRows] = await Promise.all([
    db
      .select()
      .from(goals)
      .orderBy(asc(goals.priority), asc(goals.position), asc(goals.id)),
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
  for (const project of projectRows) {
    const list = projectsByGoal.get(project.goalId) ?? [];
    list.push({
      id: project.id,
      goalId: project.goalId,
      title: project.title,
      url: project.url,
      sessions: sessionsByProject.get(project.id) ?? [],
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
      priority: goal.priority,
      dueDate: goal.dueDate,
      projects: projectsByGoal.get(goal.id) ?? [],
      sessionCount: goalSessions.length,
      completedCount: goalSessions.filter((session) => session.status === "completed").length,
    };
  });
}

/** Every Session, used by the weekly-plan pickers in later slices. */
export async function loadSessionOptions(): Promise<
  { id: number; title: string; goalTitle: string; projectTitle: string; goalPriority: number }[]
> {
  const rows = await db
    .select({
      id: sessions.id,
      title: sessions.title,
      projectTitle: projects.title,
      goalTitle: goals.title,
      goalPriority: goals.priority,
      status: sessions.status,
    })
    .from(sessions)
    .innerJoin(projects, eq(sessions.projectId, projects.id))
    .innerJoin(goals, eq(projects.goalId, goals.id))
    .orderBy(asc(goals.priority), asc(sessions.position), asc(sessions.id));

  return rows
    .filter((row) => row.status === "open")
    .map(({ id, title, projectTitle, goalTitle, goalPriority }) => ({
      id,
      title,
      projectTitle,
      goalTitle,
      goalPriority,
    }));
}
