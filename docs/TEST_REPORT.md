# Test Report (2026-12-21)

Current backend work verification:

- `npm test`: PASS, 2 files / 12 tests. Includes 4 in-process PostgreSQL/PostGIS integration tests using PGlite + PostGIS WASM.
- Database integration: PASS for migrations 001-003 (apply and checksum-safe rerun), facilities/buildings/floors/shops, PostGIS local geometry persistence and reload, routing nodes/edges, sources, imports, audit records, map-version publish transaction, account organization/role persistence, delete cascades, and invalid geometry/WGS84 constraints.
- API/web/admin production builds: PASS.
- `npm run lint`: PASS across API/web/admin TypeScript projects.
- `npm audit --omit=dev`: PASS, zero known production advisories. Full audit remains 3 moderate development-toolchain advisories (`@nestjs/cli`, `glob`, `minimatch`).
- Docker Compose file parsed as valid YAML with `db`, `api`, `web`, and `admin` services. Docker/PostgreSQL binaries are absent, so the exact `postgis/postgis:16-3.4` production container and application-to-container integration were not run.
- `npm run db:migrate` against an external server was not run because no `DATABASE_URL` is configured. API HTTP smoke/integration tests are not yet implemented.
- No fixture data is migrated or seeded into PostgreSQL.

PGlite exercises real SQL and PostGIS operations in-process but is not a substitute for a smoke test against the production image, network, secrets, or production data volume.
