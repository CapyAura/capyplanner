"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/validation/form-state";
import { closeElapsedWeeks } from "@/features/weekly-plans/service";
import {
  goalInputSchema,
  projectInputSchema,
  sessionInputSchema,
  sessionUpdateSchema,
} from "./schemas";
import {
  createGoal,
  createProject,
  createSession,
  deleteGoal,
  deleteProject,
  deleteSession,
  moveGoal,
  setSessionCompletion,
  updateGoal,
  updateProject,
  updateSession,
} from "./service";

function fail(prev: FormState, error: string): FormState {
  return { error, ok: prev.ok };
}

function done(prev: FormState): FormState {
  return { error: null, ok: prev.ok + 1 };
}

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "That input is not valid";
}

function readGoal(formData: FormData) {
  return goalInputSchema.safeParse({
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    dueDate: formData.get("dueDate") ?? "",
  });
}

export async function createGoalAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = readGoal(formData);
  if (!parsed.success) return fail(prev, firstIssue(parsed.error));

  await closeElapsedWeeks();
  await createGoal(parsed.data);
  revalidatePath("/goal");
  revalidatePath("/plan");
  return done(prev);
}

export async function updateGoalAction(prev: FormState, formData: FormData): Promise<FormState> {
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return fail(prev, "Unknown goal");

  const parsed = readGoal(formData);
  if (!parsed.success) return fail(prev, firstIssue(parsed.error));

  await closeElapsedWeeks();
  await updateGoal(id.data, parsed.data);
  revalidatePath("/goal");
  revalidatePath("/plan");
  return done(prev);
}

export async function createProjectAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = projectInputSchema.safeParse({
    goalId: formData.get("goalId") ?? "",
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    url: formData.get("url") ?? "",
  });
  if (!parsed.success) return fail(prev, firstIssue(parsed.error));

  await closeElapsedWeeks();
  await createProject(parsed.data);
  revalidatePath("/goal");
  return done(prev);
}

export async function updateProjectAction(prev: FormState, formData: FormData): Promise<FormState> {
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return fail(prev, "Unknown project");

  const parsed = projectInputSchema.omit({ goalId: true }).safeParse({
    title: formData.get("title") ?? "",
    description: formData.get("description") ?? "",
    url: formData.get("url") ?? "",
  });
  if (!parsed.success) return fail(prev, firstIssue(parsed.error));

  await closeElapsedWeeks();
  await updateProject(id.data, parsed.data);
  revalidatePath("/goal");
  return done(prev);
}

export async function createSessionAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = sessionInputSchema.safeParse({
    projectId: formData.get("projectId") ?? "",
    parentSessionId: formData.get("parentSessionId") ?? "",
    title: formData.get("title") ?? "",
    dueDate: formData.get("dueDate") ?? "",
    url: formData.get("url") ?? "",
    difficulty: formData.get("difficulty") ?? undefined,
  });
  if (!parsed.success) return fail(prev, firstIssue(parsed.error));

  await closeElapsedWeeks();
  const error = await writeSession(() => createSession(parsed.data));
  if (error) return fail(prev, error);

  revalidatePath("/goal");
  return done(prev);
}

export async function updateSessionAction(prev: FormState, formData: FormData): Promise<FormState> {
  const id = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!id.success) return fail(prev, "Unknown session");

  const parsed = sessionUpdateSchema.safeParse({
    title: formData.get("title") ?? "",
    dueDate: formData.get("dueDate") ?? "",
    url: formData.get("url") ?? "",
    difficulty: formData.get("difficulty") ?? undefined,
  });
  if (!parsed.success) return fail(prev, firstIssue(parsed.error));

  await closeElapsedWeeks();
  await updateSession(id.data, parsed.data);
  revalidatePath("/goal");
  revalidatePath("/plan");
  return done(prev);
}

/** The parent checks Ruling: surface their message instead of crashing the action. */
async function writeSession(write: () => Promise<number>): Promise<string | null> {
  try {
    await write();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "That Session could not be saved";
  }
}

export async function deleteGoalAction(prev: FormState, formData: FormData): Promise<FormState> {
  await closeElapsedWeeks();
  const blocked = await deleteGoal(requireId(formData));
  if (blocked) return fail(prev, blocked);

  revalidatePath("/goal");
  revalidatePath("/plan");
  return done(prev);
}

export async function deleteProjectAction(prev: FormState, formData: FormData): Promise<FormState> {
  await closeElapsedWeeks();
  const blocked = await deleteProject(requireId(formData));
  if (blocked) return fail(prev, blocked);

  revalidatePath("/goal");
  return done(prev);
}

export async function deleteSessionAction(prev: FormState, formData: FormData): Promise<FormState> {
  await closeElapsedWeeks();
  const blocked = await deleteSession(requireId(formData));
  if (blocked) return fail(prev, blocked);

  revalidatePath("/goal");
  revalidatePath("/plan");
  return done(prev);
}

export async function toggleSessionAction(formData: FormData): Promise<void> {
  // Elapsed weeks close before any status change (SDD §2), same as every write path.
  await closeElapsedWeeks();
  await setSessionCompletion(requireId(formData), formData.get("completed") === "true");
  revalidatePath("/goal");
  revalidatePath("/plan");
  revalidatePath("/stats");
}

export async function moveGoalAction(formData: FormData): Promise<void> {
  await closeElapsedWeeks();
  const direction = formData.get("direction") === "up" ? -1 : 1;
  await moveGoal(requireId(formData), direction);
  revalidatePath("/goal");
}

function requireId(formData: FormData): number {
  const parsed = z.coerce.number().int().positive().safeParse(formData.get("id"));
  if (!parsed.success) throw new Error("Invalid identifier");
  return parsed.data;
}
