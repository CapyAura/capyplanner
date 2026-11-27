import { z } from "zod";
import {
  goalInputSchema,
  projectInputSchema,
  sessionInputSchema,
  sessionUpdateSchema,
  type Difficulty,
} from "../goals/schemas.ts";

export type GoalEdit =
  | { action: "create_goal"; title: string; description?: string; dueDate?: string }
  | {
      action: "update_goal";
      goalId: number;
      title?: string;
      description?: string;
      dueDate?: string;
    }
  | { action: "create_project"; goalId: number; title: string; description?: string; url?: string }
  | { action: "update_project"; projectId: number; title?: string; description?: string; url?: string }
  | {
      action: "create_session";
      projectId: number;
      title: string;
      dueDate?: string;
      url?: string;
      parentSessionId?: number;
      difficulty: Difficulty;
    }
  | {
      action: "update_session";
      sessionId: number;
      title?: string;
      dueDate?: string;
      url?: string;
      difficulty?: Difficulty;
    };

export type GoalEditResult = { ok: true; edit: GoalEdit } | { ok: false; error: string };

const id = z.coerce.number().int().positive();

// Field rules come from the form schemas, so link, date, and length validation
// is identical to what the forms enforce. `.optional()` is applied per action,
// which is what keeps `title` required on `create_goal`. The Session update
// schema is separate so `difficulty` carries no default on the update path.
const goalField = goalInputSchema.shape;
const projectField = projectInputSchema.shape;
const sessionField = sessionInputSchema.shape;
const sessionUpdateField = sessionUpdateSchema.shape;

/**
 * Per action: only that action's own fields, so an id belonging to a different
 * action (`goalId` on `update_project`, `projectId` on `update_session`) is
 * dropped by the schema instead of being written — reparenting is not a
 * feature here. A field without `.optional()` is the action's required set.
 */
const ACTIONS = {
  create_goal: {
    schema: z.object({
      title: goalField.title,
      description: goalField.description.optional(),
      dueDate: goalField.dueDate.optional(),
    }),
  },
  update_goal: {
    schema: z.object({
      goalId: id,
      title: goalField.title.optional(),
      description: goalField.description.optional(),
      dueDate: goalField.dueDate.optional(),
    }),
  },
  create_project: {
    schema: z.object({
      goalId: id,
      title: projectField.title,
      description: projectField.description.optional(),
      url: projectField.url,
    }),
  },
  update_project: {
    schema: z.object({
      projectId: id,
      title: projectField.title.optional(),
      description: projectField.description.optional(),
      url: projectField.url,
    }),
  },
  create_session: {
    schema: z.object({
      projectId: id,
      title: sessionField.title,
      dueDate: sessionField.dueDate.optional(),
      url: sessionField.url,
      parentSessionId: id.optional(),
      difficulty: sessionField.difficulty,
    }),
  },
  update_session: {
    schema: z.object({
      sessionId: id,
      title: sessionUpdateField.title.optional(),
      dueDate: sessionUpdateField.dueDate.optional(),
      url: sessionUpdateField.url,
      difficulty: sessionUpdateField.difficulty,
    }),
  },
} as const;

type ActionName = keyof typeof ACTIONS;

/** Fields an update may change, beyond its id. At least one must be present. */
const EDITABLE: Partial<Record<ActionName, string[]>> = {
  update_goal: ["title", "description", "dueDate"],
  update_project: ["title", "description", "url"],
  update_session: ["title", "dueDate", "url", "difficulty"],
};

function isAction(value: unknown): value is ActionName {
  return typeof value === "string" && value in ACTIONS;
}

export function parseGoalEdit(raw: unknown): GoalEditResult {
  const action = typeof raw === "object" && raw !== null ? (raw as { action?: unknown }).action : undefined;
  if (!isAction(action)) return { ok: false, error: "action không hợp lệ" };

  const parsed = ACTIONS[action].schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `${issue.path.join(".")}: ${issue.message}` };
  }

  const editable = EDITABLE[action];
  if (editable && !editable.some((key) => (parsed.data as Record<string, unknown>)[key] !== undefined)) {
    return { ok: false, error: "Cần ít nhất một trường để cập nhật" };
  }

  return { ok: true, edit: { action, ...parsed.data } as GoalEdit };
}
