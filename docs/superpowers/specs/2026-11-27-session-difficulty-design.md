# Session difficulty (replace Goal priority) — design

Date: 2026-11-27

## Intent

Plan Tomorrow ranks candidates by due date and then Goal priority. Goal priority
is a property of the *Goal*, so every Session under one Goal ties on that signal
and the app has nothing to separate a small task from a heavy one. The user
wants a per-Session difficulty — Easy / Medium / Hard, shown as three dots —
so the draft puts heavier work first and so CapyBot can explain why a Session
was picked.

Goal priority is removed rather than kept alongside: two ordering signals would
compete, and the user asked for it gone.

## Goals

- Each Session carries a difficulty: `easy`, `medium`, `hard`. Default `medium`
  for existing and new Sessions.
- Plan Tomorrow ranking becomes: due date (dated before undated, overdue first)
  → difficulty (hard, then medium, then easy) → current planned date →
  original list order → session id.
- The Session row shows the difficulty as three dots, in GOAL, the Weekly
  Board, and the Tomorrow panel.
- CapyBot can read difficulty in its payloads and set it through
  `edit_goal_tree` when the user says so.

## Non-goals

- Weighting statistics by difficulty. The mockup's caption suggests it; the
  request is ordering + labelling only. SDD statistics are unchanged.
- Inline difficulty editing inside the Weekly Board. Sessions are edited in
  GOAL, which already owns Session forms; a second editing surface is not
  worth the duplication. Adding it later is a display change, not a data change.
- Difficulty on Goals or Projects. It is a Session property.
- Notes. `sessions.notes` stays unused.

## Destructive change (approval required)

The migration drops `goals.priority` and its check constraint. **Every stored
Goal priority value is lost.** Nothing else changes: Goals keep title,
description, due date and position, and reordering keeps working (see below).
Sessions gain `difficulty`, defaulted to `medium` — no values to migrate.

## Data model

`drizzle/schema.ts`

```ts
sessions.difficulty = varchar("difficulty", { length: 8 }).notNull().default("medium")
check("sessions_difficulty_check", difficulty in ('easy','medium','hard'))
```

A string with a check, matching how `sessions.status` and
`weekly_plans.status` already work — no numeric mapping to decode in payloads
or UI.

`goals.priority` and `check("goals_priority_check", ...)` are removed.

Migration `drizzle/migrations/0003_*.sql`, hand-written in the existing style:

```sql
ALTER TABLE "sessions" ADD COLUMN "difficulty" varchar(8) NOT NULL DEFAULT 'medium';
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_difficulty_check"
  CHECK ("difficulty" in ('easy', 'medium', 'hard'));
ALTER TABLE "goals" DROP CONSTRAINT "goals_priority_check";
ALTER TABLE "goals" DROP COLUMN "priority";
```

## Application logic

- `src/features/goals/schemas.ts`: drop `priority`, `PRIORITIES`, `Priority`,
  `PRIORITY_LABELS`. Add `DIFFICULTIES = ["easy","medium","hard"]`,
  `Difficulty`, `DIFFICULTY_LABELS`, and
  `difficulty: z.enum(DIFFICULTIES).default("medium")` on `sessionInputSchema`.
- `src/features/goals/service.ts`: `createGoal` stops writing priority;
  `moveGoal` reorders across all Goals instead of inside a priority group
  (`where(eq(goals.priority, ...))` goes away); `createSession` writes
  difficulty; `updateSession` accepts it through `buildUpdate` (not a nullable
  key, so no `""` → `null`).
- `src/features/goals/actions.ts`: no `priority` form field; session actions
  parse difficulty from the form.
- `src/features/goals/queries.ts`: `GoalView` drops priority; tree ordered by
  `position, id`; `LinkableSession`/`goalPriority` replaced by `difficulty`.
- `src/features/daily-plans/ranking.ts`: `RankCandidate.goalPriority` →
  `difficulty`; compare via `DIFFICULTY_RANK = { hard: 0, medium: 1, easy: 2 }`.
  `selectionReason` keeps the due-date wording, returns `"Hard task"` when the
  difficulty rule placed the Session, otherwise `Planned for <day>`.
- `src/features/daily-plans/service.ts` / `queries.ts`: select
  `sessions.difficulty`; `loadLinkableSessions` orders by
  `sessions.position, sessions.id` (the Goal-priority term is gone).
- `src/features/weekly-plans/queries.ts`: `goalPriority` → `difficulty`;
  `loadCandidates` drops the Goal-priority ordering.

## UI

- New shared `src/features/goals/components/DifficultyDots.tsx` — the read-only
  dots plus a `DifficultyField` radio group (native radio inputs styled as
  dots, so it works without JS and posts with the form).
- `GoalBoard.tsx`: remove `PriorityBadge` and both priority selects; the Goal
  header shows no priority; `NewSessionForm` / `EditSessionForm` get
  `DifficultyField`; `SessionRow` shows `DifficultyDots`.
- `TomorrowPanel.tsx` and `WeeklyBoard.tsx`: the local `PriorityBadge` is
  replaced by `DifficultyDots`; the add-session option label drops `P{n} ·`.
- `src/app/plan/page.tsx`: drop the `P{goal.priority}` badge.

## CapyBot

- `tool-catalog.ts`: `edit_goal_tree` swaps the `priority` parameter for
  `difficulty` (enum, described in Vietnamese).
- `goal-edits.ts`: `create_session` / `update_session` accept
  `difficulty`; `create_goal` / `update_goal` lose `priority`.
- `tools.ts`: every payload's `priority` becomes `difficulty` (week plan items,
  tomorrow plan, goal tree, sessions); `create_goal` no longer passes priority.
- `system-prompt.ts` and `docs/CAPYBOT_SYSTEM_PROMPT.md`: drop the
  "create a Goal with a priority" rule; add that Session difficulty defaults to
  medium and CapyBot only sets another level when the user states it. The
  Weekly Plan review wording that mentions Goal priority becomes difficulty.

CapyBot still never ranks. It reads the app-computed draft and explains it.

## Docs

`docs/SDD.md` (§3 ranking, data table, included/acceptance lists),
`docs/DESIGN.md` (rows, draft display, GOAL editing), and
`docs/CAPYBOT_SYSTEM_PROMPT.md` are updated to match. The dated files under
`docs/superpowers/plans/` and `docs/superpowers/specs/` are historical records
and are left as written.

## Tests

- `ranking.test.ts`: difficulty tier (hard before medium before easy), then
  planned date, then list order; `selectionReason` returns `"Hard task"`.
- `schemas.test.ts`, `patch.test.ts`, `goal-edits.test.ts`: priority cases
  become difficulty cases.

`npm test` and `npm run typecheck` must pass.

## Decisions left to the builder

Nothing blocking. Exact dot styling, and whether the dots get a tooltip, follow
`docs/DESIGN.md` and the existing tone tokens.
