# CapyPlanner — SDD

**Version:** 1.5  
**Status:** MVP specification  
**Product:** Single-user personal planning web application  
**Application:** Next.js App Router + TypeScript (single server application)  
**Data access:** Drizzle ORM with `node-postgres`  
**Storage:** PostgreSQL  
**Packaging:** Docker Compose with one web service and one PostgreSQL service; local-only on `127.0.0.1`  
**Application timezone:** `Asia/Ho_Chi_Minh` by default

## 1. Product and navigation

CapyPlanner helps one person organize goals, plan work by week, choose what to do tomorrow, and review progress. Navigation has four sections: `PLAN`, `GOAL`, `STATS`, and `WEEKS`. CapyBot is a floating assistant.

The product hierarchy is `Goal → Project → Session`, and a Session may contain Subtasks:

- **Goal:** a long-term objective.
- **Project:** a group of work under a Goal, with an optional description.
- **Session:** the smallest actionable task, shown with one shared checkbox/status and an optional difficulty of `easy`, `medium`, or `hard` (default `easy`).
- **Subtask:** another Session, stored under a parent Session. Any Session may hold Subtasks, at any depth; each one carries the same fields, shared status, and `completed_at` as a top-level Session. It belongs to its parent's Project and counts in Weekly Plans and statistics exactly like any other Session.

A Project and a Session may each carry one optional external link. When set, the title opens the link in a new tab; the Session's checkbox remains the only completion control. Only `http(s)` links are stored.

Should a stored parent Session be deleted, its Subtasks are deleted with it, subject to the same closed-week protection as any other Session delete.

The GOAL board hides a Session once it was completed in an earlier calendar week (`Asia/Ho_Chi_Minh`), so a ticked task stops cluttering the list from the next week on. Hidden Sessions stay reachable under each Project's collapsed `Completed (n)` list, and are never deleted: Goal and Project counters still include them, closed-week records and statistics are untouched, and a Session completed in the current week stays in the main list. A hidden parent Session that still holds an open Subtask remains in the main list as that Subtask's container.

There is no Monthly Planner module. Users create and maintain Goals, Projects, Sessions, and Weekly Plans. CapyBot reviews a Weekly Plan when asked, but never creates or replaces one.

The MVP runs locally on one machine and has no login/account system. Do not expose it to a network; remote access and authentication are outside scope. The Next.js application handles both the UI and server-side requests; do not add a separate API service, worker, or scheduler. Keep database credentials and the Vilao API key server-side and out of version control.

Define the database schema with Drizzle and commit reviewed SQL migration files. Apply migrations explicitly before starting the updated app. Preserve data in a PostgreSQL named volume. Provide a documented `pg_dump`/`pg_restore` backup and restore procedure; do not add a separate backup service.

## 2. PLAN and Weekly Plans

PLAN is the main work surface. On desktop it has a Projects panel and a Weekly Board. The board has two views of the same assignments:

- **All Days:** seven columns, Monday through Sunday.
- **Focus Day:** one selected day, a seven-day selector, and `Show all days`.

Opening PLAN defaults to All Days. Switching views does not change assignments. Users can add or edit Sessions and move them between days in an open Weekly Plan; they confirm a move before it is saved. Do not add `Move work`, `End week`, or plan copy/paste actions.

Each calendar week (Monday through Sunday, `Asia/Ho_Chi_Minh`) has at most one official Weekly Plan. Users select Sessions from GOAL and assign them to days. Keep each week's membership independently so later carry-over does not rewrite past-week statistics. A WeeklyPlanItem's currently confirmed `planned_date` is the weekday assignment used in statistics; record confirmed date changes.

### Close a week

There is no scheduled job or manual `End week` action. Before processing each server request, run an idempotent check for elapsed weeks. When local time reaches Monday 00:00, close the previous Monday–Sunday Weekly Plan and snapshot each retained WeeklyPlanItem's final confirmed planned date and its `completed_at` value if completed within that week. Close the plan before applying any request that could change Session status or plan data. If the app was offline at the boundary, close elapsed weeks on the first request after it restarts.

After closing, the Weekly Plan's membership, dates, and weekly-statistics snapshot are read-only. The shared Session status may still change in GOAL, but that change must not rewrite a closed week. To carry an unfinished Session forward, add it to the next Weekly Plan; do not edit the closed one.

## 3. Daily Plan

### Create a draft

There is no background nightly job. On PLAN, the user presses **Plan Tomorrow**. The application reads the confirmed Weekly Plan covering tomorrow; if none exists, it asks the user to create and confirm that week's plan instead of inventing tasks. The application then:

1. Reads that plan's unfinished Sessions, regardless of their currently assigned weekday. This may be next week's plan when today is Sunday.
2. Excludes completed Sessions and never creates duplicates or tasks outside that Weekly Plan.
3. Ranks candidates deterministically using the rules below.
4. Places up to the first three Sessions in **Primary**, and the next up to three in **Backup**. A candidate list shorter than six stays short.
5. Creates a draft for tomorrow. If an unconfirmed draft for tomorrow already exists, refresh that draft rather than create another.

Ranking, in order:

1. Sessions with due dates before Sessions without due dates; among dated Sessions, the earlier date ranks first, including overdue dates.
2. Session difficulty: `hard`, then `medium`, then `easy`.
3. Earlier currently confirmed `planned_date` in the Weekly Plan.
4. Earlier position in the user's original Session list.

Do not invent deadlines or use LLM output to decide ranking. CapyBot may explain the application-provided ranking.

The draft shows each Session's title, Goal/Project, due date (if any), difficulty, current planned date, and concise selection reason. Users may remove a suggestion or regenerate the list. Do not build arbitrary drag-to-reorder controls.

### Confirm and activate backups

The user reviews and confirms the Primary group before the application assigns those Sessions to tomorrow. Confirmation is the only point when planned dates change. If the user removes a Primary suggestion, it does not get assigned to tomorrow.

Backup remains locked until every Session in the selected Primary group is complete. If fewer than three Primary Sessions were available, “every Session” means all Sessions actually selected. Once unlocked, the user may activate some or all backups; show the proposed date changes and require confirmation before applying them. A backup's weekday assignment and weekday-rate denominator change only after activation is confirmed.

Backup Sessions are already members of the confirmed Weekly Plan, so they remain in that week's Weekly Completion denominator regardless of whether they are activated. Before activation, they are not assigned to tomorrow and do not enter tomorrow's planned-day denominator.

### Extra completed tasks

The user can record a task completed outside the Primary/Backup suggestions:

- If it matches an existing Session, link to that Session and use its shared completion status. Do not create a duplicate completion.
- Otherwise save a one-off completed-task entry for the actual date. Do not add it to GOAL or the Weekly Plan.

One-off entries count toward actual weekday completion count and streak, but not completion percentages or planned-day denominators.

## 4. CapyBot

CapyBot reviews a user-created Weekly Plan, explains application-provided Session rankings, proposes adjustments in conversation, and answers questions about the visible plan and statistics. It must not select or rank Daily Plan candidates itself, create or replace a Weekly Plan, or mark work complete without an explicit user action.

It may add, move, or remove a Session in an existing open Weekly Plan after the user explicitly confirms the change in conversation. Those writes go through the same validated application use cases as the UI. A closed week rejects them.

In GOAL it may create and edit Goals, Projects, Sessions, and Subtasks after explicit confirmation, through those same use cases. It may not delete any of them; deletion stays an interface action.

Use tools only when implemented. The smallest required capabilities are reading the relevant planning/statistics context and applying user-confirmed changes (completion, extra-task logging, or plan confirmation). Candidate selection, ordering, validation, and persistence rules belong in application logic.

The intended model is `chib/deepseek-v4.1-flash` through the Vilao API. Verify tool/function calling with that exact model before depending on it. Credentials belong in environment variables.

## 5. Data model and history

MVP entities:

| Entity | Purpose |
|---|---|
| Goal | Long-term objective |
| Project | Group under a Goal, optional description, optional external link |
| Session | Actionable task, shared status, optional due date, difficulty `easy`/`medium`/`hard` (default `easy`), optional external link, actual `completed_at` |
| WeeklyPlan | One official plan for a Monday–Sunday week; open/closed state and close timestamp |
| WeeklyPlanItem | Session membership in a week, current confirmed `planned_date`, date-change history, and immutable final planned/completion values after close |
| DailyPlan | Draft for tomorrow and its draft/confirmed state |
| DailyPlanItem | Session in Primary or Backup, position, and selection explanation |
| DailyExtraTask | One-off completed task not linked to an existing Session; actual completion date |

Do not add `MonthlyPlan`, dependency entities, or `ReviewRecord` to the MVP. The Session's status is the single current completion state; `completed_at` records actual completion and is cleared if the Session is reopened. `planned_date` belongs to the WeeklyPlanItem because a Session may be planned in more than one week. At week close, freeze each retained item's final confirmed planned date and completion timestamp for historical statistics; later edits to the shared Session status must not rewrite a closed week.

Retain confirmed date-change history for each WeeklyPlanItem. A canceled/removed weekly membership is excluded from that plan's denominator only when the user explicitly removes it before close. Closing a week freezes its membership and confirmed date history for reporting.

## 6. STATS rules

Count actionable Sessions, never Goal or Project grouping rows. Do not double-count a Session within a Weekly Plan.

### Weekly and overall completion

- **Weekly Completion:** number of Sessions in that confirmed Weekly Plan with `completed_at` inside that calendar week, divided by its unique retained Session memberships. Use the application timezone. For an open week, use its current state; for a closed week, use the frozen values. A Session completed in a later week does not change an earlier week's result.
- Carrying an unfinished Session into a later Weekly Plan creates a separate membership for that week.
- **Overall Completion:** sum of completed Session memberships divided by sum of Session memberships across the selected weeks. Do not average weekly percentages.
- One-off DailyExtraTask entries do not enter completion percentages. A linked existing Session follows its normal Weekly Plan membership.

### Completion by weekday

Show both:

1. **Actual Completion Count:** Sessions completed and one-off extra tasks recorded on each local weekday, using actual completion date (`completed_at` for Sessions).
2. **Weekday Completion Rate:** Sessions completed on the same weekday they were planned, divided by all retained WeeklyPlanItems planned for that weekday. Use the latest confirmed `planned_date` for an open week and the frozen final date for a closed week. One-off tasks are excluded. Show `N/A` when there is no planned task for a weekday.

### Streak

Show Current Streak and Longest Streak from consecutive local calendar dates with at least one Session completion or one-off completed-task entry. A date with no completion breaks the streak, even if no task was planned. Multiple completions on one date count as one streak day.

## 7. Other MVP scope

Included: four navigation sections; nested checklists; Session difficulty; due dates; weekly plans; Plan Tomorrow drafts; primary/backup activation; extra completed-task logging; the statistics defined above; floating CapyBot.

Excluded: Google Calendar, Focus Blocks, calendar OAuth/APIs, Free Time, Available Time, Estimated Effort, Scheduled Time, capacity/buffer/duration-fit calculations, dependency management, Review Scheduling, AI-created Weekly Plans, multi-user collaboration, integrations with other planning tools, Output Classification, hours-based or composite productivity scores.

## 8. Acceptance criteria

1. The application has `PLAN`, `GOAL`, `STATS`, and `WEEKS`; CapyBot opens as a floating panel without leaving the current page.
2. GOAL supports `Goal → Project → Session`, Session difficulty `easy`/`medium`/`hard` (default `easy`), due dates, and one shared completion status.
3. PLAN presents All Days and Focus Day views of the same Weekly Plan; mode switching does not change assignments.
4. A user can create one official Weekly Plan per week, assign Sessions to days, and confirm a move between days.
5. `Plan Tomorrow` uses every unfinished Session in the confirmed Weekly Plan covering tomorrow, not just Sessions already assigned to tomorrow. If no confirmed plan covers tomorrow, the app asks the user to create it.
6. Candidate ranking follows due date, Session difficulty (`hard` before `medium` before `easy`), current planned date, then original list order; the same input yields the same order.
7. Draft contains up to three Primary and three Backup Sessions, with no invented or duplicate Sessions. An existing unconfirmed draft for tomorrow is refreshed rather than duplicated.
8. Only user confirmation changes Session planned dates. Backups unlock after all selected Primary Sessions are complete; activating backups requires confirmation.
9. Backups already count as Weekly Plan memberships. They enter tomorrow's planned-day statistics only after activation is confirmed.
10. Extra completed tasks link to existing Sessions when possible; otherwise they count toward actual weekday count and streak only.
11. Weekly and overall completion, weekday count/rate, and streak follow Section 6, including immutable past-week results and `Asia/Ho_Chi_Minh` date boundaries.
12. No Calendar/Focus Block access, MonthlyPlan, dependency management, ReviewRecord, or AI-owned candidate ranking is required.
13. The app runs as a local-only Docker Compose stack with one Next.js service and one PostgreSQL service; no login, separate API, worker, or scheduler is required.
14. An elapsed week closes idempotently before request processing at the first request on or after Monday 00:00 local time; its weekly plan membership, final planned dates, completion values, and statistics stay immutable afterward.
15. CapyBot can add, move, or remove a Session in an existing open Weekly Plan only after the user confirms the change in conversation; a closed week rejects the write.

---

