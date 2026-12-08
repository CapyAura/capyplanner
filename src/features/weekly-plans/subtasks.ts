import type { Difficulty } from "../goals/schemas";

export interface SubtaskView {
  id: number;
  title: string;
  status: "open" | "completed";
  difficulty: Difficulty;
  subtasks: SubtaskView[];
}

interface SubtaskRow extends SubtaskView {
  parentSessionId: number | null;
}

/**
 * Children of each requested Session, in the order `rows` arrives (user order),
 * at any depth. A Session never appears inside its own list.
 */
export function subtasksOf(rows: SubtaskRow[], sessionIds: number[]): Map<number, SubtaskView[]> {
  const views = new Map<number, SubtaskView>(rows.map((row) => [row.id, row]));

  // Reverse + prepend keeps sibling order; attaching in place resolves any depth.
  for (const row of [...rows].reverse()) {
    const parent = row.parentSessionId === null ? undefined : views.get(row.parentSessionId);
    if (parent) parent.subtasks.unshift(viewOf(row));
  }

  const byParent = new Map<number, SubtaskView[]>();
  for (const id of sessionIds) {
    const view = views.get(id);
    if (view) byParent.set(id, view.subtasks);
  }
  return byParent;
}

/** The row without its parent link, which the plan view does not need. */
function viewOf({ id, title, status, difficulty, subtasks }: SubtaskRow): SubtaskView {
  return { id, title, status, difficulty, subtasks };
}
