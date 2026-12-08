"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/validation/form-state";
import {
  addPlanItemAction,
  createPlanAction,
  movePlanItemAction,
  removePlanItemAction,
} from "../actions";
import type { PlanCandidateView, WeeklyPlanItemView, WeeklyPlanView } from "../queries";
import type { SubtaskView } from "../subtasks";
import { formatDayMonth, weekDates, WEEKDAYS_SHORT } from "@/lib/dates/calendar";
import { toggleSessionAction } from "@/features/goals/actions";
import { DifficultyDots } from "@/features/goals/components/DifficultyDots";

const fieldClass =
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

interface WeeklyBoardProps {
  weekStart: string;
  today: string;
  plan: WeeklyPlanView | null;
  candidates: PlanCandidateView[];
}

/** All Days and Focus Day are two views of the same assignments. */
export function WeeklyBoard({ weekStart, today, plan, candidates }: WeeklyBoardProps) {
  const dates = weekDates(weekStart);
  const [mode, setMode] = useState<"all" | "focus">("all");
  const [focusDay, setFocusDay] = useState(dates.includes(today) ? today : weekStart);

  if (!plan) return <NoPlan weekStart={weekStart} />;

  const readOnly = plan.status === "closed";
  const completed = plan.items.filter((item) => item.status === "completed").length;
  const byDate = (date: string) => plan.items.filter((item) => item.plannedDate === date);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Weekly Board</h2>
          <p className="text-[12px] text-ink-muted">
            {completed} of {plan.items.length} sessions completed
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {readOnly ? (
            <span className="rounded-full bg-subtle px-2.5 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
              Closed · read-only
            </span>
          ) : (
            <ViewToggle mode={mode} onChange={setMode} />
          )}
        </div>
      </div>

      {readOnly ? (
        <p className="rounded border border-border-subtle bg-canvas px-3 py-2 text-[12px] text-ink-secondary">
          This week is closed. Its sessions, planned dates, and results stay as they were. Add unfinished work to
          the current week instead.
        </p>
      ) : null}

      {mode === "all" || readOnly ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {dates.map((date) => (
            <DayColumn
              key={date}
              date={date}
              dates={dates}
              today={today}
              items={byDate(date)}
              readOnly={readOnly}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-1">
            {dates.map((date) => (
              <button
                key={date}
                type="button"
                onClick={() => setFocusDay(date)}
                aria-pressed={date === focusDay}
                className={`rounded border px-1 py-1.5 font-mono text-[10px] ${
                  date === focusDay
                    ? "border-primary bg-primary text-white"
                    : date === today
                      ? "border-primary text-primary"
                      : "border-border-subtle text-ink-muted hover:bg-canvas"
                }`}
              >
                {WEEKDAYS_SHORT[dates.indexOf(date)]}
                <br />
                {formatDayMonth(date).split(" ")[0]}
              </button>
            ))}
          </div>
          <section className="rounded border border-border-subtle bg-canvas/60 p-2">
            <header className="mb-2 flex items-baseline justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">
                {formatDayMonth(focusDay)}
                {focusDay === today ? " · Today" : ""}
              </span>
              <button
                type="button"
                onClick={() => setMode("all")}
                className="text-[11px] text-ink-secondary underline-offset-2 hover:underline"
              >
                Show all days
              </button>
            </header>
            <div className="space-y-1.5">
              {byDate(focusDay).length === 0 ? (
                <p className="text-[12px] text-ink-muted">No sessions planned for this day.</p>
              ) : (
                byDate(focusDay).map((item) => (
                  <ItemRow key={item.itemId} item={item} dates={dates} readOnly={readOnly} />
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {readOnly ? null : (
        <AddSessionForm weekStart={weekStart} dates={dates} defaultDate={focusDay} candidates={candidates} />
      )}
    </div>
  );
}

function ViewToggle({ mode, onChange }: { mode: "all" | "focus"; onChange: (mode: "all" | "focus") => void }) {
  return (
    <div role="group" aria-label="Board view" className="flex overflow-hidden rounded border border-border-subtle">
      {(["all", "focus"] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => onChange(value)}
          aria-pressed={mode === value}
          className={`px-2.5 py-1 text-[12px] ${
            mode === value ? "bg-primary text-white" : "text-ink-secondary hover:bg-canvas"
          }`}
        >
          {value === "all" ? "All Days" : "Focus Day"}
        </button>
      ))}
    </div>
  );
}

function NoPlan({ weekStart }: { weekStart: string }) {
  const [state, formAction] = useActionState(createPlanAction, EMPTY_FORM_STATE);
  return (
    <div className="rounded-md border border-dashed border-border-strong bg-card px-4 py-8 text-center">
      <h2 className="text-[16px] font-semibold text-ink">No Weekly Plan for this week</h2>
      <p className="mx-auto mt-1 max-w-md text-[13px] text-ink-muted">
        Create the one official plan for {formatDayMonth(weekStart)} so sessions can be assigned to days.
      </p>
      <form action={formAction} className="mt-3 flex flex-col items-center gap-2">
        <input type="hidden" name="weekStart" value={weekStart} />
        <SubmitButton>Create Weekly Plan</SubmitButton>
        <ErrorText state={state} />
      </form>
    </div>
  );
}

function DayColumn({
  date,
  dates,
  today,
  items,
  readOnly,
}: {
  date: string;
  dates: string[];
  today: string;
  items: WeeklyPlanItemView[];
  readOnly: boolean;
}) {
  const completed = items.filter((item) => item.status === "completed").length;
  return (
    <section className="min-h-32 rounded border border-border-subtle bg-canvas/60 p-2">
      <header className="mb-2 flex items-baseline justify-between">
        <span
          className={`font-mono text-[10px] uppercase tracking-[0.05em] ${
            date === today ? "text-primary" : "text-ink-muted"
          }`}
        >
          {WEEKDAYS_SHORT[dates.indexOf(date)]} {formatDayMonth(date).split(" ")[0]}
        </span>
        <span className="font-mono text-[10px] text-ink-muted">
          {completed}/{items.length}
        </span>
      </header>
      <div className="space-y-1.5">
        {items.length === 0 ? (
          <p className="text-[11px] text-ink-muted">—</p>
        ) : (
          items.map((item) => <ItemRow key={item.itemId} item={item} dates={dates} readOnly={readOnly} />)
        )}
      </div>
    </section>
  );
}

function ItemRow({
  item,
  dates,
  readOnly,
}: {
  item: WeeklyPlanItemView;
  dates: string[];
  readOnly: boolean;
}) {
  const [pendingMove, setPendingMove] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [state, formAction] = useActionState(movePlanItemAction, EMPTY_FORM_STATE);
  const [removeState, removeAction] = useActionState(removePlanItemAction, EMPTY_FORM_STATE);
  const done = item.status === "completed";

  useEffect(() => {
    if (state.ok > 0) setPendingMove(null);
  }, [state.ok]);

  return (
    <div className="rounded border border-border-subtle bg-card px-2 py-1.5">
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
          {item.subtasks.length > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded((open) => !open)}
              aria-expanded={expanded}
              className={`flex w-full items-start gap-1 text-left text-[12px] leading-4 ${
                done ? "text-ink-muted line-through" : "text-ink hover:underline"
              }`}
            >
              <svg
                aria-hidden
                viewBox="0 0 12 12"
                className={`mt-1 size-2.5 shrink-0 text-ink-secondary ${expanded ? "rotate-90" : ""}`}
                fill="currentColor"
              >
                <path d="M3.5 1.5 9 6l-5.5 4.5z" />
              </svg>
              <span className="min-w-0 flex-1">{item.title}</span>
            </button>
          ) : (
            <p className={`text-[12px] leading-4 ${done ? "text-ink-muted line-through" : "text-ink"}`}>
              {item.title}
            </p>
          )}
          <p className="truncate font-mono text-[10px] text-ink-muted">
            {item.goalTitle} / {item.projectTitle}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <DifficultyDots difficulty={item.difficulty} />
            {item.dueDate ? (
              <span className="font-mono text-[10px] text-ink-muted">Due {formatDayMonth(item.dueDate)}</span>
            ) : null}
            {item.finalPlannedDate ? (
              <span className="font-mono text-[10px] text-ink-muted">
                Final {formatDayMonth(item.finalPlannedDate)}
              </span>
            ) : null}
            {item.dateChanges.length > 0 ? (
              <span className="font-mono text-[10px] text-ink-muted">moved {item.dateChanges.length}×</span>
            ) : null}
          </div>
        </div>
        {readOnly ? null : (
          <form action={removeAction}>
            <input type="hidden" name="itemId" value={item.itemId} />
            <button
              type="submit"
              aria-label={`Remove ${item.title} from this week`}
              title="Remove from this week"
              className="text-[11px] text-ink-muted hover:text-terracotta"
            >
              ✕
            </button>
          </form>
        )}
      </div>
      {expanded && item.subtasks.length > 0 ? (
        <ul className="mt-1.5 space-y-1 border-l border-border-subtle pl-3">
          {item.subtasks.map((subtask) => (
            <SubtaskRow key={subtask.id} subtask={subtask} />
          ))}
        </ul>
      ) : null}
      <ErrorText state={removeState} />

      {readOnly ? null : pendingMove ? (
        <form action={formAction} className="mt-1.5 rounded bg-canvas px-2 py-1.5">
          <input type="hidden" name="itemId" value={item.itemId} />
          <input type="hidden" name="toDate" value={pendingMove} />
          <p className="text-[11px] text-ink-secondary">
            Move “{item.title}” from {formatDayMonth(item.plannedDate)} to {formatDayMonth(pendingMove)}?
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <SubmitButton>Confirm move</SubmitButton>
            <button
              type="button"
              onClick={() => setPendingMove(null)}
              className="rounded border border-border-subtle px-2 py-1 text-[11px] text-ink-secondary hover:bg-card"
            >
              Cancel
            </button>
          </div>
          <ErrorText state={state} />
        </form>
      ) : (
        <select
          aria-label={`Move ${item.title} to another day`}
          value=""
          onChange={(event) => {
            if (event.target.value) setPendingMove(event.target.value);
          }}
          className="mt-1 w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-[10px] text-ink-muted hover:border-border-subtle hover:bg-canvas"
        >
          <option value="">Move to…</option>
          {dates
            .filter((date) => date !== item.plannedDate)
            .map((date) => (
              <option key={date} value={date}>
                {formatDayMonth(date)}
              </option>
            ))}
        </select>
      )}
    </div>
  );
}

function SubtaskRow({ subtask }: { subtask: SubtaskView }) {
  const done = subtask.status === "completed";
  return (
    <li>
      <div className="flex items-start gap-1.5">
        <span
          aria-hidden
          className={`mt-px w-2 shrink-0 text-center text-[11px] ${
            done ? "text-secondary" : "text-border-strong"
          }`}
        >
          {done ? "✓" : "·"}
        </span>
        <p className={`text-[11px] leading-4 ${done ? "text-ink-muted line-through" : "text-ink-secondary"}`}>
          {subtask.title}
          <span className="sr-only">{done ? " (completed)" : " (open)"}</span>
        </p>
      </div>
      {subtask.subtasks.length > 0 ? (
        <ul className="mt-1 space-y-1 border-l border-border-subtle pl-3">
          {subtask.subtasks.map((nested) => (
            <SubtaskRow key={nested.id} subtask={nested} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function AddSessionForm({
  weekStart,
  dates,
  defaultDate,
  candidates,
}: {
  weekStart: string;
  dates: string[];
  defaultDate: string;
  candidates: PlanCandidateView[];
}) {
  const [state, formAction] = useActionState(addPlanItemAction, EMPTY_FORM_STATE);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok > 0) ref.current?.reset();
  }, [state.ok]);

  if (candidates.length === 0) {
    return (
      <p className="rounded border border-dashed border-border-subtle px-3 py-2 text-[12px] text-ink-muted">
        Every open Session is already in this week. Add more Sessions in GOAL.
      </p>
    );
  }

  return (
    <form
      ref={ref}
      action={formAction}
      className="flex flex-wrap items-end gap-2 rounded border border-border-subtle bg-canvas/60 p-2"
    >
      <input type="hidden" name="weekStart" value={weekStart} />
      <label className="flex flex-col gap-0.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Session</span>
        <select name="sessionId" required defaultValue="" className={`${fieldClass} max-w-64`}>
          <option value="" disabled>
            Choose a Session
          </option>
          {candidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.goalTitle} / {candidate.projectTitle} — {candidate.title}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-0.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">Day</span>
        <select name="plannedDate" defaultValue={defaultDate} className={fieldClass}>
          {dates.map((date) => (
            <option key={date} value={date}>
              {formatDayMonth(date)}
            </option>
          ))}
        </select>
      </label>
      <SubmitButton subtle>Add to week</SubmitButton>
      <ErrorText state={state} />
    </form>
  );
}
