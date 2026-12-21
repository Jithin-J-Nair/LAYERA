# Deployment and local stack

See [`DATABASE.md`](DATABASE.md) for PostgreSQL/PostGIS setup and secrets. The API requires `DATABASE_URL`; migrations run through `npm run db:migrate` locally and automatically before the API starts in Docker Compose. Compose includes PostgreSQL/PostGIS, API, public Explorer, and Studio. The Compose/production image was not executed in this sandbox because Docker and standalone PostgreSQL binaries are absent. Embedded PostGIS integration tests pass but do not substitute for verifying the exact image and production network configuration.

Local apps: API `npm run dev --workspace @layera/api` (port 4000), Explorer `npm run dev --workspace @layera/web` (3000), Studio `npm run dev --workspace @layera/admin` (3001). API reads use a process-start database snapshot; run one API replica until cache invalidation is implemented. No production deployment has been performed.

Before production: supply strong secrets and TLS; apply backups/restore drills; review authorization and organization isolation; configure object storage and upload malware scanning; enable monitoring; verify container DB migrations and CRUD against the production PostGIS image; review remaining 3 moderate development dependency advisories; complete an operational security review. No synthetic Tokyo data is seeded by migrations.
