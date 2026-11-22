"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/validation/form-state";
import { formatDayMonth } from "@/lib/dates/calendar";
import { toggleSessionAction } from "@/features/goals/actions";
import {
  activateBackupsAction,
  confirmPrimaryAction,
  logExtraTaskAction,
  planTomorrowAction,
  removeSuggestionAction,
} from "../actions";
import type { TomorrowDraftView, TomorrowItemView } from "../queries";

const FIELD_CLASS =
  "rounded border border-border-subtle bg-canvas px-2 py-1 text-[12px] text-ink focus:bg-card";

function SubmitButton({ children, subtle }: { children: React.ReactNode; subtle?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={
        subtle
          ? "rounded border border-border-subtle px-2 py-1 text-[12px] text-ink-secondary hover:bg-canvas disabled:opacity-60"
          : "rounded bg-primary px-3 py-1.5 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-60"
      }
    >
      {children}
    </button>
  );
}

function ErrorText({ state }: { state: FormState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="text-[12px] text-terracotta">
      {state.error}
    </p>
  );
}

function PriorityBadge({ priority }: { priority: number }) {
  const tone =
    priority === 1
      ? "bg-[#fcece9] text-terracotta"
      : priority === 2
        ? "bg-sage-light text-secondary"
        : "bg-subtle text-ink-muted";
  return (
    <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${tone}`}>P{priority}</span>
  );
}

export interface TomorrowPanelProps {
  /** Tomorrow's local date, the draft's target day. */
  planDate: string;
  /** Today's local date; extra tasks are logged for the day they were done. */
  today: string;
  draft: TomorrowDraftView | null;
  linkableSessions: { id: number; title: string; goalTitle: string }[];
}

/** The one draft for tomorrow: up to three Primary, up to three locked Backup. */
export function TomorrowPanel({ planDate, today, draft, linkableSessions }: TomorrowPanelProps) {
  const [state, formAction] = useActionState(planTomorrowAction, EMPTY_FORM_STATE);
  const [confirmState, confirmAction] = useActionState(confirmPrimaryAction, EMPTY_FORM_STATE);
  const isConfirmed = draft?.status === "confirmed";

  return (
    <section className="rounded-md border border-border-subtle bg-card p-4 shadow-level-2">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Plan Tomorrow</h2>
          <p className="text-[12px] text-ink-muted">
            {formatDayMonth(planDate)} · ranks every unfinished Session in the confirmed Weekly Plan covering
            tomorrow.
          </p>
        </div>
        {isConfirmed ? null : (
          <form action={formAction}>
            <SubmitButton subtle>{draft ? "Regenerate" : "Plan Tomorrow"}</SubmitButton>
          </form>
        )}
      </header>
      <div className="mt-2 space-y-1">
        <ErrorText state={state} />
        <ErrorText state={confirmState} />
      </div>

      {!draft ? (
        <p className="mt-2 rounded border border-dashed border-border-subtle px-3 py-4 text-[12px] text-ink-muted">
          No draft yet. Press Plan Tomorrow to build one from this week&apos;s unfinished Sessions.
        </p>
      ) : (
        <div className="mt-3 space-y-3">
          <Group title="Primary" hint={isConfirmed ? "Assigned to tomorrow" : "Confirm to assign to tomorrow"}>
            {draft.primary.length === 0 ? (
              <p className="text-[12px] text-ink-muted">No Primary Sessions. Regenerate the list.</p>
            ) : (
              draft.primary.map((item) => (
                <SuggestionRow
                  key={item.itemId}
                  item={item}
                  readOnly={isConfirmed}
                  showAssignment={isConfirmed}
                  planDate={planDate}
                />
              ))
            )}
          </Group>

          {isConfirmed ? (
            <p className="text-[12px] text-secondary">
              Confirmed. Complete every Primary Session to unlock the Backups.
            </p>
          ) : (
            <form action={confirmAction}>
              <input type="hidden" name="planDate" value={planDate} />
              <SubmitButton>Confirm Primary ({draft.primary.length})</SubmitButton>
            </form>
          )}

          <BackupGroup draft={draft} planDate={planDate} />
        </div>
      )}

      <div className="mt-3">
        <ExtraTaskForm today={today} linkableSessions={linkableSessions} />
      </div>
    </section>
  );
}

function Group({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">{title}</h3>
        <span className="font-mono text-[10px] text-ink-muted">{hint}</span>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function SuggestionRow({
  item,
  readOnly,
  showAssignment,
  planDate,
}: {
  item: TomorrowItemView;
  readOnly: boolean;
  showAssignment: boolean;
  planDate: string;
}) {
  const [state, action] = useActionState(removeSuggestionAction, EMPTY_FORM_STATE);
  const done = item.isComplete;

  return (
    <div className="rounded border border-border-subtle bg-canvas/60 px-2 py-1.5">
      <div className="flex items-start gap-1.5">
        <form action={toggleSessionAction}>
          <input type="hidden" name="id" value={item.sessionId} />
          <input type="hidden" name="completed" value={done ? "false" : "true"} />
          <button
            type="submit"
            aria-label={done ? `Reopen ${item.title}` : `Complete ${item.title}`}
            className={`mt-0.5 flex size-4 items-center justify-center rounded-sm border text-[10px] ${
              done
                ? "border-secondary bg-secondary text-white"
                : "border-border-strong text-transparent hover:border-secondary"
            }`}
          >
            ✓
          </button>
        </form>
        <div className="min-w-0 flex-1">
          <p className={`text-[12px] leading-4 ${done ? "text-ink-muted line-through" : "text-ink"}`}>
            {item.title}
          </p>
          <p className="truncate font-mono text-[10px] text-ink-muted">
            {item.goalTitle} / {item.projectTitle}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <PriorityBadge priority={item.goalPriority} />
            {item.dueDate ? (
              <span className="font-mono text-[10px] text-ink-muted">Due {formatDayMonth(item.dueDate)}</span>
            ) : null}
            <span className="font-mono text-[10px] text-ink-muted">
              {showAssignment && item.plannedDate === planDate
                ? "Planned tomorrow"
                : `Planned ${formatDayMonth(item.plannedDate)}`}
            </span>
            <span className="text-[11px] text-ink-secondary">{item.reason}</span>
          </div>
        </div>
        {readOnly ? null : (
          <form action={action}>
            <input type="hidden" name="itemId" value={item.itemId} />
            <button
              type="submit"
              aria-label={`Remove ${item.title} from the suggestions`}
              title="Remove suggestion"
              className="text-[11px] text-ink-muted hover:text-terracotta"
            >
              ✕
            </button>
          </form>
        )}
      </div>
      <ErrorText state={state} />
    </div>
  );
}

function BackupGroup({ draft, planDate }: { draft: TomorrowDraftView; planDate: string }) {
  const [state, action] = useActionState(activateBackupsAction, EMPTY_FORM_STATE);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok > 0) ref.current?.reset();
  }, [state.ok]);

  const pendingBackups = draft.backups.filter((item) => !item.isAssigned);

  return (
    <Group
      title="Backup"
      hint={draft.backupsUnlocked ? "Unlocked — choose and confirm" : "Locked until every Primary is complete"}
    >
      {draft.backups.length === 0 ? (
        <p className="text-[12px] text-ink-muted">No Backup Sessions.</p>
      ) : (
        <form ref={ref} action={action} className="space-y-1.5">
          <input type="hidden" name="planDate" value={planDate} />
          {draft.backups.map((item) => {
            const changeable = draft.backupsUnlocked && !item.isAssigned;
            return (
              <label
                key={item.itemId}
                className={`flex items-start gap-2 rounded border border-border-subtle bg-canvas/60 px-2 py-1.5 ${
                  changeable ? "" : "opacity-70"
                }`}
              >
                <input
                  type="checkbox"
                  name="itemIds"
                  value={item.itemId}
                  disabled={!changeable}
                  className="mt-0.5"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] text-ink">{item.title}</span>
                  <span className="block truncate font-mono text-[10px] text-ink-muted">
                    {item.goalTitle} / {item.projectTitle}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <PriorityBadge priority={item.goalPriority} />
                    <span className="font-mono text-[10px] text-ink-muted">
                      {item.isAssigned
                        ? "Activated for tomorrow"
                        : item.plannedDate === planDate
                          ? "Already planned tomorrow"
                          : `Move ${formatDayMonth(item.plannedDate)} → ${formatDayMonth(planDate)}`}
                    </span>
                    <span className="text-[11px] text-ink-secondary">{item.reason}</span>
                  </span>
                </span>
              </label>
            );
          })}
          {draft.backupsUnlocked && pendingBackups.length > 0 ? (
            <div className="flex items-center gap-2">
              <SubmitButton>Confirm Backup activation</SubmitButton>
              <span className="text-[11px] text-ink-muted">Planned dates change only after confirmation.</span>
            </div>
          ) : null}
          <ErrorText state={state} />
        </form>
      )}
    </Group>
  );
}

function ExtraTaskForm({
  today,
  linkableSessions,
}: {
  today: string;
  linkableSessions: { id: number; title: string; goalTitle: string }[];
}) {
  const [state, action] = useActionState(logExtraTaskAction, EMPTY_FORM_STATE);
  const [mode, setMode] = useState<"session" | "oneoff">(linkableSessions.length > 0 ? "session" : "oneoff");
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok > 0) ref.current?.reset();
  }, [state.ok]);

  return (
    <details className="rounded border border-border-subtle bg-canvas/60 px-2 py-1.5">
      <summary className="cursor-pointer font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted">
        Done outside the plan
      </summary>
      <form ref={ref} action={action} className="mt-2 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-0.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Record as</span>
          <select
            name="mode"
            value={mode}
            onChange={(event) => setMode(event.target.value === "oneoff" ? "oneoff" : "session")}
            className={FIELD_CLASS}
          >
            <option value="session" disabled={linkableSessions.length === 0}>
              Link a Session
            </option>
            <option value="oneoff">One-off task</option>
          </select>
        </label>

        {mode === "session" ? (
          <label className="flex flex-col gap-0.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Session</span>
            <select name="sessionId" required defaultValue="" className={`${FIELD_CLASS} max-w-64`}>
              <option value="" disabled>
                Choose a Session
              </option>
              {linkableSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.goalTitle} — {session.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="flex flex-col gap-0.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Task</span>
            <input
              name="title"
              required
              maxLength={200}
              placeholder="What did you finish?"
              className={`${FIELD_CLASS} w-64`}
            />
          </label>
        )}

        <SubmitButton subtle>Log for {formatDayMonth(today)}</SubmitButton>
        <ErrorText state={state} />
      </form>
      <p className="mt-1 text-[11px] text-ink-muted">
        One-off tasks count toward weekday actuals and streak, not completion percentages.
      </p>
    </details>
  );
}
