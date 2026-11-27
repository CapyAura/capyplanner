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
  dueDate,
});

export const projectInputSchema = z.object({
  goalId: id,
  title,
  description: z.string().trim().max(2000, "Keep the description under 2000 characters"),
  url: url.optional(),
});

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export const sessionInputSchema = z.object({
  projectId: id,
  /** Set only when the Session is a Subtask. */
  parentSessionId: z.union([z.literal(""), id]).optional(),
  title,
  dueDate,
  url: url.optional(),
  difficulty: z.enum(DIFFICULTIES).default("easy"),
});

/** An update must not default difficulty, or a rename would reset it. */
export const sessionUpdateSchema = z.object({
  title,
  dueDate,
  url: url.optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
});

export type GoalInput = z.infer<typeof goalInputSchema>;
export type ProjectInput = z.infer<typeof projectInputSchema>;
export type SessionInput = z.infer<typeof sessionInputSchema>;
export type SessionUpdateInput = z.infer<typeof sessionUpdateSchema>;

export function emptyToNull(value: string): string | null {
  return value === "" ? null : value;
}
