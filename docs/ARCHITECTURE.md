# CapyPlanner — Application Architecture

**Status:** Implemented — the layout below is the current source layout.

## Runtime boundaries

- One Next.js App Router application owns UI, server-side use cases, and persistence.
- PostgreSQL is the only supporting service. Run both through Docker Compose and bind the web app to `127.0.0.1`.
- Drizzle defines the schema and generates reviewed, committed SQL migrations. Apply migrations explicitly; do not auto-migrate at app startup.
- Keep Vilao credentials and database credentials server-side. CapyBot may call only implemented, validated application tools.
- No separate API service, worker, scheduler, authentication service, calendar integration, or background nightly job.

## Source layout

```text
src/
  app/                         Next.js routes, layouts, and page composition
  components/
    app-shell/                 Navigation, projects panel, floating CapyBot entry
    ui/                        Small reusable primitives, without product rules
  features/
    goals/                     Goal, Project, and Session UI and use cases
    weekly-plans/              Weekly board, assignment changes, week closing
    daily-plans/               Candidate ranking, draft, confirmation, backups
    stats/                     Read models and the specified statistics
    capybot/                   Chat UI, provider adapter, and tool schemas
  lib/
    db/                        Drizzle client and transaction helpers
    dates/                     Asia/Ho_Chi_Minh and Monday–Sunday week rules
    validation/                Shared server-side input validation
drizzle/
  schema.ts                    Drizzle schema entry point
  migrations/                  Reviewed SQL migrations
```

Keep each feature cohesive. A feature can have `components/`, `schemas.ts`, `queries.ts`, `actions.ts`, and `service.ts` when needed; create only files that have a real use. Put domain rules in server-side feature services, not React components or generic utility collections. Use Server Actions for UI mutations; add Route Handlers only where a protocol requires them, such as a streaming chat response.

## Dependency direction

```text
app pages → feature UI → feature server actions/use cases → feature queries → db
                                                   ↘ shared date and validation helpers
```

- `components/ui` stays presentational and does not import feature code.
- Features may use shared `lib` helpers, but `lib` must not import a feature.
- CapyBot tools call the same validated application use cases as the UI. They do not implement separate business rules.
- Database models and provider payloads do not pass directly into client components; map them to small view models at the server boundary.

## Testing boundaries

When tests are requested or added during implementation, prioritize pure domain rules first: candidate ranking, week boundaries and close snapshots, completion rates, streaks, and input validation. Keep PostgreSQL integration tests separate from UI component tests. Add a test framework when the app scaffold and first code need it.

## Prototype boundary

`UI/screens/` contains exported HTML, screenshots, and Stitch design tokens for visual reference. Rebuild approved screens as accessible Next.js components; do not copy generated HTML wholesale into the app. Shared logos and CapyBot imagery are in `UI/assets/`. The `UI/stitch-exports/` ZIP files are retained originals, not the canonical editable prototype files.
