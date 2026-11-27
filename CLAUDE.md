# CapyPlanner

## Project

Single-user personal planning web app using Next.js App Router, TypeScript, PostgreSQL, and Drizzle ORM. Run the web app and PostgreSQL locally with Docker Compose; bind the web port to `127.0.0.1`. Main sections: `PLAN`, `GOAL`, `STATS`, `WEEKS`; CapyBot is a floating assistant.

Read the source-of-truth documents before changing the project:

- `docs/SDD.md` — product requirements, data rules, and MVP scope.
- `docs/DESIGN.md` — interface and interaction requirements.
- `docs/CAPYBOT_SYSTEM_PROMPT.md` — CapyBot behavior.
- `docs/ARCHITECTURE.md` — source layout for the application implementation.

## Decisions to preserve

- GOAL manages `Goal → Project → Session`, and a Session may hold Subtasks at any depth. A Subtask is an ordinary Session, so it counts in Weekly Plans and statistics exactly like any other. There is no Monthly Planner module.
- Users create Weekly Plans. CapyBot may review them and, after explicit user confirmation in conversation, add, move, or remove a Session in an existing open plan; it must not create or replace a plan.
- Use one Next.js application for UI and server-side operations; do not add a separate API service, worker, or scheduler for the MVP.
- Use Drizzle with reviewed, version-controlled SQL migrations. Keep database credentials and the Vilao API key server-side and out of version control.
- The local-only MVP has no user/account system. Do not expose it beyond localhost; remote access and authentication are outside scope.
- Weeks run Monday through Sunday in `Asia/Ho_Chi_Minh`. Before processing a request, idempotently close elapsed weeks and snapshot each WeeklyPlanItem's final confirmed planned date and completion timestamp. Closed plan membership/dates and weekly statistics are read-only and immutable.
- Google Calendar and Focus Blocks are outside the MVP.
- The PLAN page's `Plan Tomorrow` action creates or refreshes one draft from every unfinished Session in the confirmed Weekly Plan that covers tomorrow. Application logic ranks candidates: earlier due date first (overdue dates first), then Session difficulty (`hard`, then `medium`, then `easy`), earlier current planned date, then original list order. Sessions without due dates follow dated candidates. Do not invent dates or scores.
- A draft contains up to three Primary and three Backup Sessions. Backups stay locked until every selected Primary is complete. The user confirms before assignments change. A backup changes its planned date only after activation and confirmation. Never create duplicate Sessions.
- Users may log an extra completed task. Link an existing Session when possible; otherwise store a one-off completion outside GOAL and Weekly Plan.
- One shared completion state per Session. Keep weekly plan membership and past-week results; a completion in a later week does not rewrite an earlier week's result.
- Use `Asia/Ho_Chi_Minh` for calendar-day statistics by default.
- Do not add `Move work`, `End week`, copy/paste plans, dependency management, review scheduling, or productivity scores to the MVP.

## UI rules

- PLAN uses a Projects panel and Weekly Board with All Days and Focus Day modes. Switching modes never changes assignments.
- Use nested checklists: Goal and Project are groups; Session is an actionable checkbox row.
- CapyBot stays a floating panel and does not replace the current page.
- For Daily Plan editing, support removing a suggestion or regenerating the list; avoid arbitrary reordering controls.
- The product UI is English. CapyBot conversation defaults to Vietnamese.
- `UI/screens/` contains standalone Stitch prototypes for reference, not production React components. Shared brand assets live in `UI/assets/`; raw Stitch archives are kept separately.

## Data and AI rules

- A Session has one shared status and `completed_at`. The confirmed planned date belongs to its Weekly Plan item; keep date-change history. `completed_at` records actual completion and is never inferred.
- Weekly Completion is historical. Weekday completion rate uses the latest confirmed planned date. One-off completed tasks count toward actual weekday count and streak, not completion percentages or planned-day denominators.
- Application logic selects/ranks Sessions and persists changes. CapyBot explains supplied results, reviews Weekly Plans, and helps through natural language; after explicit user confirmation it may add, move, or remove a Session in an open plan through the same validated use cases. Never claim a write succeeded until the application confirms it.
- The intended model is `chib/deepseek-v4.1-flash` through Vilao API; verify tool calling with that model before relying on it. Keep credentials in environment variables.
- Keep implementation minimal for one user. Do not introduce services, frameworks, integrations, or features outside the SDD.

## Working rules

- Inspect the repository before proposing implementation changes.
- For changes to architecture, data models, integrations, or core workflows, summarize the requirement and a small plan before broad implementation.
- Preserve user data. Explain impact and get approval before destructive database changes.
- Use Vietnamese for CapyBot/user-facing conversation by default; the product UI is English. Code identifiers may be English.
