# CapyBot GOAL Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let CapyBot read the Goal tree and create/edit Goals, Projects, Sessions, and Subtasks through one action-dispatched write tool, without ever deleting.

**Architecture:** A read tool returns the same tree the GOAL page renders, with ids at every level. A single write tool takes a flat argument object plus a required `action`; a pure `parseGoalEdit` function validates the per-action required fields and returns a discriminated union, which the dispatcher routes to the existing `goals/service.ts` functions. The three update services change from full replacement to patch semantics so an unmentioned field survives.

**Tech Stack:** Next.js 16 App Router, TypeScript 5.9, Zod 4, Drizzle ORM + PostgreSQL, `node:test` + `node:assert/strict` (no DOM runner — component tests read source text).

**Spec:** `docs/superpowers/specs/2026-11-25-capybot-goal-editing-design.md`

## Global Constraints

- Product UI is English; CapyBot conversation and its tool results/errors are Vietnamese.
- No deletion through CapyBot — `delete_goal`, `delete_project`, `delete_session`, and `delete_project` must never appear in the tool catalog.
- A Subtask is an ordinary Session: it nests under `parentSessionId` at unlimited depth and is never reparented.
- The Session has one shared completion state; this feature never writes `status` or `completed_at`.
- `Asia/Ho_Chi_Minh` is the calendar default; elapsed weeks close before any read or write.
- Every write goes through the same service functions the forms use. Never claim a write succeeded before the service confirms it.
- Never create a duplicate Session.
- Keep tests in `node:test`; `npm test` = `node --test "src/**/*.test.ts"`.
- Commit per module, never add a `Co-Authored-By` trailer, never push without an explicit request.

## Review Focus

1. **A partial update that blanks an unmentioned field** — "đổi priority Goal X lên 1" must leave the description and due date exactly as they were.
2. **An id taken from a different entity type** — a `projectId` passed as `goalId` must fail with a readable error, not write to the wrong row.
3. **A `create_session` into a Project that already has that title** — must refuse rather than create the duplicate.
4. **A link that is not http(s)** — must be rejected at the tool boundary, same as the forms, so it cannot reach an `href`.
5. **A write attempted with the switch off** — must return the "quyền ghi" error and change nothing. This is the existing guard in `runTool`, which `isWriteTool("edit_goal_tree")` puts on the same path as the five plan writes; Task 5's classification test is what keeps it there, and Task 8's `allowWrites` check is where the reply text gets seen.

---

### Task 1: Patch semantics for Goal, Project, and Session updates

**Files:**
- Create: `src/features/goals/patch.ts` — the two pure helpers this plan adds
- Create: `src/features/goals/patch.test.ts`
- Modify: `src/features/goals/service.ts:53-64` (`updateGoal`), `:101-106` (`updateProject`), `:157-167` (`updateSession`)

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `buildUpdate<T>(patch: T, nullableKeys: readonly string[]): Partial<T> & { updatedAt: Date }` and `isDuplicateTitle(existing: string[], candidate: string): boolean`, both from `@/features/goals/patch`.
- Produces: `interface GoalEditEcho { id: number; title: string }` from `./service.ts`, plus `updateGoal(id: number, patch: Partial<GoalInput>): Promise<GoalEditEcho | null>`, `updateProject(id: number, patch: Omit<Partial<ProjectInput>, "goalId">): Promise<GoalEditEcho | null>`, `updateSession(id: number, patch: Omit<Partial<SessionInput>, "projectId" | "parentSessionId">): Promise<GoalEditEcho | null>`. Each returns the row it actually updated, or `null` when no row matched. Returning the stored title (not a bare boolean) costs nothing — `.returning()` already has it — and lets the reply name the row that changed, so a write aimed at the wrong id is visible.

**Why a separate file:** `service.ts` imports `@/lib/db/client`, which throws on module load when `DATABASE_URL` is unset. A test importing `service.ts` cannot run in this suite — no existing test does, and `npm test` is run without a database. Pure helpers live in `patch.ts`, which imports nothing, so the test loads.

- [ ] **Step 1: Write the failing test**

```ts
// src/features/goals/patch.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { buildUpdate, isDuplicateTitle } from "./patch.ts";

test("a field the caller did not send is left out of the update", () => {
  const set = buildUpdate({ title: "New" }, ["description", "dueDate", "url"]);
  assert.deepEqual(Object.keys(set).sort(), ["title", "updatedAt"]);
});

test("an empty string clears a nullable field instead of storing it", () => {
  const set = buildUpdate({ title: "New", description: "", dueDate: "", url: "" }, ["description", "dueDate", "url"]);
  assert.equal(set.description, null);
  assert.equal(set.dueDate, null);
  assert.equal(set.url, null);
});

test("a non-nullable field is always updated with its given value", () => {
  const set = buildUpdate({ priority: 1 }, []);
  assert.equal(set.priority, 1);
});

test("an undefined value counts as not sent", () => {
  const set = buildUpdate({ title: "New", dueDate: undefined }, ["dueDate"]);
  assert.deepEqual(Object.keys(set).sort(), ["title", "updatedAt"]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/features/goals/patch.test.ts`
Expected: FAIL — module `./patch.ts` not found.

- [ ] **Step 3: Implement `buildUpdate` and switch the three update functions to it**

Create `src/features/goals/patch.ts`:

```ts
/** Patch semantics: an absent field keeps its stored value; "" clears a nullable one. */
export function buildUpdate<T extends Record<string, unknown>>(
  patch: T,
  nullableKeys: readonly string[],
): Partial<T> & { updatedAt: Date } {
  const set: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    set[key] = nullableKeys.includes(key) && value === "" ? null : value;
  }
  return set as Partial<T> & { updatedAt: Date };
}
```

The `Partial<T>` return (not `Record<string, unknown>`) is what lets Drizzle's `.set()` accept it without a cast — `.set()` wants the table's partial insert shape, and an index-signature object does not satisfy it.

Rewrite `updateGoal`, `updateProject`, and `updateSession` in `service.ts` to call it with the matching nullable keys (`["description", "dueDate"]`, `["url"]`, `["url", "dueDate"]`) and `.returning({ id: …, title: … })`, returning `rows[0] ?? null`. Signatures become the partial forms in the Interfaces block. Their only callers are in `src/features/goals/actions.ts`, which already passes every field — verify that file still typechecks unchanged.

Note: these three updates carry no closed-week guard, and need none. The guard exists on deletes because they cascade into `weekly_plan_items`; a Goal title or a Session due date does not touch plan membership, `planned_date`, or frozen results.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/features/goals/patch.test.ts`
Expected: PASS, 4 tests.

- [ ] **Step 5: Verify nothing else broke**

Run: `npm run typecheck && npm test`
Expected: typecheck clean, all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/features/goals/patch.ts src/features/goals/patch.test.ts src/features/goals/service.ts
git commit -m "refactor(goal): make update patches partial so unset fields survive"
```

---

### Task 2: Duplicate-Session guard

**Files:**
- Modify: `src/features/goals/patch.ts` (add `isDuplicateTitle`)
- Modify: `src/features/goals/service.ts:116-132` (`createSession`)
- Test: `src/features/goals/patch.test.ts`

**Interfaces:**
- Consumes: `isDuplicateTitle` from `./patch`.
- Produces: `createSession` still returns `Promise<number>` but throws `Error("Đã có Session cùng tên trong Project này")` on a duplicate.

Note for the implementer: the comparison must be case-insensitive and scoped to the same `projectId` **and** the same `parentSessionId` (with `null` treated as its own scope), and only against `status = 'open'`. The comparison itself is pure and tested; the scoped query around it needs a DB and is not covered by the suite.

- [ ] **Step 1: Write the failing test**

Append to `src/features/goals/patch.test.ts`, and add `isDuplicateTitle` to its import:

```ts
test("a duplicate title is detected regardless of case and spacing", () => {
  const existing = ["Read chapter 1", "Practice listening"];
  assert.equal(isDuplicateTitle(existing, "  read CHAPTER 1 "), true);
  assert.equal(isDuplicateTitle(existing, "Read chapter 2"), false);
  assert.equal(isDuplicateTitle([], "Anything"), false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/features/goals/patch.test.ts`
Expected: FAIL — `isDuplicateTitle` is not exported.

- [ ] **Step 3: Implement `isDuplicateTitle` and use it in `createSession`**

Append to `src/features/goals/patch.ts`:

```ts
export function isDuplicateTitle(existing: string[], candidate: string): boolean {
  const normalized = candidate.trim().toLocaleLowerCase("vi");
  return existing.some((title) => title.trim().toLocaleLowerCase("vi") === normalized);
}
```

In `service.ts`, import it, then in `createSession` — after the existing `const parentSessionId = await resolveParent(...)` line, so `parentSessionId` is the resolved `number | null` — check before the insert:

```ts
const siblings = await db
  .select({ title: sessions.title })
  .from(sessions)
  .where(
    and(
      eq(sessions.projectId, input.projectId),
      parentSessionId === null ? isNull(sessions.parentSessionId) : eq(sessions.parentSessionId, parentSessionId),
      eq(sessions.status, "open"),
    ),
  );
if (isDuplicateTitle(siblings.map((row) => row.title), input.title)) {
  throw new Error("Đã có Session cùng tên trong Project này");
}
```

`and`, `eq`, and `isNull` are already imported in this file.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/features/goals/patch.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Verify nothing else broke**

Run: `npm run typecheck && npm test`
Expected: typecheck clean, all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/features/goals/patch.ts src/features/goals/patch.test.ts src/features/goals/service.ts
git commit -m "feat(goal): refuse a duplicate open Session in the same project"
```

---

### Task 3: Expose `projectId` and `parentSessionId` on `SessionView`

**Files:**
- Modify: `src/features/goals/queries.ts:5-15` (`SessionView`), `:51-60` (the `views.set(...)` mapping)
- Test: `src/features/goals/queries.test.ts` (create)

**Interfaces:**
- Consumes: nothing.
- Produces: `SessionView` gains `projectId: number` and `parentSessionId: number | null`. `ProjectView` gains `goalId` (already present) and keeps `url`.

- [ ] **Step 1: Write the failing test**

Component-style source assertion, matching the existing `GoalBoard.test.ts` pattern:

```ts
// src/features/goals/queries.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./queries.ts", import.meta.url), "utf8");
/** Only the `SessionView` body — a loose regex would match a line anywhere later in the file. */
const sessionViewBlock = source.match(/interface SessionView \{[\s\S]*?\n\}/)?.[0] ?? "";

test("a Session view carries the ids CapyBot needs to target it", () => {
  assert.match(sessionViewBlock, /projectId: number;/);
  assert.match(sessionViewBlock, /parentSessionId: number \| null;/);
});

test("the mapping fills both ids from the row", () => {
  assert.match(source, /projectId: session\.projectId,/);
  assert.match(source, /parentSessionId: session\.parentSessionId,/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/features/goals/queries.test.ts`
Expected: FAIL — neither field is declared.

- [ ] **Step 3: Add both fields**

Add `projectId: number;` and `parentSessionId: number | null;` to `SessionView` with a one-line comment saying they exist so a tool call can target the row, and set them in the `views.set(...)` object in `loadGoalTree`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/features/goals/queries.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/goals/queries.ts src/features/goals/queries.test.ts
git commit -m "feat(goal): expose project and parent ids on the goal tree"
```

---

### Task 4: `parseGoalEdit` — the per-action validation layer

**Files:**
- Create: `src/features/capybot/goal-edits.ts`
- Test: `src/features/capybot/goal-edits.test.ts`

**Interfaces:**
- Consumes: `goalInputSchema`, `projectInputSchema`, `sessionInputSchema` from `@/features/goals/schemas` for field-level checks (title length, priority range, date format, http-only url).
- Produces:

```ts
export type GoalEdit =
  | { action: "create_goal"; title: string; priority: number; description?: string; dueDate?: string }
  | { action: "update_goal"; goalId: number; title?: string; description?: string; priority?: number; dueDate?: string }
  | { action: "create_project"; goalId: number; title: string; url?: string }
  | { action: "update_project"; projectId: number; title?: string; url?: string }
  | { action: "create_session"; projectId: number; title: string; dueDate?: string; url?: string; parentSessionId?: number }
  | { action: "update_session"; sessionId: number; title?: string; dueDate?: string; url?: string };

export type GoalEditResult = { ok: true; edit: GoalEdit } | { ok: false; error: string };
export function parseGoalEdit(raw: unknown): GoalEditResult;
```

- [ ] **Step 1: Write the failing test**

```ts
// src/features/capybot/goal-edits.test.ts
import assert from "node:assert/strict";
import test from "node:test";
import { parseGoalEdit } from "./goal-edits.ts";

const ok = (input: unknown) => {
  const result = parseGoalEdit(input);
  assert.equal(result.ok, true, `expected ok for ${JSON.stringify(input)}: ${result.ok ? "" : result.error}`);
  return result.ok ? result.edit : null;
};
const err = (input: unknown) => {
  const result = parseGoalEdit(input);
  assert.equal(result.ok, false, `expected failure for ${JSON.stringify(input)}`);
  return result.ok ? "" : result.error;
};

test("create_goal needs a title and an explicit priority", () => {
  assert.deepEqual(ok({ action: "create_goal", title: "Học SQL", priority: 1 }), {
    action: "create_goal", title: "Học SQL", priority: 1,
  });
  assert.match(err({ action: "create_goal", title: "Học SQL" }), /priority/);
  assert.match(err({ action: "create_goal", priority: 2 }), /title|Title/);
});

test("create_goal rejects an out-of-range priority and a javascript: link", () => {
  assert.match(err({ action: "create_goal", title: "X", priority: 7 }), /1, 2, or 3|Priority/);
  assert.match(err({ action: "create_project", goalId: 1, title: "P", url: "javascript:alert(1)" }), /http/);
});

test("update_* need an id and accept a single field", () => {
  const edit = ok({ action: "update_goal", goalId: 4, priority: 2 });
  assert.deepEqual(edit, { action: "update_goal", goalId: 4, priority: 2 });
  assert.match(err({ action: "update_goal", priority: 2 }), /goalId/);
  assert.match(err({ action: "update_session", sessionId: 9 }), /Ít nhất|ít nhất|field/);
});

test("create_session targets a project and may nest under a parent", () => {
  assert.deepEqual(ok({ action: "create_session", projectId: 3, title: "Đọc 10 trang" }), {
    action: "create_session", projectId: 3, title: "Đọc 10 trang",
  });
  assert.deepEqual(ok({ action: "create_session", projectId: 3, title: "Ghi chú", parentSessionId: 12 }), {
    action: "create_session", projectId: 3, title: "Ghi chú", parentSessionId: 12,
  });
  assert.match(err({ action: "create_session", title: "Không có project" }), /projectId/);
});

test("an unknown action and a missing action are both rejected", () => {
  assert.match(err({ action: "delete_goal", goalId: 1 }), /action/);
  assert.match(err({}), /action/);
});

test("an id under the wrong name is rejected, not silently used", () => {
  // The most likely model mistake: sending `goalId` where the action wants `projectId`.
  assert.match(err({ action: "create_project", projectId: 3, title: "P" }), /goalId/);
  assert.match(err({ action: "create_session", goalId: 3, title: "S" }), /projectId/);
  assert.match(err({ action: "update_session", projectId: 3, title: "S" }), /sessionId/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/features/capybot/goal-edits.test.ts`
Expected: FAIL — module `./goal-edits.ts` not found.

- [ ] **Step 3: Implement `parseGoalEdit`**

Shape: an `action`-keyed table of `{ required: string[]; optional: string[]; atLeastOne?: string[] }`, a Zod object built from that list per action, then a hand-written mapping to the `GoalEdit` union so the required/optional distinction is explicit rather than inferred. Policy decisions to encode:

- `create_goal`: `priority` required (never defaulted — it is the user's choice).
- `update_*`: require the id plus **at least one** editable field; otherwise return `"Cần ít nhất một trường để cập nhật"`.
- `update_goal` reuses `goalInputSchema`'s field rules for `title`/`description`/`priority`/`dueDate` by `.partial()`-ing it; same for project and session field rules, so link and date validation is identical to the forms.
- The per-action Zod object is built from that action's required/optional lists only, so ids a later action must not change (`goalId` on `update_project`, `projectId`/`parentSessionId` on `update_session`) are stripped before they can reach a service — reparenting is a design non-goal, not a runtime accident.
- Map Zod's first issue to the error string as `` `${issue.path.join(".")}: ${issue.message}` `` — the field name must lead, because the tests assert on it (`/goalId/`, `/projectId/`, `/title|Title/`), and a bare Zod default ("Invalid input: expected string, received undefined") would not.
- Unknown action → `"action không hợp lệ"`.
- Build the returned edit with **only the keys that were actually supplied** (conditional spreads), never with a key set to `undefined` — the tests compare with `assert.deepEqual`, which treats an explicit `undefined` key as a difference.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/features/capybot/goal-edits.test.ts`
Expected: PASS, 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/features/capybot/goal-edits.ts src/features/capybot/goal-edits.test.ts
git commit -m "feat(capybot): validate Goal edits per action"
```

---

### Task 5: Register `get_goal_tree` and `edit_goal_tree` in the tool catalog

**Files:**
- Modify: `src/features/capybot/tool-catalog.ts:6-28` (`READ_TOOLS`), `:30-103` (`WRITE_TOOLS`)
- Modify: `src/features/capybot/capybot.test.ts:8-44`
- Test: `src/features/capybot/capybot.test.ts` (modify)

**Interfaces:**
- Consumes: nothing.
- Produces: `READ_TOOLS` contains `get_goal_tree`; `WRITE_TOOLS` contains `edit_goal_tree`; `isWriteTool("edit_goal_tree") === true`.

- [ ] **Step 1: Update the failing test**

Replace the two name-list assertions with the new expected arrays:

```ts
test("writes stay off until the user enables them", () => {
  assert.deepEqual(names(false), ["get_planner_context", "get_week_plan", "get_goal_tree"]);
});

test("enabling writes adds the GOAL editor alongside the plan tools", () => {
  assert.deepEqual(names(true), [
    "get_planner_context",
    "get_week_plan",
    "get_goal_tree",
    "complete_session",
    "log_extra_task",
    "add_plan_item",
    "move_plan_item",
    "remove_plan_item",
    "edit_goal_tree",
  ]);
});

test("the GOAL editor never offers deletion", () => {
  const toolNames = availableTools(true).map((tool) => tool.function.name);
  assert.equal(toolNames.some((name) => name.startsWith("delete_")), false);
  const editor = availableTools(true).find((tool) => tool.function.name === "edit_goal_tree")!;
  const params = editor.function.parameters as { required?: string[] };
  assert.deepEqual(params.required, ["action"]);
  assert.doesNotMatch(JSON.stringify(editor.function.parameters), /"delete_goal"|"delete_project"|"delete_session"/);
});
```

Also add `"edit_goal_tree"` to the write-classification loop at the bottom of the file.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/features/capybot/capybot.test.ts`
Expected: FAIL — `get_goal_tree` and `edit_goal_tree` are missing from `names(...)`.

- [ ] **Step 3: Add both tool definitions**

`get_goal_tree`: no parameters; description says to call it before any GOAL question and before any edit.

`edit_goal_tree`: `parameters` is a flat object whose `properties` list every field any action can use — `action` (enum of the six names, required), `goalId`, `projectId`, `sessionId`, `parentSessionId` (integers), `title`, `description`, `priority` (integer), `dueDate`, `url` (strings). `required: ["action"]` only; per-action enforcement lives in `parseGoalEdit`. Description must state, in Vietnamese: only the listed actions exist, deletion is not available, and it is called only after the user explicitly confirms.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/features/capybot/capybot.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/features/capybot/tool-catalog.ts src/features/capybot/capybot.test.ts
git commit -m "feat(capybot): offer a goal-tree read and an action-based goal editor"
```

---

### Task 6: Dispatch both tools in `runTool`

**Files:**
- Modify: `src/features/capybot/tools.ts:1-11` (imports), `:103-167` (switch), `:27-88` (`plannerContext`, unchanged)
- Test: `src/features/capybot/capybot.test.ts` (append)

**Interfaces:**
- Consumes: `parseGoalEdit` from Task 4; `buildUpdate`-based `updateGoal`/`updateProject`/`updateSession` and `createSession`'s duplicate error from Tasks 1–2; `loadGoalTree` and `SessionView` ids from Task 3.
- Produces: `runTool("get_goal_tree", …)` and `runTool("edit_goal_tree", …)`.

- [ ] **Step 1: Implement the dispatch**

No new test here, and this is the one task in the plan that works that way. `runTool` is untestable in this suite: `tools.ts` imports `@/lib/db/client`, which throws on module load without `DATABASE_URL`, so any test importing it fails to load rather than failing an assertion. The units this task wires together are already covered — `parseGoalEdit` (Task 4, 6 tests), the tool names and the write classification (Task 5), and the services (Tasks 1–2). What is left is a switch statement, and its gate is `npm run typecheck` plus the live check in Task 8. Writing a permanently `skip`ped test to look thorough would be worse than none.

Add a `case "get_goal_tree"` returning `JSON.stringify({ goals: toToolTree(await loadGoalTree()) })`, with a small `toToolTree` mapping in `tools.ts`. **The mapping is required, not cosmetic.** `GoalView`/`ProjectView`/`SessionView` name every id `id`; the tool payload must name them `goalId`, `projectId`, `sessionId` per the spec, so the model can copy the right id into the right argument without inferring level from nesting — the single most likely way a small model mis-targets a write. Carry `projectId` and `parentSessionId` through from `SessionView` (Task 3); drop `sessionCount`/`completedCount`, which are page display concerns. The tree contains **no plan data** — no weekly membership, no `plannedDate`, no removed items; that lives in `get_week_plan` and `get_planner_context`.

Add `case "edit_goal_tree"` that calls `parseGoalEdit(args)`, returns `JSON.stringify({ error })` on failure, then switches on `edit.action`:

| action | call | success payload |
|---|---|---|
| `create_goal` | `createGoal({ title: edit.title, priority: edit.priority, description: edit.description ?? "", dueDate: edit.dueDate ?? "" })` | `{ ok: true, goalId }` |
| `update_goal` | `updateGoal(edit.goalId, rest)` | `{ ok: true, goalId: row.id, title: row.title }`, or `{ error: "Goal không tồn tại" }` when it returns `null` |
| `create_project` | `createProject({ goalId: edit.goalId, title: edit.title, url: edit.url ?? "" })` | `{ ok: true, projectId }` |
| `update_project` | `updateProject(edit.projectId, rest)` | `{ ok: true, projectId: row.id, title: row.title }`, or `{ error: "Project không tồn tại" }` |
| `create_session` | `createSession({ projectId: edit.projectId, title: edit.title, parentSessionId: edit.parentSessionId ?? "", dueDate: edit.dueDate ?? "", url: edit.url ?? "" })` | `{ ok: true, sessionId }` |
| `update_session` | `updateSession(edit.sessionId, rest)` | `{ ok: true, sessionId: row.id, title: row.title }`, or `{ error: "Session không tồn tại" }` |

Build each create argument as an explicit object literal, not `{ ...edit }` — a spread would also pass `action` and any stray keys into the service, and only the explicitly named fields are part of the service's contract. (`rest` means the edit object minus `action` and its id field.) Wrap the create calls in `try/catch` and return `{ error: message }` so the duplicate-title and parent-check throws surface as a readable reply instead of a tool crash — the same pattern as `writeSession` in `src/features/goals/actions.ts`. Anything other than a confirmed id from the service must not be reported as success.

- [ ] **Step 2: Verify the type surface**

Run: `npm run typecheck`
Expected: clean. `GoalInput` requires `description` and `dueDate` as strings, so the `?? ""` defaults above are mandatory — if typecheck complains, the defaults are missing. `createSession`'s `SessionInput` also requires `dueDate`, hence its `?? ""`.

- [ ] **Step 3: Run the suite**

Run: `npm test`
Expected: PASS, all tests — the new `runTool` code is not covered by any of them, which is expected here.

- [ ] **Step 4: Commit**

```bash
git add src/features/capybot/tools.ts
git commit -m "feat(capybot): run goal-tree reads and goal edits"
```

---

### Task 7: Teach the prompt the GOAL boundary

**Files:**
- Modify: `src/features/capybot/system-prompt.ts:13-46`
- Modify: `docs/CAPYBOT_SYSTEM_PROMPT.md:11-27`
- Modify: `src/features/capybot/capybot.test.ts` (prompt assertions)
- Modify: `docs/SDD.md:90-94`, `docs/DESIGN.md:40-46`

**Interfaces:**
- Consumes: tool names from Task 5.
- Produces: nothing code-facing.

- [ ] **Step 1: Write the failing test**

```ts
test("the prompt names the GOAL tools and forbids deletion", () => {
  assert.match(CAPYBOT_SYSTEM_PROMPT, /get_goal_tree/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /edit_goal_tree/);
  assert.match(CAPYBOT_SYSTEM_PROMPT, /không xoá|Không xoá/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/features/capybot/capybot.test.ts`
Expected: FAIL — the prompt never mentions either tool.

- [ ] **Step 3: Write the GOAL section in both prompts**

Add, in Vietnamese, to `src/features/capybot/system-prompt.ts` and the matching section of `docs/CAPYBOT_SYSTEM_PROMPT.md`:

- Call `get_goal_tree` before answering anything about Goals/Projects/Sessions, and always before an edit — take every id from that data, never guess one.
- `edit_goal_tree` creates and updates only. **Không xoá** Goal, Project, Session hay Subtask; nếu người dùng muốn xoá, chỉ hướng dẫn họ dùng nút xoá trong trang GOAL.
- Ask for `priority` when creating a Goal if the user did not give one; do not invent it.
- When updating, send only the fields the user asked to change — the others stay as they are.
- Show the planned change and wait for explicit confirmation before calling the tool, same as the Weekly Plan rule.
- Check the tree for an existing Session with the same name before creating one.

Line 17 of `src/features/capybot/system-prompt.ts` currently reads "Goal có ưu tiên do người dùng chọn; không tự đổi dữ liệu này." That sentence now contradicts the feature and must be replaced, not merely supplemented — something to the effect of "Goal có ưu tiên do người dùng chọn; chỉ đổi khi người dùng yêu cầu rõ, và không tự bịa ưu tiên." Leaving it in place tells the model to refuse the exact operation this feature adds. The same sentence exists in `docs/CAPYBOT_SYSTEM_PROMPT.md` — change both.

Keep the two prompt files in step — the runtime copy says so at the top of `system-prompt.ts`.

- [ ] **Step 4: Update the docs to match**

`docs/SDD.md` §4: state that CapyBot may create and edit Goals, Projects, Sessions and Subtasks after explicit confirmation, and may not delete any of them. `docs/DESIGN.md` §3: the line that says CapyBot "cannot silently edit it" becomes "CapyBot may create and edit these on request; it never deletes them."

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`
Expected: PASS, all tests.

- [ ] **Step 6: Commit**

```bash
git add src/features/capybot/system-prompt.ts docs/CAPYBOT_SYSTEM_PROMPT.md docs/SDD.md docs/DESIGN.md src/features/capybot/capybot.test.ts
git commit -m "docs(capybot): define its GOAL reach and its no-delete boundary"
```

---

### Task 8: Verify the whole flow end to end

**Files:** none (verification only).

**Interfaces:**
- Consumes: everything above.
- Produces: a shipped, verified feature.

- [ ] **Step 1: Run the full check**

Run: `npm run typecheck && npm test && npm run build`
Expected: typecheck clean, tests green, build succeeds.

- [ ] **Step 2: Rebuild and restart the container**

Run: `docker compose build web && docker compose up -d --force-recreate web`
Expected: image builds, container starts.

- [ ] **Step 3: Confirm the page still renders**

Run: `$html = (Invoke-WebRequest -Uri http://127.0.0.1:3000/goal -UseBasicParsing).Content; [regex]::Matches($html, 'name="url"').Count`
Expected: a non-zero count (17 before this change; unchanged, since this feature adds no form fields).

- [ ] **Step 4: Reply to the user**

Report which commits landed, and state plainly that the tool-calling behavior was verified only by tests — the model's actual choice of actions needs a real conversation in the panel to confirm, and that has not been run.

Do not push.
