# CapyBot GOAL editing — design

**Date:** 2026-11-25
**Status:** awaiting approval

## Intent

CapyBot can currently read the planner and write to Weekly Plans, but it cannot touch GOAL at all: there is no tool to create or edit a Goal, Project, Session, or Subtask. The user has to break out of the conversation and use the forms.

The user's request, verbatim: *"cho nó có thể thao tác được trên GOAL lun đi"* — let CapyBot operate on GOAL directly, in conversation.

## Decisions taken with the user

1. **No deletion.** CapyBot may create and edit; deleting a Goal, Project, or Session stays a button in the interface. Rationale: deleting a Goal cascades through every Project and Session beneath it and cannot be undone; one short confirmation in chat is too thin for that blast radius.
2. **Approach C: one write tool with an `action` enum.** Chosen by the user over per-operation tools (A) and per-entity `save_*` tools (B). Rationale: keeps the tool surface small (one new write tool + one new read tool) without asking the model to infer "omitted id means create", which is what B relies on.

## Goals

- The user can say "thêm Session X vào Project Y", "đổi Goal Z lên priority 1", "tạo Project mới dưới Goal W" and CapyBot makes that change through the same service functions the forms use.
- CapyBot can read the Goal tree with real ids, so it never guesses an id.
- Partial updates never destroy data the user did not mention.

## Non-goals

- Deleting anything through CapyBot.
- Reordering Goals (`moveGoal`) — no user-visible need yet.
- Reparenting a Session (changing its Project or parent Session). Parent is fixed at creation, same as the forms.
- Changing a Session's completion state — `complete_session` already covers that.
- Adding Session/Priority tools to the Weekly Plan path.

## Anti-goals

- Creating a duplicate Session because the model did not look first.
- A partial update silently blanking a description, due date, or link the user did not mention.

## Design

### Read: `get_goal_tree`

Returns the same tree the GOAL page renders, with ids at every level:

```
goals: [{ goalId, title, description, priority, dueDate,
          projects: [{ projectId, title, url,
                       sessions: [{ sessionId, projectId, title, notes, url, status,
                                    dueDate, parentSessionId, subtasks: [ …recursive ] }] }] }]
```

`SessionView` gains `projectId` and `parentSessionId` (additive; the board ignores them) so a `create_session` call always has a valid target.

Kept separate from `get_planner_context`: the tree is large, and most turns do not need it.

### Write: `edit_goal_tree`

One tool, flat arguments, `action` required:

| action | required | optional |
|---|---|---|
| `create_goal` | `title`, `priority` | `description`, `dueDate` |
| `update_goal` | `goalId` | `title`, `description`, `priority`, `dueDate` |
| `create_project` | `goalId`, `title` | `url` |
| `update_project` | `projectId` | `title`, `url` |
| `create_session` | `projectId`, `title` | `dueDate`, `url`, `parentSessionId` |
| `update_session` | `sessionId` | `title`, `dueDate`, `url` |

Flat rather than a nested `oneOf`, because a flat object is what a small model fills in reliably; the per-action required-field check runs in application code (`parseGoalEdit`), not in the JSON schema. That check is pure and gets its own test, so a wrong call produces a readable error instead of a bad write.

`priority` is required on `create_goal` — it is the user's choice and a default would be invented data. The tool description tells the model to ask if the user did not say.

### Partial updates

`updateGoal`, `updateProject`, and `updateSession` change from "full replacement" to patch semantics: a field that is absent from the call keeps its stored value; a field present as `""` clears it (`description`, `dueDate`, `url` become `NULL`). The forms send every field, so their behavior is unchanged.

### Duplicate guard

`create_session` refuses when the target Project already holds an open Session with the same title under the same parent (case-insensitive), returning `"Đã có Session cùng tên trong Project này"` instead of writing. This enforces the project rule that a duplicate Session is never created.

### Boundaries that stay

- Writes require the existing write switch; `edit_goal_tree` is classified as a write tool.
- The tool description requires explicit user confirmation before calling, matching the other write tools.
- Elapsed weeks still close before the request reads or writes.
- Closed-week protection already lives inside the services, so it applies unchanged.

## Files touched

- `src/features/goals/queries.ts` — `SessionView` gains `projectId`, `parentSessionId`.
- `src/features/goals/service.ts` — patch semantics on the three update functions; duplicate-session guard.
- `src/features/capybot/tool-catalog.ts` — `get_goal_tree`, `edit_goal_tree`.
- `src/features/capybot/goal-edits.ts` (new) — `GoalEdit` union, `parseGoalEdit` with the per-action table.
- `src/features/capybot/goal-edits.test.ts` (new) — one test per action's required fields + the rejection cases.
- `src/features/capybot/tools.ts` — dispatch for both names.
- `src/features/capybot/system-prompt.ts`, `docs/CAPYBOT_SYSTEM_PROMPT.md` — GOAL section.
- `docs/SDD.md` §4 and the MVP checklist, `docs/DESIGN.md` §3 — record the new boundary.

## What is left to the builder

Exact copy of the Vietnamese error strings beyond the one above; whether `get_goal_tree` includes closed/removed plan history (it should not — plan data lives in `get_week_plan`).
