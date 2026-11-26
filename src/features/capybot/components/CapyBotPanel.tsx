"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { MAX_TURNS, type ChatTurn } from "../system-prompt";
import { sendMessageAction } from "../actions";

const GREETING: ChatTurn = {
  role: "assistant",
  content:
    "Chào bạn, mình là CapyBot. Bạn có thể hỏi về Weekly Plan, thứ tự gợi ý cho ngày mai, hoặc số liệu trong STATS.",
};

/** Floating panel: it overlays the current page and never replaces its state. */
export function CapyBotPanel({ configured }: { configured: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([GREETING]);
  const [input, setInput] = useState("");
  const [allowWrites, setAllowWrites] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedTools, setUsedTools] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [turns, isPending]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || isPending) return;

    const next = [...turns, { role: "user" as const, content: text }].slice(-MAX_TURNS);
    setTurns(next);
    setInput("");
    setError(null);

    startTransition(async () => {
      const result = await sendMessageAction({ turns: next, allowWrites });
      setUsedTools(result.usedTools);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (result.reply) {
        const reply = result.reply;
        setTurns((current) => [...current, { role: "assistant" as const, content: reply }].slice(-MAX_TURNS));
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close CapyBot" : "Open CapyBot"}
        className="fixed bottom-5 right-5 z-40 grid size-14 place-items-center rounded-full bg-card shadow-level-2 ring-1 ring-border-subtle transition hover:scale-105"
      >
        <Image src="/assets/capybot_button.png" alt="" width={40} height={40} className="size-10 rounded-full" />
      </button>

      {isOpen ? (
        <section
          aria-label="CapyBot"
          className="fixed bottom-24 right-5 z-40 flex h-[min(32rem,70dvh)] w-[min(24rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-md border border-border-subtle bg-card shadow-level-2"
        >
          <header className="flex items-center justify-between gap-2 border-b border-border-subtle bg-subtle px-3 py-2">
            <div>
              <p className="text-[14px] font-semibold text-ink">CapyBot</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                Trợ lý lập kế hoạch
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded px-2 py-1 text-[12px] text-ink-secondary hover:bg-canvas"
            >
              Close
            </button>
          </header>

          <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto px-3 py-3">
            {turns.map((turn, index) => (
              <p
                key={index}
                className={
                  turn.role === "user"
                    ? "ml-6 whitespace-pre-wrap rounded-md bg-primary px-3 py-2 text-[13px] text-white"
                    : "mr-6 whitespace-pre-wrap rounded-md bg-subtle px-3 py-2 text-[13px] text-ink"
                }
              >
                {turn.content}
              </p>
            ))}
            {isPending ? (
              <p className="mr-6 rounded-md bg-subtle px-3 py-2 text-[13px] text-ink-muted">Đang trả lời…</p>
            ) : null}
            {error ? (
              <p role="alert" className="rounded-md border border-terracotta/30 bg-[#fcece9] px-3 py-2 text-[12px] text-terracotta">
                {error}
              </p>
            ) : null}
          </div>

          {usedTools.length > 0 ? (
            <p className="border-t border-border-subtle px-3 py-1 font-mono text-[10px] text-ink-muted">
              Đã dùng: {usedTools.join(", ")}
            </p>
          ) : null}

          <form onSubmit={submit} className="border-t border-border-subtle px-3 py-2">
            <label className="flex items-center gap-2 pb-2 text-[11px] text-ink-secondary">
              <input
                type="checkbox"
                checked={allowWrites}
                onChange={(event) => setAllowWrites(event.target.checked)}
                className="size-3.5 accent-primary"
              />
              Cho phép CapyBot đánh dấu hoàn thành, ghi task ngoài kế hoạch, thêm/dời/bỏ Session trong Weekly Plan, và tạo hoặc sửa Goal, Project, Session trong GOAL khi mình xác nhận (CapyBot không xoá gì; xoá thì dùng nút trong trang GOAL)
            </label>
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) submit(event);
                }}
                rows={2}
                disabled={!configured}
                placeholder={configured ? "Hỏi CapyBot…" : "CapyBot chưa được cấu hình"}
                className="min-h-10 flex-1 resize-none rounded border border-border-subtle bg-canvas px-2 py-1.5 text-[13px] text-ink focus:bg-card disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isPending || !configured || input.trim() === ""}
                className="rounded bg-primary px-3 py-2 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-60"
              >
                Send
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </>
  );
}
