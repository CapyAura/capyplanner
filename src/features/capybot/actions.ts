"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { chat, type ChatTurn } from "./service";

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(4000),
});

const requestSchema = z.object({
  turns: z.array(turnSchema).min(1).max(20),
  allowWrites: z.boolean(),
});

interface ChatState {
  reply: string | null;
  error: string | null;
  /** Tools the model actually ran, shown so the user can see what changed. */
  usedTools: string[];
}

export async function sendMessageAction(input: { turns: ChatTurn[]; allowWrites: boolean }): Promise<ChatState> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return { reply: null, error: "Tin nhắn không hợp lệ.", usedTools: [] };
  }

  const result = await chat(parsed.data.turns, { allowWrites: parsed.data.allowWrites });

  if (result.usedTools.length > 0) {
    // The page data the panel might now contradict.
    revalidatePath("/goal");
    revalidatePath("/plan");
    revalidatePath("/stats");
    revalidatePath("/weeks");
  }

  return { reply: result.reply ?? null, error: result.error ?? null, usedTools: result.usedTools };
}
