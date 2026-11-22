import { z } from "zod";
import { isIsoDate } from "@/lib/dates/calendar";

export const planDaySchema = z.string().refine(isIsoDate, "Use a valid date");

export const activateBackupsSchema = z.object({
  planDate: planDaySchema,
  itemIds: z.array(z.coerce.number().int().positive()).min(1, "Choose at least one Backup to activate"),
});

/**
 * `Done outside the plan` logs work completed now: a linked Session reuses its
 * shared completion state, a one-off entry is stored for today's local date.
 */
export const extraTaskSchema = z.union([
  z.object({
    mode: z.literal("session"),
    sessionId: z.coerce.number().int().positive("Choose a Session"),
  }),
  z.object({
    mode: z.literal("oneoff"),
    title: z.string().trim().min(1, "Describe the task").max(200, "Keep the task under 200 characters"),
  }),
]);

export type ExtraTaskInput = z.infer<typeof extraTaskSchema>;
