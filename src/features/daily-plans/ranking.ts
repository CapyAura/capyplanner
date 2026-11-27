// Relative with an explicit extension so `node --test` can load this module
// directly, without the bundler that understands the `@/` alias.
import { formatDayMonth } from "../../lib/dates/calendar.ts";
import type { Difficulty } from "../goals/schemas.ts";

/** The fields SDD §3 ranks on, in priority order. */
export interface RankCandidate {
  sessionId: number;
  dueDate: string | null;
  difficulty: Difficulty;
  plannedDate: string;
  position: number;
}

export const PRIMARY_LIMIT = 3;
export const BACKUP_LIMIT = 3;

/** Harder work goes earlier in the day. */
export const DIFFICULTY_RANK: Record<Difficulty, number> = { hard: 0, medium: 1, easy: 2 };

/**
 * SDD §3 ranking: dated before undated (overdue first), then difficulty
 * (hard, medium, easy), then the currently confirmed planned date, then the
 * user's original list order. `sessionId` only makes full ties deterministic.
 */
export function compareCandidates(a: RankCandidate, b: RankCandidate): number {
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  const byDifficulty = DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty];
  if (byDifficulty !== 0) return byDifficulty;
  if (a.plannedDate !== b.plannedDate) return a.plannedDate < b.plannedDate ? -1 : 1;
  if (a.position !== b.position) return a.position - b.position;
  return a.sessionId - b.sessionId;
}

/** Same input always yields the same order. */
export function rankCandidates<T extends RankCandidate>(candidates: readonly T[]): T[] {
  return [...candidates].sort(compareCandidates);
}

/** Up to three Primary, then up to three Backup; a short list stays short. */
export function splitDraft<T>(ranked: readonly T[]): { primary: T[]; backups: T[] } {
  return {
    primary: ranked.slice(0, PRIMARY_LIMIT),
    backups: ranked.slice(PRIMARY_LIMIT, PRIMARY_LIMIT + BACKUP_LIMIT),
  };
}

/** A concise, application-generated reason — the rule that placed the Session. */
export function selectionReason(candidate: RankCandidate, today: string): string {
  if (candidate.dueDate !== null) {
    return candidate.dueDate < today
      ? `Overdue since ${formatDayMonth(candidate.dueDate)}`
      : `Due ${formatDayMonth(candidate.dueDate)}`;
  }
  if (candidate.difficulty === "hard") return "Hard task";
  return `Planned for ${formatDayMonth(candidate.plannedDate)}`;
}
