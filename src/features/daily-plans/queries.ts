import { loadDraftItems, loadLinkableSessions } from "./service";

export interface TomorrowItemView {
  itemId: number;
  sessionId: number;
  title: string;
  goalTitle: string;
  projectTitle: string;
  goalPriority: number;
  dueDate: string | null;
  role: "primary" | "backup";
  reason: string;
  /** Current confirmed Weekly Plan date; changes only after confirmation. */
  plannedDate: string;
  isAssigned: boolean;
  isComplete: boolean;
}

export interface TomorrowDraftView {
  planDate: string;
  status: "draft" | "confirmed";
  primary: TomorrowItemView[];
  backups: TomorrowItemView[];
  /** Backups unlock only when every Primary Session is complete. */
  backupsUnlocked: boolean;
}

/** The unconfirmed or confirmed draft for a day, or `null` before Plan Tomorrow. */
export async function loadTomorrowDraft(planDate: string): Promise<TomorrowDraftView | null> {
  const draft = await loadDraftItems(planDate);
  if (!draft) return null;

  const items: TomorrowItemView[] = draft.rows.map((row) => ({
    itemId: row.dailyPlanItemId,
    sessionId: row.sessionId,
    title: row.title,
    goalTitle: row.goalTitle,
    projectTitle: row.projectTitle,
    goalPriority: row.goalPriority,
    dueDate: row.dueDate,
    role: row.role === "backup" ? "backup" : "primary",
    reason: row.reason,
    plannedDate: row.plannedDate,
    isAssigned: row.assignedAt !== null,
    isComplete: row.sessionStatus === "completed",
  }));

  const primary = items.filter((item) => item.role === "primary");
  return {
    planDate,
    status: draft.status === "confirmed" ? "confirmed" : "draft",
    primary,
    backups: items.filter((item) => item.role === "backup"),
    backupsUnlocked: draft.status === "confirmed" && primary.every((item) => item.isComplete),
  };
}

export { loadLinkableSessions };
