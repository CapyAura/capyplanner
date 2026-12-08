import { localDateOf } from "../../lib/dates/calendar.ts";

interface ArchivedCandidate {
  status: "open" | "completed";
  completedAt: string | null;
}

/**
 * A Session ticked in an earlier week drops out of GOAL once its week is over.
 * A completion in the current week stays visible so a mis-click can be undone.
 */
export function isArchived(session: ArchivedCandidate, weekStart: string): boolean {
  if (session.status !== "completed") return false;
  if (!session.completedAt) return true;
  return localDateOf(new Date(session.completedAt)) < weekStart;
}

/**
 * Splits a tree into what the board shows and what the Completed list holds.
 * A ticked parent that still holds an open Subtask stays in `visible` as its
 * container, so the open work is never orphaned.
 */
export function partitionArchived<T extends ArchivedCandidate & { subtasks: T[] }>(
  sessions: T[],
  weekStart: string,
): { visible: T[]; archived: T[] } {
  const visible: T[] = [];
  const archived: T[] = [];

  for (const session of sessions) {
    const split = partitionArchived(session.subtasks, weekStart);
    if (isArchived(session, weekStart) && split.visible.length === 0) {
      archived.push({ ...session, subtasks: split.archived });
      continue;
    }
    visible.push({ ...session, subtasks: split.visible });
    archived.push(...split.archived);
  }

  return { visible, archived };
}
