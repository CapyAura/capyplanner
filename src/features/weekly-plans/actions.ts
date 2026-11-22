"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/validation/form-state";
import { addPlanItemSchema, movePlanItemSchema, weekStartSchema } from "./schemas";
import { addPlanItem, closeElapsedWeeks, createPlan, movePlanItem, removePlanItem } from "./service";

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

export async function createPlanAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = weekStartSchema.safeParse(formData.get("weekStart") ?? "");
  if (!parsed.success) return fail(prev, "Choose a valid week.");

  await closeElapsedWeeks();
  const error = await createPlan(parsed.data);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}

export async function addPlanItemAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = addPlanItemSchema.safeParse({
    weekStart: formData.get("weekStart") ?? "",
    sessionId: formData.get("sessionId") ?? "",
    plannedDate: formData.get("plannedDate") ?? "",
  });
  if (!parsed.success) return fail(prev, parsed.error.issues[0]?.message ?? "Check the selection.");

  await closeElapsedWeeks();
  const error = await addPlanItem(parsed.data);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}

export async function movePlanItemAction(prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = movePlanItemSchema.safeParse({
    itemId: formData.get("itemId") ?? "",
    toDate: formData.get("toDate") ?? "",
  });
  if (!parsed.success) return fail(prev, parsed.error.issues[0]?.message ?? "Check the selection.");

  await closeElapsedWeeks();
  const error = await movePlanItem(parsed.data.itemId, parsed.data.toDate);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}

export async function removePlanItemAction(prev: FormState, formData: FormData): Promise<FormState> {
  const id = z.coerce.number().int().positive().safeParse(formData.get("itemId"));
  if (!id.success) return fail(prev, "Unknown Session.");

  await closeElapsedWeeks();
  const error = await removePlanItem(id.data);
  if (error) return fail(prev, error);

  revalidatePlanner();
  return done(prev);
}
