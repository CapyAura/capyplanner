# 2026-11-23 — GOAL: Session links and Subtasks

> Superseded the earlier version of this file, which recorded "Module = Project, concept = Session, no schema change" and rejected a fourth level. The user reversed that: a Session must be able to contain Subtasks, and the link artwork in the screenshot was a real stored link, not a bare hover affordance.

## Intent

1. Session rows and the small controls (`EDIT GOAL`, `RENAME`, `EDIT`) read as links — underline on hover. That part is in place.
2. A Session may contain Subtasks, and those may contain their own. The screenshot showed `M1` with many nested concepts and no way to open them.
3. A Session may carry an external link. Pressing its title opens that link in a new tab. The link must be entered somewhere in the UI — it was previously unreachable.
4. Every checklist item counts: "Tính chứ, chỉ cần là checklist là tính thôi." A Subtask is not a decorative sub-item.

## Decision

**A Subtask is an ordinary `sessions` row with a nullable `parent_session_id`.** No new entity, no new table, no new counting rule.

Why this and not a `session_subtasks` table:

- Weekly Plan membership, candidate ranking, week close/freeze, STATS, and CapyBot tools all key off `sessions.id`. Reusing the row means a Subtask lands in plans, weekday rate, and streak with **zero** changes anywhere else.
- The user's own answer settled the statistics question: any checklist counts. A parallel table would have required defining its own statistics semantics for no benefit.
- Nesting depth is not limited ("không quan trọng cấp bậc"), and each checklist item counts on its own because one task can hold many.

Constraint: the parent is set at creation and never reparented, so the tree cannot cycle. A DB `check` additionally rejects self-parenting.

Link security: only `http`/`https` are storable (`z.url({ protocol: /^https?$/ })`), so a pasted `javascript:` or `file:` URL can never be rendered into an `href`.

## Changes

1. `drizzle/schema.ts` — `sessions.parent_session_id` (self-FK, cascade), `sessions.url`, an index on the parent, and a no-self-parent check. Additive migration only.
2. `src/features/goals/schemas.ts` — `parentSessionId` (optional id) and `url` (empty or http/https).
3. `src/features/goals/service.ts` — `createSession` resolves and stores the parent (same Project enforced); `updateSession` stores the link; `deleteSession` guards the **whole subtree** against closed-week membership before cascading.
4. `src/features/goals/queries.ts` — `SessionView.url` and `SessionView.subtasks`; one reverse pass builds the tree without a depth cap; Goal and Project totals include every descendant.
5. `src/features/goals/actions.ts` — form actions carry `parentSessionId` and `url`; a rejected parent surfaces as form error text instead of an unhandled rejection.
6. `src/features/goals/components/GoalBoard.tsx` — title is an `<a target="_blank" rel="noopener noreferrer">` when a link exists, a plain span otherwise; the checkbox stays independent of the title; `Add subtask` per row; Subtasks render recursively, indented.
7. Docs: `docs/DESIGN.md` §3, `docs/SDD.md` §1, `CLAUDE.md` "Decisions to preserve".

## Considered and rejected

- Separate `session_subtasks` table — doubles the statistics surface for nothing; a Session row already means "checklist item that counts".
- Reparenting / drag-to-nest — dependency management stays out of the MVP.
- Capping nesting depth — the user explicitly ruled it out.
- Multi-line "paste many titles at once" entry — still skipped. Add it if typing Subtasks one by one becomes the real friction.

## Left to the builder

Nothing open.
