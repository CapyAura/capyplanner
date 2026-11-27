# Session difficulty (replace Goal priority) — implementation plan

> **For agentic workers:** This plan is executed task by task. Every task has a test
> command and a commit. Do not batch tasks into one commit. Steps use `- [ ]`
> checkboxes; keep them checked as you finish.

**Goal:** Give every Session an `easy | medium | hard` difficulty (default
`medium`), show it as three dots, and rank Plan Tomorrow candidates by it — while
removing Goal priority everywhere.

**Architecture:** One Drizzle migration adds `sessions.difficulty` (varchar +
check, the same shape as `sessions.status`) and drops `goals.priority` and its
check. Application logic owns the ranking; CapyBot only reads the payload and
writes difficulty through the existing validated use cases.

**Tech Stack:** Next.js App Router, TypeScript, Drizzle ORM + drizzle-kit,
PostgreSQL, Zod, `node:test`.

**Spec:** `docs/superpowers/specs/2026-11-27-session-difficulty-design.md`

---

## Global constraints

- `npm test` runs `node --test "src/**/*.test.ts"`. `npm run typecheck` runs
  `tsc --noEmit`.
- **`npm run typecheck` is a whole-project gate.** Removing Goal priority is
  cross-cutting, so `tsc` is expected to report errors in files owned by a later
  task while an earlier task is in flight. Run `tsc` at the end of Task 1 and
  again at the Final Gate. Do not jump ahead to "fix" errors outside the current
  task.
- **Do not run the app between Task 1 and Task 3.** Task 1 drops
  `goals.priority` in the database while the current code still selects it; the
  tree only comes back green when Task 3 lands.
- **Never add a `.default("medium")` to a schema used by an update path.**
  `updateSessionAction` and CapyBot's `update_session` must parse with a schema
  where an omitted `difficulty` stays `undefined`; otherwise every rename
  silently resets the Session to medium. This is the single highest-risk bug in
  the plan (see Review Focus).
- Keep the database credentials and the Vilao key server-side; do not commit
  `.env`. Do not expose the app beyond localhost.
- Product UI text is English; CapyBot prompts are Vietnamese.
- Commit per task, conventional messages, no co-author line.

## File map

| File | Change |
|---|---|
| `drizzle/schema.ts` | `sessions.difficulty` + check; drop `goals.priority` + check |
| `drizzle/migrations/0003_*.sql` + `meta/` | generated, reviewed by hand |
| `src/features/goals/schemas.ts` | remove priority types; add `DIFFICULTIES`, `Difficulty`, `DIFFICULTY_LABELS`, `sessionInputSchema.difficulty`, `sessionUpdateSchema` |
| `src/features/goals/schemas.test.ts` | priority cases → difficulty cases + reset-hazard test |
| `src/features/goals/service.ts` | `createGoal`, `moveGoal`, `createSession`, `updateSession` |
| `src/features/goals/actions.ts` | drop `priority` field; session actions parse difficulty |
| `src/features/goals/queries.ts` | `SessionView.difficulty`; `GoalView` no priority; tree order; delete `loadSessionOptions` |
| `src/features/goals/patch.test.ts` | illustrative priority literal → difficulty |
| `src/features/daily-plans/ranking.ts` | `RankCandidate.difficulty`, `DIFFICULTY_RANK`, `selectionReason` |
| `src/features/daily-plans/ranking.test.ts` | difficulty tier + reason |
| `src/features/daily-plans/service.ts` | select/write difficulty; drop priority ordering |
| `src/features/daily-plans/queries.ts` | `TomorrowItemView.difficulty` |
| `src/features/weekly-plans/queries.ts` | `goalPriority` → `difficulty`; drop ordering term |
| `src/features/goals/components/DifficultyDots.tsx` | **new** read-only dots + `DifficultyField` |
| `src/features/goals/components/GoalBoard.tsx` | remove priority UI; add difficulty UI |
| `src/app/plan/page.tsx` | drop `P{goal.priority}` badge |
| `src/features/daily-plans/components/TomorrowPanel.tsx` | `PriorityBadge` → `DifficultyDots` |
| `src/features/weekly-plans/components/WeeklyBoard.tsx` | same; option label drops `P{n} ·` |
| `src/features/capybot/goal-edits.ts` (+ test) | difficulty in create/update Session; no Goal priority |
| `src/features/capybot/tool-catalog.ts` | `difficulty` enum parameter |
| `src/features/capybot/tools.ts` | payloads, `ToolSession`, `create_goal` |
| `src/features/capybot/system-prompt.ts` | two priority rules, review wording |
| `docs/SDD.md`, `docs/DESIGN.md`, `docs/CAPYBOT_SYSTEM_PROMPT.md` | mirror the behavior |

## Review Focus — inputs the code has never seen

Each gets a test in the task that owns the behavior:

1. **Update omitting `difficulty`** — must stay `undefined` so an edit never
   resets it (Task 2 `schemas.test.ts`; Task 9 `goal-edits.test.ts`).
2. **Unknown difficulty string** (`"extreme"`, `""`) — rejected at the schema
   boundary, never reaches SQL (Task 2).
3. **Existing rows** created before the migration — read back as `medium`
   because the column default fills them (Task 1; verified by the migration).
4. **Duplicate-value tie-break** — two Sessions with the same due date and the
   same difficulty still order by planned date → position → session id
   (Task 4).
5. **`create_session` with no difficulty** — defaults to `medium` in CapyBot,
   while an update with no difficulty changes nothing (Task 9).

---

## Task 1 — Schema and migration

**Files:** `drizzle/schema.ts`, `drizzle/migrations/0003_*.sql`,
`drizzle/migrations/meta/_journal.json`, `drizzle/migrations/meta/0003_snapshot.json`

**Interfaces produced:** `sessions.difficulty` (varchar 8, not null, default
`'medium'`, check in `easy|medium|hard`); `goals.priority` and
`goals_priority_check` gone.

- [ ] In `drizzle/schema.ts`, delete `priority` from the `goals` table and its
  `(table) => [check("goals_priority_check", ...)]` third argument entirely (it
  is that table's only extra).
- [ ] In `drizzle/schema.ts`, add to `sessions` after `status`:

  ```ts
  difficulty: varchar("difficulty", { length: 8 }).notNull().default("medium"),
  ```

  and add to the sessions extras array:

  ```ts
  check("sessions_difficulty_check", sql`${table.difficulty} in ('easy', 'medium', 'hard')`),
  ```

  `sql` is already imported.

- [ ] Run `npm run db:generate`.
- [ ] Open the generated `drizzle/migrations/0003_*.sql` and check it contains,
  in a safe order, the equivalent of:

  ```sql
  ALTER TABLE "sessions" ADD COLUMN "difficulty" varchar(8) DEFAULT 'medium' NOT NULL;
  ALTER TABLE "sessions" ADD CONSTRAINT "sessions_difficulty_check"
    CHECK ("difficulty" in ('easy', 'medium', 'hard'));
  ALTER TABLE "goals" DROP CONSTRAINT "goals_priority_check";
  ALTER TABLE "goals" DROP COLUMN "priority";
  ```

  Fix the file by hand if drizzle-kit emits something different (missing
  constraint, wrong order). Keep the `--> statement-breakpoint` separators.
  Confirm `meta/_journal.json` gained `idx: 3` with the matching tag and that
  `meta/0003_snapshot.json` exists. **This migration is destructive: every
  stored Goal priority value is lost. The user approved this.**
- [ ] Run `npm run db:migrate` (PostgreSQL from `docker compose` must be up).
- [ ] Run `npm run typecheck`; expect errors only in the files listed in the
  file map for Tasks 2–8.
- [ ] Commit: `feat(db): add session difficulty and drop goal priority`

---

## Task 2 — Goal schemas: remove priority, add difficulty

**Files:** `src/features/goals/schemas.ts`, `src/features/goals/schemas.test.ts`

**Interfaces produced:**
`DIFFICULTIES: readonly ["easy","medium","hard"]`, `type Difficulty`,
`DIFFICULTY_LABELS: Record<Difficulty, string>`,
`sessionInputSchema.difficulty` (defaults `"medium"`),
`sessionUpdateSchema` (difficulty optional, **no default**).

- [ ] In `schemas.ts`, delete `priority` from `goalInputSchema`, and delete the
  `PRIORITIES`, `Priority`, and `PRIORITY_LABELS` exports.
- [ ] Add:

  ```ts
  export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
  export type Difficulty = (typeof DIFFICULTIES)[number];
  export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
  };
  ```

- [ ] Add `difficulty: z.enum(DIFFICULTIES).default("medium"),` to
  `sessionInputSchema`.
- [ ] Add a separate update schema — do not reuse the create schema's default:

  ```ts
  /** An update must not default difficulty, or a rename would reset it. */
  export const sessionUpdateSchema = z.object({
    title,
    dueDate,
    url: url.optional(),
    difficulty: z.enum(DIFFICULTIES).optional(),
  });
  ```

- [ ] Rewrite `schemas.test.ts`:
  - replace "accepts priority 1..3 and trims the title" with a Goal input test
    covering title/description/dueDate and title trimming;
  - replace "rejects an out-of-range priority" with
    `test("defaults a Session difficulty to medium and rejects an unknown one", ...)`
    asserting `sessionInputSchema.parse(...).difficulty === "medium"` and that
    `"extreme"` / `""` throw;
  - add
    `test("a Session update leaves an omitted difficulty undefined", ...)`
    asserting `sessionUpdateSchema.parse({ title: "x", dueDate: "" }).difficulty === undefined`
    and that `"hard"` passes;
  - keep the link, parent-id, and blank-title tests as they are.
- [ ] Run `npm test`. All tests pass.
- [ ] Commit: `feat(goals): validate session difficulty and drop goal priority input`

---

## Task 3 — Goal write path and queries

**Files:** `src/features/goals/service.ts`, `src/features/goals/actions.ts`,
`src/features/goals/queries.ts`, `src/features/goals/patch.test.ts`

**Interfaces produced:** `createGoal` takes no priority; `moveGoal` reorders
across all Goals; `createSession` writes difficulty; `updateSession` accepts
`difficulty`; `SessionView.difficulty: Difficulty`; `GoalView` has no
`priority`; `loadGoalTree()` orders by `position, id`; `loadSessionOptions`
deleted.

- [ ] `service.ts`:
  - `createGoal`: delete the `priority: input.priority` line.
  - `moveGoal`: delete the select of the Goal's priority and the
    `where(eq(goals.priority, goal.priority))`; select all Goals ordered by
    `goals.position, goals.id` and call `swapPositions` as before. Update the
    doc comment: Goals reorder as one list.
  - `createSession`: add `difficulty: input.difficulty` to the insert.
  - `updateSession`: no signature change needed — the patch type comes from the
    input shape; confirm `buildUpdate(patch, ["url", "dueDate"])` leaves
    difficulty out of the nullable keys (it is non-nullable, so `""` must not
    become `null`).
- [ ] `actions.ts`:
  - `readGoal`: drop `priority: formData.get("priority") ?? ""`.
  - `createSessionAction`: parse with `sessionInputSchema` (difficulty default
    applies when the form omits it).
  - `updateSessionAction`: parse with `sessionUpdateSchema` and read
    `difficulty: formData.get("difficulty") ?? undefined`.
- [ ] `queries.ts`:
  - `SessionView` gains `difficulty: Difficulty`; the session mapper and the
    recursive subtask mapping return it.
  - `GoalView` drops `priority`; `loadGoalTree` orders by
    `.orderBy(asc(goals.position), asc(goals.id))`; the goal mapper stops
    returning priority.
  - Delete `loadSessionOptions()` (it has no caller) and its now-unused types.
- [ ] `patch.test.ts`: replace the illustrative `{ priority: 1 }` literal with
  `{ difficulty: "hard" }`.
- [ ] Run `npm test`.
- [ ] Commit: `refactor(goals): order goals as one list and persist session difficulty`

---

## Task 4 — Ranking

**Files:** `src/features/daily-plans/ranking.ts`,
`src/features/daily-plans/ranking.test.ts`

**Interfaces produced:** `RankCandidate.difficulty: Difficulty`;
`DIFFICULTY_RANK = { hard: 0, medium: 1, easy: 2 }`; `selectionReason` returns
`"Hard task"` when the difficulty rule placed the Session.

- [ ] `ranking.ts`: replace `goalPriority: number` with `difficulty: Difficulty`
  (import the type), add the rank map, and insert the tier between due date and
  planned date:

  ```ts
  export const DIFFICULTY_RANK: Record<Difficulty, number> = { hard: 0, medium: 1, easy: 2 };
  ```

  ```ts
  if (a.dueDate !== b.dueDate) {
    if (a.dueDate === null) return 1;
    if (b.dueDate === null) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  const byDifficulty = DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty];
  if (byDifficulty !== 0) return byDifficulty;
  ```

  (keep the existing plannedDate → position → sessionId comparisons).

- [ ] `selectionReason`: replace the `goalPriority === 1` branch with
  `candidate.difficulty === "hard"` → `"Hard task"`; the final fallback stays
  `Planned for ${formatDayMonth(...)}`.
- [ ] `ranking.test.ts`:
  - `candidate()` helper defaults `difficulty: "medium"`.
  - rewrite the tie-break test as
    `"difficulty breaks due-date ties, then planned date, then list order"` with
    five undated candidates: `1 medium 11-18`, `2 hard 11-20`, `3 hard 11-18`,
    `4 easy 11-17`, `5 medium 11-18`, all `position: 0`; expect
    `[3, 2, 1, 5, 4]` (hard first, easy last even though it was planned earliest;
    same-difficulty ties fall to position then id).
  - keep the dated-before-undated, overdue-first, determinism, and split tests.
  - in the selection-reason test, replace the `"Highest Goal priority"` assertion
    with `"Hard task"` for a hard, undated candidate.
- [ ] Run `npm test`.
- [ ] Commit: `feat(plans): rank tomorrow candidates by session difficulty`

---

## Task 5 — Daily-plan service and queries

**Files:** `src/features/daily-plans/service.ts`, `src/features/daily-plans/queries.ts`

**Interfaces produced:** `TomorrowItemView.difficulty: Difficulty`;
`DraftCandidate` carries difficulty (it already extends `RankCandidate`, so add
nothing); `DraftRow` renames `goalPriority` → `difficulty`;
`loadLinkableSessions` orders by `position, id`.

- [ ] In `buildDraft`, select `difficulty: sessions.difficulty` instead of
  `goalPriority: goals.priority`; the Goal join can stay for `goalTitle`.
- [ ] Rename `DraftRow.goalPriority` → `difficulty` and update
  `loadDraftItems` and the `reason: selectionReason(candidate, today)` call.
- [ ] `loadLinkableSessions`: order by `asc(sessions.position), asc(sessions.id)`
  only; drop the Goal-priority term.
- [ ] `queries.ts`: `TomorrowItemView` maps `difficulty: item.difficulty`.
- [ ] Run `npm test`.
- [ ] Commit: `feat(plans): carry session difficulty into the tomorrow draft`

---

## Task 6 — Weekly-plan queries

**Files:** `src/features/weekly-plans/queries.ts`

**Interfaces produced:** `WeeklyPlanItemView.difficulty`,
`PlanCandidateView.difficulty`.

- [ ] Replace both `goalPriority: goals.priority` fields with
  `difficulty: sessions.difficulty`, and update the mapped object shapes.
- [ ] `loadCandidates`: drop `asc(goals.priority)` from the order; keep
  `asc(projects.position), asc(sessions.position), asc(sessions.id)`. If the Goal
  join becomes unused there, remove it.
- [ ] Run `npm test`.
- [ ] Commit: `refactor(weeks): expose session difficulty to the board`

---

## Task 7 — Difficulty UI

**Files:** new `src/features/goals/components/DifficultyDots.tsx`,
`src/features/goals/components/GoalBoard.tsx`, `src/app/plan/page.tsx`

**Interfaces produced:** `<DifficultyDots difficulty={...} />` (read-only),
`<DifficultyField defaultValue?={...} />` (radio group posting `difficulty`).

- [ ] Create `DifficultyDots.tsx` (`"use client"` not required for the read-only
  half, but `DifficultyField` uses no hooks either; keep it a plain module):

  ```tsx
  import { DIFFICULTIES, DIFFICULTY_LABELS, type Difficulty } from "../schemas";

  const FILLED: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

  /** Three dots; the count is the difficulty. */
  export function DifficultyDots({ difficulty }: { difficulty: Difficulty }) {
    return (
      <span
        className="inline-flex items-center gap-0.5"
        title={DIFFICULTY_LABELS[difficulty]}
        aria-label={`Difficulty: ${DIFFICULTY_LABELS[difficulty]}`}
      >
        {[1, 2, 3].map((step) => (
          <span
            key={step}
            aria-hidden
            className={`size-1.5 rounded-full ${step <= FILLED[difficulty] ? "bg-primary" : "bg-border-strong"}`}
          />
        ))}
      </span>
    );
  }

  export function DifficultyField({ defaultValue = "medium" }: { defaultValue?: Difficulty }) {
    return (
      <fieldset className="space-y-1">
        <legend className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">
          Difficulty
        </legend>
        <div className="flex items-center gap-1">
          {DIFFICULTIES.map((level) => (
            <label
              key={level}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-ink-secondary has-[:checked]:bg-sage-light has-[:checked]:text-secondary"
            >
              <input
                type="radio"
                name="difficulty"
                value={level}
                defaultChecked={level === defaultValue}
                className="sr-only"
              />
              <DifficultyDots difficulty={level} />
              {DIFFICULTY_LABELS[level]}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  ```

- [ ] `GoalBoard.tsx`:
  - drop the `PRIORITIES, PRIORITY_LABELS, type Priority` import and the
    `PriorityBadge` function;
  - import `DifficultyDots, DifficultyField`;
  - Goal header (lines ~128-129): remove the badge and the label span;
  - `NewGoalForm` and `EditGoalForm`: delete the Priority `<label>` blocks;
  - `NewSessionForm`: add `<DifficultyField />` before the submit button;
  - `EditSessionForm`: add `<DifficultyField defaultValue={session.difficulty} />`;
  - `SessionRow`: render `<DifficultyDots difficulty={session.difficulty} />`
    next to `<DueDate />`.
- [ ] `src/app/plan/page.tsx`: delete the `P{goal.priority}` span. If the
  `goal` binding becomes unused in that scope, remove it too.
- [ ] Run `npm test` and `npm run typecheck` (typecheck should now also flag
  Tasks 8–9 files only).
- [ ] Commit: `feat(ui): show session difficulty as three dots in GOAL`

---

## Task 8 — Difficulty in PLAN surfaces

**Files:** `src/features/daily-plans/components/TomorrowPanel.tsx`,
`src/features/weekly-plans/components/WeeklyBoard.tsx`

- [ ] In `TomorrowPanel.tsx`, delete the local `PriorityBadge`, add
  `import { DifficultyDots } from "@/features/goals/components/DifficultyDots";`,
  and use `<DifficultyDots difficulty={item.difficulty} />` at both call sites.
- [ ] In `WeeklyBoard.tsx`, delete the local `PriorityBadge`, add the same
  import, and render `<DifficultyDots difficulty={item.difficulty} />` where it
  was. In the add-session option (line ~406) drop only the
  `P{candidate.goalPriority} ·` prefix; keep
  `{candidate.goalTitle} / {candidate.projectTitle} — {candidate.title}`.
- [ ] Run `npm run typecheck`.
- [ ] Commit: `refactor(ui): replace goal priority badges with difficulty dots on PLAN`

---

## Task 9 — CapyBot

**Files:** `src/features/capybot/tool-catalog.ts`,
`src/features/capybot/goal-edits.ts`, `src/features/capybot/goal-edits.test.ts`,
`src/features/capybot/tools.ts`, `src/features/capybot/system-prompt.ts`

**Interfaces produced:** `edit_goal_tree` accepts `difficulty` on Session
actions and no `priority` anywhere; payload keys are `difficulty`.

- [ ] `tool-catalog.ts`: in `edit_goal_tree` parameters, delete `priority` and
  add:

  ```ts
  difficulty: {
    type: "string",
    enum: ["easy", "medium", "hard"],
    description: "Mức độ khó của Session; mặc định medium, chỉ đổi khi người dùng nói rõ",
  },
  ```

- [ ] `goal-edits.ts`:
  - `goalField` now has no priority; `create_goal` requires `title`,
    `description`, `dueDate` only. `update_goal` loses `priority`.
  - Introduce `const sessionUpdateField = sessionUpdateSchema.shape;` and use it
    for `update_session`'s `difficulty`. Keep `create_session` on
    `sessionInputSchema.shape` so an omitted difficulty defaults to `medium`.
  - `EDITABLE`: drop `"priority"` from `update_goal`, add `"difficulty"` to
    `update_session`. The "at least one field" check must treat an update's
    difficulty as provided only when the caller sent it (the update schema has
    no default, so this holds).
  - Update the header comment (lines 30-32) that explains `.optional()` is
    applied per action: it currently cites `priority` as the required
    `create_goal` field. Reword it to cite a field that still exists (`title`)
    and to say the Session update schema is separate so `difficulty` carries no
    default on the update path.
- [ ] `goal-edits.test.ts`: replace the priority assertions —
  - "create_goal needs a title" (drop the priority expectation and the
    `/priority/` regex);
  - "create_session defaults difficulty to medium and rejects an unknown one";
  - "update_session accepts difficulty alone" and
    "update_session with no difficulty leaves it undefined";
  - change the update_goal single-field case to use `dueDate` instead of
    `priority`;
  - keep the unknown-action and wrong-id-name tests.
- [ ] `tools.ts`:
  - `plannerContext`: `priority: item.goalPriority` → `difficulty: item.difficulty`
    for week-plan items and tomorrow primary; same in `get_week_plan`.
  - `toToolTree`: drop `priority: goal.priority`; add `difficulty` to
    `ToolSession` and to `toSession`.
  - `create_goal` call: remove `priority: edit.priority`.
  - `create_session` / `update_session` calls pass `difficulty` when defined
    (`createSession({ ..., difficulty: edit.difficulty })`; `updateSession` already
    spreads the rest).
- [ ] `system-prompt.ts`:
  - line 17: "Goal có ưu tiên do người dùng chọn; chỉ đổi khi người dùng yêu cầu
    rõ, và không tự bịa ưu tiên." → "Session có mức độ khó easy/medium/hard, mặc
    định là medium; chỉ đổi khi người dùng nói rõ, và không tự bịa mức khó."
  - line 36: replace the create-Goal priority rule with: "Session mới mặc định
    `difficulty` là `medium`; chỉ đặt easy hoặc hard khi người dùng nói rõ."
  - Week-Plan review list: "Session/Goal có vẻ chưa được ưu tiên phù hợp" →
    "Session có mức độ khó chưa hợp lý so với hạn chót".
- [ ] Run `npm test` and `npm run typecheck` (both must now pass).
- [ ] Commit: `feat(capybot): read and set session difficulty instead of goal priority`

---

## Task 10 — Docs

**Files:** `docs/SDD.md`, `docs/DESIGN.md`, `docs/CAPYBOT_SYSTEM_PROMPT.md`

- [ ] `docs/SDD.md`:
  - §1 Goal bullet: drop "with user-set priority 1 (highest), 2, or 3"; Session
    bullet: mention optional difficulty `easy | medium | hard`, default `medium`.
  - §3 ranking list: item 2 becomes "Session difficulty: `hard`, then `medium`,
    then `easy`."
  - §3 draft display: "Goal priority" → "difficulty".
  - §5 entity table: Goal row drops priority; Session row adds difficulty.
  - §7 Included: "Goal priority" → "Session difficulty".
  - §8 acceptance 2 and 6: no Goal priority; ranking order is due date →
    difficulty → planned date → list order.
- [ ] `docs/DESIGN.md`:
  - line 12: "Show optional due date and Goal priority where useful." → "Show
    the optional due date and the Session's difficulty (three dots) where
    useful."
  - Daily Plan bullet: `priority` → `difficulty`.
  - §3: drop "set each Goal's priority to 1 (highest), 2, or 3"; describe the
    three-dot Easy/Medium/Hard control in the Session forms.
- [ ] `docs/CAPYBOT_SYSTEM_PROMPT.md`: mirror the three `system-prompt.ts`
  changes verbatim (the file says the two must stay in step).
- [ ] Commit: `docs: describe session difficulty and the new ranking order`

---

## Final gate

- [ ] `npm test` — all green.
- [ ] `npm run typecheck` — clean.
- [ ] `grep -rn "goalPriority\|PRIORITY_LABELS\|goals_priority_check\|goals\.priority" src drizzle/schema.ts docs/SDD.md docs/DESIGN.md docs/CAPYBOT_SYSTEM_PROMPT.md`
  returns only historical files under `docs/superpowers/`.
- [ ] Manual pass (app running): GOAL shows no priority; New Session and Edit
  Session show the three-dot control defaulting to Medium and persist a change;
  Plan Tomorrow puts a Hard Session ahead of an Easy one with the same due date;
  CapyBot's goal tree shows `difficulty` and no `priority`.
- [ ] Report the migration as destructive in the summary to the user.
