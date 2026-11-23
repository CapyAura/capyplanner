# GOAL Link Affordance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make GOAL Session titles and the small inline controls (`EDIT GOAL`, `RENAME`, `EDIT`) read as links by underlining them on hover, and record the Module→Project / concept→Session mapping in the design doc.

**Architecture:** Pure Tailwind class change in one client component, plus one documentation line. No schema, server action, route, or data change. Sessions keep their existing behavior: the checkbox toggles completion, the title is not clickable.

**Tech Stack:** Next.js App Router, React 19, Tailwind CSS 4 (`@theme` tokens in `src/app/globals.css`).

**Spec:** `docs/superpowers/specs/2026-11-23-goal-link-and-subtask-design.md`

## Global Constraints

- No database schema or migration change; `Goal → Project → Session` stays three levels.
- Sessions remain the only unit counted by Weekly Plans and statistics.
- No new navigation, routes, or click handlers on Session titles.
- Product UI copy is English.
- Use existing Tailwind tokens (`text-ink`, `text-ink-muted`); do not introduce new colors.

## Review Focus

- Hover styling must not change the checkbox hit area or toggle behavior — a user pressing the title still gets nothing, as designed.
- Completed Sessions already carry `line-through`; the hover underline must not visually conflict or make completion state ambiguous.
- Keyboard users get no hover: `Collapsible` labels and rows already have `:focus-visible` outlines from `globals.css`, so no extra work — verify no underline-only affordance is the sole cue.

---

### Task 1: Hover underline on Session rows and inline controls

**Files:**
- Modify: `src/features/goals/components/GoalBoard.tsx:233` (`Collapsible` summary text)
- Modify: `src/features/goals/components/GoalBoard.tsx:423-425` (Session title span)
- Test: `src/features/goals/components/GoalBoard.test.ts` (static assertion on the rendered class strings; no DOM test runner exists in this repo)
- Verify: `npm run typecheck`, `npm run build`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: nothing other tasks depend on.

- [ ] **Step 1: Write the failing test**

`src/features/goals/components/GoalBoard.test.ts` — assert the two class strings exist in the source, which is the checkable behavior this change owns:

```ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./GoalBoard.tsx", import.meta.url), "utf8");

test("Session title underlines on hover", () => {
  assert.match(source, /text-\[13px\] hover:underline/);
});

test("Collapsible label underlines on hover", () => {
  assert.match(source, /hover:text-ink hover:underline/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/features/goals/components/GoalBoard.test.ts`
Expected: FAIL — both assertions find no `hover:underline`.

- [ ] **Step 3: Add `hover:underline` to the two class strings**

In `Collapsible` (line ~233), the summary currently reads
`"...text-ink-muted hover:bg-canvas hover:text-ink"` — append `hover:underline` after `hover:text-ink`.

In `SessionRow` (line ~423), the title span currently reads

```tsx
<span className={`truncate text-[13px] ${isDone ? "text-ink-muted line-through" : "text-ink"}`}>
```

Change to append a hover underline (leave the checkbox `label` and its handlers untouched):

```tsx
<span className={`truncate text-[13px] hover:underline ${isDone ? "text-ink-muted line-through" : "text-ink"}`}>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/features/goals/components/GoalBoard.test.ts`
Expected: PASS — 2 tests.

- [ ] **Step 5: Typecheck and build**

Run: `npm run typecheck && npm run build`
Expected: both exit 0.

- [ ] **Step 6: Commit**

```bash
git add src/features/goals/components/GoalBoard.tsx src/features/goals/components/GoalBoard.test.ts
git commit -m "feat(goal): underline session rows and inline controls on hover"
```

---

### Task 2: Record the affordance and module mapping in DESIGN.md

**Files:**
- Modify: `docs/DESIGN.md:41` (§3 GOAL)

**Interfaces:**
- Consumes: nothing.
- Produces: nothing.

- [ ] **Step 1: Extend §3 GOAL**

After the existing §3 paragraph, add:

```markdown
Session titles and inline controls (`Edit goal`, `Rename`, `Edit`) read as links: they underline on hover. The underline is an affordance only — pressing the title does not navigate; completion is toggled by the checkbox.

A module of work maps onto the existing three levels: each Module is a **Project**, and each concept inside it is a **Session**. No extra nesting level exists, so Sessions remain the only unit counted in Weekly Plans and statistics.
```

- [ ] **Step 2: Commit**

```bash
git add docs/DESIGN.md
git commit -m "docs(design): note goal link affordance and module-to-project mapping"
```
