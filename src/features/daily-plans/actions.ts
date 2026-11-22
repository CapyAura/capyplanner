"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/validation/form-state";
import { addDays, todayLocal } from "@/lib/dates/calendar";
import { closeElapsedWeeks } from "@/features/weekly-plans/service";
import { planDaySchema, activateBackupsSchema, extraTaskSchema } from "./schemas";
import { activateBackups, buildDraft, confirmPrimary, logExtraTask, removeSuggestion } from "./service";

function fail(prev: FormState, error: string): FormState {
  return { error, ok: prev.ok };
}

function done(prev: FormState): FormState {
  return { error: null, ok: prev.ok + 1 };
}

function revalidatePlanner() {
  revalidatePath("/plan");
  revalidatePath("/weeks");
  revalidatePath("/stats");
}

const idSchema = z.coerce.number().int().positive("Unknown suggestion");

export async function planTomorrowAction(prev: FormState): Promise<FormState> {
  await closeElapsedWeeks();
  const today = todayLocal();
  const error = await buildDraft(addDays(today, 1), today);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}

export async function removeSuggestionAction(prev: FormState, formData: FormData): Promise<FormState> {
  const id = idSchema.safeParse(formData.get("itemId"));
  if (!id.success) return fail(prev, "Unknown suggestion.");

  await closeElapsedWeeks();
  const error = await removeSuggestion(id.data);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}

export async function confirmPrimaryAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = planDaySchema.safeParse(formData.get("planDate") ?? "");
  if (!parsed.success) return fail(prev, "Choose a valid day.");

  await closeElapsedWeeks();
  const error = await confirmPrimary(parsed.data);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}

export async function activateBackupsAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = activateBackupsSchema.safeParse({
    planDate: formData.get("planDate") ?? "",
    itemIds: formData.getAll("itemIds"),
  });
  if (!parsed.success) return fail(prev, parsed.error.issues[0]?.message ?? "Choose at least one Backup.");

  await closeElapsedWeeks();
  const error = await activateBackups(parsed.data.planDate, parsed.data.itemIds);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}

export async function logExtraTaskAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = extraTaskSchema.safeParse({
    mode: formData.get("mode") ?? "",
    sessionId: formData.get("sessionId") ?? "",
    title: formData.get("title") ?? "",
  });
  if (!parsed.success) return fail(prev, parsed.error.issues[0]?.message ?? "Check the entry.");

  await closeElapsedWeeks();
  const error = await logExtraTask(parsed.data);
  if (error) return fail(prev, error);

  revalidatePlanner();
  if (parsed.data.mode === "session") revalidatePath("/goal");
  return done(prev);
}
