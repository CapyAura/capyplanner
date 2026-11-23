# CapyPlanner — UI/UX Design

**Version:** 1.4  
**Status:** MVP reference

## 1. Product shell

The application interface is in English. CapyBot conversation defaults to Vietnamese as defined in `docs/CAPYBOT_SYSTEM_PROMPT.md`.

Use four navigation items: `PLAN | GOAL | STATS | WEEKS`. CapyBot is a floating circular button that opens a chat panel without replacing the current page or its visible state.

Use compact nested checklist rows throughout: Goal and Project are expandable groups; Session is a checkbox row. Show optional due date and Goal priority where useful. The visual reference is Beaverplans for the weekly board and Notion for nested checklists; do not copy Beaverplans branding.

## 2. PLAN

Desktop layout: Projects panel on the left, Weekly Board on the right, with week navigation and progress above. PLAN has two views of the same assignments:

### All Days

- Seven columns, Monday through Sunday, with that day's Sessions and completion count.
- Include `Focus today`; selecting a day focuses that day.

### Focus Day

- Seven-day horizontal selector, selected-day panel, and `Show all days`.
- Identify today. If no Session is assigned, show a clear empty state.

Opening PLAN defaults to All Days. Changing view never changes plan data. The design references and behavior are summarized here; SDD defines product rules.

### Free hours

- Each day column (all seven in All Days, the selected one in Focus Day) has a small `h free` input, whole numbers 0–24, saved per day.
- Empty means "not given"; `0` means a day off. Saving is a small action next to the input, not a background autosave.
- The row shows only the number of free hours. Do not derive duration, capacity, or a fit score from it; it is a planning hint and CapyBot context, not a statistics input.
- A closed week shows the stored value as read-only text.

### Daily Plan

- Place **Plan Tomorrow** on PLAN. It creates or refreshes the one unconfirmed draft for tomorrow when pressed; there is no automatic nightly job.
- Display up to three Primary Sessions and up to three locked Backup Sessions, with title, Goal/Project, due date, priority, current planned day, and a short selection reason.
- Let users remove a suggestion or regenerate the list. Do not add arbitrary reordering.
- Confirm Primary changes before moving their planned dates to tomorrow. Keep Backup locked until all selected Primary Sessions are complete. Activating Backup shows proposed date changes and requires confirmation.
- Add a compact `Done outside the plan` action so users can log an extra completed task; offer linking an existing Session or recording a one-off task.
- Do not show Google Calendar or Focus Blocks in the MVP.

## 3. GOAL

Manage `Goal → Project → Session`; there is no separate monthly planning module. Users can add, edit, reorder, or remove these items and set each Goal's priority to 1 (highest), 2, or 3. Show due dates where applicable. CapyBot may analyze this data but cannot silently edit it.

Session titles and the inline controls (`Edit goal`, `Rename`, `Edit`) read as links: they underline on hover while the Session is still open. The underline is an affordance only — pressing the title does not navigate. The title sits inside the checkbox's label, so pressing it toggles completion exactly as the checkbox does.

A module of work maps onto the existing three levels: each Module is a **Project**, and each concept inside it is a **Session**. No extra nesting level exists, so Sessions remain the only unit counted in Weekly Plans and statistics.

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
