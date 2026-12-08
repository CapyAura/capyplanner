# CapyPlanner — UI/UX Design

**Version:** 1.4  
**Status:** MVP reference

## 1. Product shell

The application interface is in English. CapyBot conversation defaults to Vietnamese as defined in `docs/CAPYBOT_SYSTEM_PROMPT.md`.

Use four navigation items: `PLAN | GOAL | STATS | WEEKS`. CapyBot is a floating circular button that opens a chat panel without replacing the current page or its visible state.

Use compact nested checklist rows throughout: Goal and Project are expandable groups; Session is a checkbox row. Show the optional due date and the Session's difficulty (three dots) where useful. The visual reference is Beaverplans for the weekly board and Notion for nested checklists; do not copy Beaverplans branding.

## 2. PLAN

Desktop layout: Projects panel on the left, Weekly Board on the right, with week navigation and progress above. PLAN has two views of the same assignments:

### All Days

- Seven columns, Monday through Sunday, with that day's Sessions and completion count.

### Focus Day

- Seven-day horizontal selector, selected-day panel, and `Show all days`.
- Identify today. If no Session is assigned, show a clear empty state.

Opening PLAN defaults to All Days. Changing view never changes plan data. The design references and behavior are summarized here; SDD defines product rules.

### Daily Plan

- Place **Plan Tomorrow** on PLAN. It creates or refreshes the one unconfirmed draft for tomorrow when pressed; there is no automatic nightly job.
- Display up to three Primary Sessions and up to three locked Backup Sessions, with title, Goal/Project, due date, difficulty, current planned day, and a short selection reason.
- Let users remove a suggestion or regenerate the list. Do not add arbitrary reordering.
- Confirm Primary changes before moving their planned dates to tomorrow. Keep Backup locked until all selected Primary Sessions are complete. Activating Backup shows proposed date changes and requires confirmation.
- Add a compact `Done outside the plan` action so users can log an extra completed task; offer linking an existing Session or recording a one-off task.
- Do not show Google Calendar or Focus Blocks in the MVP.

## 3. GOAL

Manage `Goal → Project → Session`; there is no separate monthly planning module. Users can add, edit, reorder, or remove these items. Show due dates where applicable. CapyBot may create and edit these on request; it never deletes them.

Each Session has a difficulty of Easy, Medium, or Hard, defaulting to Easy. Show it as three dots (filled cumulatively for the current level) in read-only views, and set it in the New session and Edit session forms with one three-dot control: the first dot is Easy, the second Medium, the third Hard, dots fill up to the picked level (one, two, or three), and clicking a dot picks that level. Removing a difficulty is not a separate action — Easy is the lowest level.

A Project may carry an optional description, set in the New/Rename project forms and shown under the project title when present.

Session titles and the inline controls (`Edit goal`, `Rename`, `Edit`, `Add subtask`) read as links: they underline on hover while still open. A Project or a Session may carry an optional link; when it does, pressing the title opens that link in a new tab, and the Session's checkbox beside it stays the only control for completion. A title without a link renders as plain text. The link field lives in the New/Rename project and New session/Edit session forms and accepts only `http://` and `https://` addresses.

A Session may hold Subtasks, and a Subtask may hold its own Subtasks. Depth is not limited and is not labelled in the interface: every item is simply a checklist row with its own checkbox. A Subtask is an ordinary Session — it carries the same fields, appears in Project totals, and counts in Weekly Plans and statistics exactly as a top-level Session does. Subtasks render indented under their parent; `Add subtask` on a row creates one in the same Project.

A module of work maps onto the existing levels: each Module is a **Project**, and each concept inside it is a **Session**. Breakdown beyond that is Subtasks. Every checklist item is a Session and is the only unit counted in Weekly Plans and statistics.

A Session completed in an earlier calendar week leaves the GOAL board's main list and moves into the Project's collapsed `Completed (n)` list; the Goal and Project counters still include it. A Session completed in the current week stays in the main list until that week ends, so a wrong tick can still be undone. A hidden parent that still holds an open Subtask stays in the main list as that Subtask's container.

## 4. WEEKS

Show one card per official weekly plan, with date range, current/upcoming/ended state, progress, completion count, and an action to open that week's board. Do not show duplicate/remove actions unless their behavior is added to the product specification. A week card opens the same All Days/Focus Day board used by PLAN.

## 5. STATS

Show only the agreed measures:

- **Weekly Completion** by week and **Overall Completion** across the selected weeks.
- **Completion by weekday:** actual completion count and planned-day completion rate as separate measures.
- **Streak:** Current and Longest.

Use `N/A` when a weekday has no planned tasks and an empty state when there is no data. One-off completed tasks affect actual weekday count and streak only. SDD defines calculations and historical behavior.

## 6. Shared interactions

- A Session has one completion state across GOAL, PLAN, WEEKS, and Daily Plan.
- Confirm changes to planned dates before saving. Show clear save errors and empty states.
- Do not create placeholder tasks or time blocks to fill empty space.

**References:** `references/stats-empty-state.png` shows the existing STATS empty state; `references/weeks-list.png` shows the compact WEEKS list style. These are visual references, not additional MVP requirements.
