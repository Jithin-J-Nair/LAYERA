# PostgreSQL/PostGIS backend setup

LAYERA API persistence is PostgreSQL-only. The prior JSON runtime store has been removed from the API path. If `DATABASE_URL` is unset, API startup/mutations fail explicitly; no fixture/runtime JSON fallback is used.

## Docker Compose (recommended)

1. Copy `.env.example` to `.env`; set unique secrets. `POSTGRES_PASSWORD` should be URL-safe for the Compose-generated connection URL. Generate a bcrypt admin hash without storing a plaintext default:

   ```sh
   node -e 'require("bcryptjs").hash(process.argv[1], 12).then(console.log)' 'a-long-unique-password'
   ```

   Set `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, and a random `JWT_SECRET` of at least 32 characters in `.env`. The API bootstraps the first admin and organization once. Existing admin passwords are not overwritten on restart.

2. Start the stack:

   ```sh
   docker compose up --build
   ```

   Compose waits for PostGIS health. The API container runs checksum-verified migrations before starting NestJS. Explorer is on port 3000; Studio on 3001; API on 4000. Stop with `docker compose down`; `docker compose down -v` also deletes the database volume and all persisted data.

## Local Node API

Run PostgreSQL 16 with PostGIS 3.4 (or a compatible server), create database/user `layera`, export `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, and `JWT_SECRET`, then:

```sh
npm install
npm run db:migrate
npm run dev --workspace @layera/api
```

Use `npm run db:migrate` after adding migration files. Applied migration checksums are recorded and immutable; the migrator acquires a PostgreSQL advisory lock to serialize startup. Back up the database before migrations.

## Persistence model

API startup queries the database and loads its in-process read snapshot from relational tables. Mutations write to SQL before updating the local snapshot. Facilities, buildings, levels/floors, places/tenants, space geometries, sources, routing nodes/edges, import review jobs, analytics, audit logs, and immutable map-version snapshots use PostgreSQL. Geometry is stored in `space_geometries` as facility-local SRID 0 geometry; facility centers/bounds use WGS84 SRID 4326. PostGIS spatial indexes are applied by migrations. This app process currently maintains a read-through-at-startup cache; run one API replica until cross-replica cache invalidation is implemented.

No seed data is imported by migrations. The source-controlled Tokyo dataset is synthetic demonstration data and is not automatically loaded into production database. Any demo fixture use must be an explicit, separately reviewed seeding operation.

## Test behavior

`npm test` runs PostgreSQL/PostGIS migration and repository tests in an embedded PGlite/PostGIS WASM database by default. This tests repository SQL and migrations against that embedded implementation; it is **not** a substitute for a smoke test against the production `postgis/postgis` image.

The `.github/workflows/postgres-postgis.yml` job runs the same database integration file with `LAYERA_REAL_PG=1` and `DATABASE_URL` against a PostgreSQL 16 / PostGIS 3.4 service (`postgis/postgis:16-3.4`). In this mode the test uses `pg.Pool` from `DATABASE_URL`, executes migrations twice, exercises HTTP/auth/repository/spatial behavior, and restarts the API to confirm persisted records remain retrievable. The job also executes migrations explicitly, checks installed extension and version details, runs the integration suite and full test suite, and builds API/web/admin. A successful CI run is the evidence for real-server verification; local PGlite results must not be described as such. This sandbox currently has no Docker, `psql`, `postgres`, or `pg_ctl`, so local execution against the exact service image is unavailable. Verify in an environment with Docker:

```sh
docker compose up --build -d db api
# check migration records
# docker compose exec db psql -U layera -d layera -c 'select filename, applied_at from schema_migrations order by filename;'
# API check
curl -fsS http://localhost:4000/api/v1/health
docker compose down
```
