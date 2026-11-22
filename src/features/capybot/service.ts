import { closeElapsedWeeks } from "@/features/weekly-plans/service";
import { todayLocal } from "@/lib/dates/calendar";
import { CAPYBOT_SYSTEM_PROMPT, MAX_TURNS, type ChatTurn } from "./system-prompt";
import { availableTools, runTool, type ToolDefinition } from "./tools";
import { capybotConfigured } from "./config";

export type { ChatTurn };

/** Phases the model may take before the user must speak again. */
const MAX_TOOL_ROUNDS = 6;

interface ProviderMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

interface ProviderResponse {
  choices?: { message?: { content?: string | null; tool_calls?: ProviderMessage["tool_calls"] } }[];
  error?: { message?: string };
}

export interface ChatResult {
  reply?: string;
  error?: string;
  usedTools: string[];
}

async function callProvider(messages: ProviderMessage[], tools: ToolDefinition[]): Promise<ProviderMessage> {
  const response = await fetch(`${process.env.VILAO_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.VILAO_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.VILAO_MODEL,
      messages,
      tools,
      tool_choice: "auto",
      temperature: 0.3,
    }),
  });

  const payload = (await response.json()) as ProviderResponse;
  if (!response.ok) {
    throw new Error(payload.error?.message ?? `Provider returned ${response.status}`);
  }

  const message = payload.choices?.[0]?.message;
  if (!message) throw new Error("Provider returned an empty reply");
  return { role: "assistant", content: message.content ?? null, tool_calls: message.tool_calls };
}

/**
 * One CapyBot turn. The model may only call the tools listed in `availableTools`;
 * each call runs through the same use cases the UI uses, and a write happens
 * only when the user has enabled writes for this conversation.
 */
export async function chat(
  turns: ChatTurn[],
  options: { allowWrites: boolean } = { allowWrites: false },
): Promise<ChatResult> {
  if (!capybotConfigured()) return { error: "CapyBot chưa được cấu hình (thiếu VILAO_API_KEY).", usedTools: [] };

  // Same rule as every other request: freeze elapsed weeks before reading.
  await closeElapsedWeeks();
  const today = todayLocal();
  const tools = availableTools(options.allowWrites);
  const messages: ProviderMessage[] = [
    { role: "system", content: `${CAPYBOT_SYSTEM_PROMPT}\n\nHôm nay là ${today} (Asia/Ho_Chi_Minh).` },
    ...turns.slice(-MAX_TURNS).map((turn) => ({ role: turn.role, content: turn.content })),
  ];
  const usedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    let message: ProviderMessage;
    try {
      message = await callProvider(messages, tools);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Lỗi không xác định";
      return { error: `Không gọi được CapyBot: ${detail}`, usedTools };
    }

    if (!message.tool_calls?.length) {
      return { reply: message.content?.trim() || "…", usedTools };
    }

    messages.push(message);
    for (const call of message.tool_calls) {
      usedTools.push(call.function.name);
      let result: string;
      try {
        result = await runTool(call.function.name, call.function.arguments, {
          allowWrites: options.allowWrites,
          today,
        });
      } catch (error) {
        result = JSON.stringify({ error: error instanceof Error ? error.message : "Công cụ lỗi" });
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  }

  return { error: "CapyBot gọi công cụ quá nhiều lần. Hãy thử lại với câu hỏi ngắn hơn.", usedTools };
}
