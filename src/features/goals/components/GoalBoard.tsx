"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import {
  createGoalAction,
  createProjectAction,
  createSessionAction,
  deleteGoalAction,
  deleteProjectAction,
  deleteSessionAction,
  moveGoalAction,
  toggleSessionAction,
  updateGoalAction,
  updateProjectAction,
  updateSessionAction,
} from "../actions";
import { EMPTY_FORM_STATE, type FormState } from "@/lib/validation/form-state";
import { DifficultyDots, DifficultyField } from "./DifficultyDots";
import type { GoalView, ProjectView, SessionView } from "../queries";

const fieldClass =
  "w-full rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-[13px] text-ink placeholder:text-ink-muted focus:bg-card";
const labelClass = "font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted";

function SubmitButton({ children, className }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={
        className ??
        "rounded bg-primary px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-60"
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

function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok > 0) ref.current?.reset();
  }, [state.ok]);
  return ref;
}

function DueDate({ date }: { date: string | null }) {
  if (!date) return null;
  return (
    <span className="font-mono text-[10px] text-ink-muted">
      Due {new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" })}
    </span>
  );
}

/** A title that opens its external link in a new tab when one is set. */
function TitleLink({ title, url, className }: { title: string; url: string | null; className: string }) {
  if (!url) return <span className={className}>{title}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className} title={url}>
      {title}
    </a>
  );
}

interface GoalBoardProps {
  goals: GoalView[];
}

export function GoalBoard({ goals }: GoalBoardProps) {
  return (
    <div className="space-y-3">
      <NewGoalForm />
      {goals.length === 0 ? (
        <p className="rounded-md border border-dashed border-border-strong bg-card px-4 py-8 text-center text-[13px] text-ink-muted">
          No goals yet. Add one to start a Goal → Project → Session tree.
        </p>
      ) : (
        goals.map((goal, index) => (
          <GoalGroup
            key={goal.id}
            goal={goal}
            isFirst={index === 0}
            isLast={index === goals.length - 1}
          />
        ))
      )}
    </div>
  );
}

function GoalGroup({ goal, isFirst, isLast }: { goal: GoalView; isFirst: boolean; isLast: boolean }) {
  return (
    <details open className="group overflow-hidden rounded-md border border-border-subtle bg-card shadow-level-2">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-4 py-3 hover:bg-canvas/70">
        <span aria-hidden className="text-ink-muted transition-transform group-open:rotate-90">
          ▸
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-[16px] font-semibold text-ink">{goal.title}</h2>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-3">
            <DueDate date={goal.dueDate} />
            <span className="font-mono text-[10px] text-secondary">
              {goal.completedCount}/{goal.sessionCount} sessions completed
            </span>
          </div>
          {goal.description ? (
            <p className="mt-1 max-w-2xl text-[13px] text-ink-secondary">{goal.description}</p>
          ) : null}
        </div>
      </summary>

      <div className="space-y-3 border-t border-border-subtle px-4 py-3">
        <div className="flex flex-wrap items-start gap-3">
          <EditGoalForm goal={goal} />
          <div className="flex items-center gap-1">
            <IconAction action={moveGoalAction} id={goal.id} name="direction" value="up" label="Move goal up" disabled={isFirst}>
              ↑
            </IconAction>
            <IconAction action={moveGoalAction} id={goal.id} name="direction" value="down" label="Move goal down" disabled={isLast}>
              ↓
            </IconAction>
            <DeleteAction action={deleteGoalAction} id={goal.id} label="Delete goal" confirmText={`Delete "${goal.title}" with its projects and sessions?`} />
          </div>
        </div>
        {goal.projects.map((project) => (
          <ProjectGroup key={project.id} project={project} />
        ))}
        <NewProjectForm goalId={goal.id} />
      </div>
    </details>
  );
}

function IconAction({
  action,
  id,
  name,
  value,
  label,
  disabled,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  id: number;
  name: string;
  value: string;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name={name} value={value} />
      <button
        type="submit"
        disabled={disabled}
        aria-label={label}
        title={label}
        className="flex size-7 items-center justify-center rounded border border-transparent text-[13px] text-ink-muted hover:border-border-subtle hover:bg-canvas hover:text-ink disabled:opacity-30"
      >
        {children}
      </button>
    </form>
  );
}

function DeleteAction({
  action,
  id,
  label,
  confirmText,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  id: number;
  label: string;
  confirmText: string;
}) {
  const [state, formAction] = useActionState(action, EMPTY_FORM_STATE);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(confirmText)) event.preventDefault();
      }}
      className="flex items-center gap-2"
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        aria-label={label}
        title={label}
        className="flex size-7 items-center justify-center rounded border border-transparent text-[13px] text-ink-muted hover:border-border-subtle hover:bg-canvas hover:text-terracotta"
      >
        ✕
      </button>
      <ErrorText state={state} />
    </form>
  );
}

function Collapsible({
  label,
  children,
  closeOn,
}: {
  label: string;
  children: React.ReactNode;
  /** A save counter; when it advances past zero the section closes. */
  closeOn?: number;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (closeOn) ref.current?.removeAttribute("open");
  }, [closeOn]);
  return (
    <details ref={ref} className="group/edit">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted hover:bg-canvas hover:text-ink">
        <span aria-hidden className="transition-transform group-open/edit:rotate-90">▸</span>
        <span className="hover:underline">{label}</span>
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

function NewGoalForm() {
  const [state, formAction] = useActionState(createGoalAction, EMPTY_FORM_STATE);
  const [open, setOpen] = useState(false);
  const ref = useResetOnSuccess(state);

  useEffect(() => {
    if (state.ok > 0) setOpen(false);
  }, [state.ok]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded bg-primary px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-primary-hover"
      >
        + New Goal
      </button>
    );
  }

  return (
    <form ref={ref} action={formAction} className="space-y-3 rounded-md border border-border-subtle bg-card p-4 shadow-level-2">
      <h2 className="text-[15px] font-semibold text-ink">New goal</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-1 md:col-span-2">
          <span className={labelClass}>Title</span>
          <input name="title" className={fieldClass} required maxLength={200} autoFocus />
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Due date (optional)</span>
          <input type="date" name="dueDate" className={fieldClass} />
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className={labelClass}>Description (optional)</span>
          <textarea name="description" rows={2} maxLength={2000} className={fieldClass} />
        </label>
      </div>
      <ErrorText state={state} />
      <div className="flex items-center gap-2">
        <SubmitButton>Save goal</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="rounded px-3 py-1.5 text-[12px] text-ink-secondary hover:bg-canvas">
          Cancel
        </button>
      </div>
    </form>
  );
}

function EditGoalForm({ goal }: { goal: GoalView }) {
  const [state, formAction] = useActionState(updateGoalAction, EMPTY_FORM_STATE);

  return (
    <Collapsible label="Edit goal" closeOn={state.ok}>
      <form key={state.ok} action={formAction} className="grid gap-2 md:grid-cols-2">
        <input type="hidden" name="id" value={goal.id} />
        <label className="space-y-1 md:col-span-2">
          <span className={labelClass}>Title</span>
          <input name="title" defaultValue={goal.title} className={fieldClass} required maxLength={200} />
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Due date</span>
          <input type="date" name="dueDate" defaultValue={goal.dueDate ?? ""} className={fieldClass} />
        </label>
        <label className="space-y-1 md:col-span-2">
          <span className={labelClass}>Description</span>
          <textarea name="description" defaultValue={goal.description ?? ""} rows={2} maxLength={2000} className={fieldClass} />
        </label>
        <div className="flex items-center gap-2 md:col-span-2">
          <SubmitButton>Save changes</SubmitButton>
          <ErrorText state={state} />
        </div>
      </form>
    </Collapsible>
  );
}

function ProjectGroup({ project }: { project: ProjectView }) {
  return (
    <details open className="group/project rounded bg-canvas p-3">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2">
        <span aria-hidden className="text-ink-muted transition-transform group-open/project:rotate-90">▸</span>
        <span aria-hidden className="size-2.5 rounded-full bg-secondary" />
        <TitleLink title={project.title} url={project.url} className="min-w-0 flex-1 truncate text-[14px] font-semibold text-ink hover:underline" />
        <span className="rounded bg-sage-light px-2 py-0.5 font-mono text-[10px] font-semibold text-secondary">
          {project.completedCount}/{project.sessionCount} completed
        </span>
      </summary>

      {project.description ? (
        <p className="mt-2 pl-4 text-[12px] text-ink-secondary">{project.description}</p>
      ) : null}

      <div className="mt-2 space-y-2 pl-4">
        <div className="flex flex-wrap items-start gap-2">
          <EditProjectForm project={project} />
          <DeleteAction
            action={deleteProjectAction}
            id={project.id}
            label="Delete project"
            confirmText={`Delete "${project.title}" with its sessions?`}
          />
        </div>

        {project.sessions.length === 0 ? (
          <p className="text-[12px] text-ink-muted">No sessions to show here.</p>
        ) : (
          <ul className="space-y-1">
            {project.sessions.map((session) => (
              <SessionRow key={session.id} session={session} project={project} />
            ))}
          </ul>
        )}

        {project.archivedSessions.length > 0 ? (
          <details className="group/done">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted hover:text-ink">
              <span aria-hidden className="transition-transform group-open/done:rotate-90">▸</span>
              <span className="hover:underline">Completed ({project.archivedSessions.length})</span>
            </summary>
            <ul className="mt-1 space-y-1 opacity-70">
              {project.archivedSessions.map((session) => (
                <SessionRow key={session.id} session={session} project={project} />
              ))}
            </ul>
          </details>
        ) : null}

        <NewSessionForm projectId={project.id} />
      </div>
    </details>
  );
}

function EditProjectForm({ project }: { project: ProjectView }) {
  const [state, formAction] = useActionState(updateProjectAction, EMPTY_FORM_STATE);

  return (
    <Collapsible label="Rename" closeOn={state.ok}>
      <form key={state.ok} action={formAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={project.id} />
        <label className="min-w-48 space-y-1">
          <span className={labelClass}>Project title</span>
          <input name="title" defaultValue={project.title} className={fieldClass} required maxLength={200} />
        </label>
        <label className="min-w-56 space-y-1">
          <span className={labelClass}>Link (optional)</span>
          <input type="url" name="url" defaultValue={project.url ?? ""} placeholder="https://" className={fieldClass} maxLength={2000} />
        </label>
        <label className="min-w-56 flex-1 space-y-1">
          <span className={labelClass}>Description (optional)</span>
          <textarea name="description" defaultValue={project.description ?? ""} rows={2} maxLength={2000} className={fieldClass} />
        </label>
        <SubmitButton className="rounded bg-primary px-3 py-1.5 text-[12px] font-medium text-white hover:bg-primary-hover">
          Save
        </SubmitButton>
        <ErrorText state={state} />
      </form>
    </Collapsible>
  );
}

function SessionRow({ session, project }: { session: SessionView; project: ProjectView }) {
  const [pending, startTransition] = useTransition();
  const isDone = session.status === "completed";
  const titleClass = `truncate text-[13px] ${isDone ? "text-ink-muted line-through" : "text-ink hover:underline"}`;

  return (
    <li className="group flex flex-wrap items-center gap-2 rounded border border-transparent bg-card/60 px-2 py-1.5 hover:border-border-subtle hover:bg-card">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <input
          type="checkbox"
          checked={isDone}
          disabled={pending}
          aria-label={`Mark "${session.title}" in ${project.title} as ${isDone ? "open" : "completed"}`}
          onChange={(event) => {
            const completed = event.currentTarget.checked;
            const formData = new FormData();
            formData.set("id", String(session.id));
            formData.set("completed", String(completed));
            startTransition(() => {
              void toggleSessionAction(formData);
            });
          }}
          className="size-4 shrink-0 cursor-pointer accent-secondary"
        />
        <TitleLink title={session.title} url={session.url} className={titleClass} />
        <DifficultyDots difficulty={session.difficulty} />
      </div>
      <DueDate date={session.dueDate} />
      {isDone ? (
        <span className="font-mono text-[10px] font-medium text-secondary">Done</span>
      ) : null}
      <div className="flex items-center gap-1 opacity-60 transition-opacity group-hover:opacity-100">
        <EditSessionForm session={session} />
        <Collapsible label="Add subtask">
          <NewSessionForm projectId={project.id} parentSessionId={session.id} label="New subtask" submitLabel="Add subtask" />
        </Collapsible>
        <DeleteAction action={deleteSessionAction} id={session.id} label="Delete session" confirmText={`Delete session "${session.title}" with its subtasks?`} />
      </div>

      {session.subtasks.length > 0 ? (
        <ul className="mt-1 w-full space-y-1 border-l border-border-subtle pl-3">
          {session.subtasks.map((subtask) => (
            <SessionRow key={subtask.id} session={subtask} project={project} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function EditSessionForm({ session }: { session: SessionView }) {
  const [state, formAction] = useActionState(updateSessionAction, EMPTY_FORM_STATE);

  return (
    <Collapsible label="Edit" closeOn={state.ok}>
      <form key={state.ok} action={formAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="id" value={session.id} />
        <label className="space-y-1">
          <span className={labelClass}>Session title</span>
          <input name="title" defaultValue={session.title} className={fieldClass} required maxLength={200} />
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Due date</span>
          <input type="date" name="dueDate" defaultValue={session.dueDate ?? ""} className={fieldClass} />
        </label>
        <label className="min-w-56 space-y-1">
          <span className={labelClass}>Link (optional)</span>
          <input type="url" name="url" defaultValue={session.url ?? ""} placeholder="https://" className={fieldClass} maxLength={2000} />
        </label>
        <DifficultyField defaultValue={session.difficulty} />
        <SubmitButton className="rounded bg-primary px-3 py-1.5 text-[12px] font-medium text-white hover:bg-primary-hover">
          Save
        </SubmitButton>
        <ErrorText state={state} />
      </form>
    </Collapsible>
  );
}

function NewProjectForm({ goalId }: { goalId: number }) {
  const [state, formAction] = useActionState(createProjectAction, EMPTY_FORM_STATE);
  const ref = useResetOnSuccess(state);

  return (
    <form ref={ref} action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="goalId" value={goalId} />
      <label className="min-w-56 flex-1 space-y-1">
        <span className={labelClass}>New project</span>
        <input name="title" className={fieldClass} placeholder="Project title" required maxLength={200} />
      </label>
      <label className="min-w-56 flex-1 space-y-1">
        <span className={labelClass}>Description (optional)</span>
        <textarea name="description" rows={1} maxLength={2000} className={fieldClass} />
      </label>
      <label className="min-w-56 space-y-1">
        <span className={labelClass}>Link (optional)</span>
        <input type="url" name="url" placeholder="https://" className={fieldClass} maxLength={2000} />
      </label>
      <SubmitButton className="rounded border border-border-strong bg-card px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-canvas">
        Add project
      </SubmitButton>
      <ErrorText state={state} />
    </form>
  );
}

function NewSessionForm({
  projectId,
  parentSessionId,
  label = "New session",
  submitLabel = "Add session",
}: {
  projectId: number;
  parentSessionId?: number;
  label?: string;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(createSessionAction, EMPTY_FORM_STATE);
  const ref = useResetOnSuccess(state);

  return (
    <form ref={ref} action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="projectId" value={projectId} />
      {parentSessionId === undefined ? null : <input type="hidden" name="parentSessionId" value={parentSessionId} />}
      <label className="min-w-48 flex-1 space-y-1">
        <span className={labelClass}>{label}</span>
        <input name="title" className={fieldClass} placeholder="Session title" required maxLength={200} />
      </label>
      <label className="space-y-1">
        <span className={labelClass}>Due date</span>
        <input type="date" name="dueDate" className={fieldClass} />
      </label>
      <label className="min-w-56 space-y-1">
        <span className={labelClass}>Link (optional)</span>
        <input type="url" name="url" placeholder="https://" className={fieldClass} maxLength={2000} />
      </label>
      <DifficultyField />
      <SubmitButton className="rounded border border-border-strong bg-card px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-canvas">
        {submitLabel}
      </SubmitButton>
      <ErrorText state={state} />
    </form>
  );
}
