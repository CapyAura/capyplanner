import { z } from "zod";

const id = z.coerce.number().int().positive("Invalid identifier");
const title = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(200, "Keep the title under 200 characters");
const dueDate = z.union([z.literal(""), z.iso.date("Use a valid date")]);
/** Empty, or an http(s) URL. Rejects `javascript:` and other schemes. */
const url = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .max(2000, "Keep the link under 2000 characters")
    .pipe(z.url({ protocol: /^https?$/, error: "Use a link starting with http:// or https://" })),
]);

export const goalInputSchema = z.object({
  title,
  description: z.string().trim().max(2000, "Keep the description under 2000 characters"),
  /** 1 (highest) .. 3 */
  priority: z.coerce.number().int().min(1, "Priority must be 1, 2, or 3").max(3, "Priority must be 1, 2, or 3"),
  dueDate,
});

export const projectInputSchema = z.object({
  goalId: id,
  title,
  url: url.optional(),
});

export const sessionInputSchema = z.object({
  projectId: id,
  /** Set only when the Session is a Subtask. */
  parentSessionId: z.union([z.literal(""), id]).optional(),
  title,
  dueDate,
  url: url.optional(),
});

export type GoalInput = z.infer<typeof goalInputSchema>;
export type ProjectInput = z.infer<typeof projectInputSchema>;
export type SessionInput = z.infer<typeof sessionInputSchema>;

export const PRIORITIES = [1, 2, 3] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABELS: Record<Priority, string> = {
  1: "Priority 1 (Highest)",
  2: "Priority 2",
  3: "Priority 3",
};

export function emptyToNull(value: string): string | null {
  return value === "" ? null : value;
}
