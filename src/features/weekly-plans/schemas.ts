import { z } from "zod";
import { isIsoDate, weekdayIndex } from "@/lib/dates/calendar";

const isoDate = z.string().refine(isIsoDate, "Use a valid date");

/** Weeks are identified by their Monday, the display order used everywhere. */
export const weekStartSchema = isoDate.refine(
  (value) => weekdayIndex(value) === 0,
  "Weeks start on Monday",
);

export const createPlanSchema = z.object({ weekStart: weekStartSchema });

export const addPlanItemSchema = z.object({
  weekStart: weekStartSchema,
  sessionId: z.coerce.number().int().positive("Choose a session"),
  plannedDate: isoDate,
});

export const movePlanItemSchema = z.object({
  itemId: z.coerce.number().int().positive("Unknown session"),
  toDate: isoDate,
});

export type AddPlanItemInput = z.infer<typeof addPlanItemSchema>;
