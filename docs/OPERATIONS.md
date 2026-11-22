# Local operations — CapyPlanner

All commands assume the repository root and a `docker compose` stack started from `docker-compose.yml`.

## Start and stop

```bash
cp .env.example .env      # once; set POSTGRES_PASSWORD
docker compose up -d db   # database only
npm install               # once
npm run db:migrate        # apply reviewed migrations explicitly, before starting the app
docker compose up -d --build web
```

The web app is bound to `127.0.0.1:${WEB_PORT:-3000}` only. The database is published on
`127.0.0.1:${POSTGRES_PORT:-5433}` so host-side Drizzle commands work; inside Compose the web
service reaches it as `db:5432`. PostgreSQL data lives in the named volume `capyplanner_pgdata`.

Migrations are never applied automatically at app startup. After pulling a change that adds a
migration, run `npm run db:migrate`, then rebuild/restart the web service.

## Day-to-day launch (Windows)

After the first build above, double-click `start.cmd` or the **CapyPlanner** Desktop shortcut.
It starts Docker Desktop if the engine is down, waits for it, runs `docker compose up -d`, waits
for the web port to answer, then opens the app. Running it while the stack is already up is a
no-op apart from opening the browser.

Both services use `restart: unless-stopped`, so once the stack exists it also comes back by
itself when Docker Desktop starts on login (if Docker is set to launch at login).

Do not commit `start.cmd` changes expecting them to carry data; the script only starts services.

## Backup

Use a named dump file outside the repository (or in `backups/`, which is git-ignored).

```bash
mkdir -p backups
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > "backups/capyplanner-$(date +%Y%m%d-%H%M%S).dump"
```

`sh -c` is needed because `POSTGRES_USER`/`POSTGRES_DB` are set inside the container, not in your
shell. `-Fc` is the custom format, which `pg_restore` can restore selectively. A plain SQL dump
works too (`pg_dump ... > file.sql`).

## Restore

Restoring replaces current data. Take a fresh backup first.

```bash
docker compose stop web                      # avoid writes during restore
docker compose exec -T db dropdb -U capyplanner --if-exists capyplanner
docker compose exec -T db createdb -U capyplanner capyplanner
docker compose exec -T db pg_restore -U capyplanner -d capyplanner --clean --if-exists --no-owner \
  < backups/capyplanner-YYYYMMDD-HHMMSS.dump
docker compose start web
```

`pg_restore` reads from stdin here, so no file has to be copied into the container. For a plain SQL
dump use `psql -U capyplanner -d capyplanner < file.sql` instead.

Restore recreates the schema but not Drizzle's migration ledger row; if `pg_dump` captured the
`drizzle` schema (the default custom dump does), the ledger is restored with it. If it did not,
run `npm run db:migrate` afterwards and confirm it reports no pending migrations.

## Reset for local experimentation (destroys data)

```bash
docker compose down -v      # removes the pgdata volume
docker compose up -d db
npm run db:migrate
```

## Credentials

`.env` is git-ignored. `POSTGRES_PASSWORD`, `DATABASE_URL`, and `VILAO_API_KEY` stay server-side.
Do not add them to tracked files.
