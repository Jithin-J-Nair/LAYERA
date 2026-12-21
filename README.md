# LAYERA

**Explore reality. Layer by layer.**

LAYERA is a spatial-intelligence platform prototype for interactive facility models and navigation. The current integrated slice includes a NestJS API, TypeScript shared spatial/routing packages, a Next.js + React Three Fiber explorer, and LAYERA STUDIO prototype.

> **Data warning:** Tokyo Station official pages were reviewed for descriptive facts, but no station geometry, shop positions, or routes were imported. Existing shapes, level elevations, tenant placements, and graph connections remain synthetic demonstration fixtures and must not be used for real-world wayfinding. GRANSTA site terms restrict content reuse; permissions for other map content are unconfirmed. See `docs/OFFICIAL_SOURCE_RESEARCH.md`.

## Run locally

Requirements: Node.js 20+, npm, and PostgreSQL 16 + PostGIS 3.4. Copy `.env.example` to `.env`, provide valid database/admin/JWT settings, then run `npm run db:migrate` before starting the API. `docker compose up --build` starts PostGIS, API, Explorer, and Studio with migrations applied automatically. See [database setup](docs/DATABASE.md).

```sh
npm install
npm run db:migrate
npm run dev --workspace @layera/api
npm run dev --workspace @layera/web
npm run dev --workspace @layera/admin
```

The API defaults to port 4000, web to port 3000, Studio to port 3001. Web/Admin rewrite `/api/v1/*` through `API_PROXY_TARGET` (default is local development only). Use `API_PROXY_TARGET` as a server-side destination; no frontend API base URL or credential is baked into production output.

API login requires environment values `ADMIN_EMAIL`, bcrypt `ADMIN_PASSWORD_HASH`, and production `JWT_SECRET` (minimum 32 characters). Example template: `.env.example`. Do not use development fallback in a public deployment.

## Checks

```sh
npm test
npm run build --workspace @layera/api
npm run build --workspace @layera/web
npm run build --workspace @layera/admin
```

PostgreSQL/PostGIS schema and checksum migrations are in `apps/api/migrations/`; see `docs/DATABASE.md`. Docker Compose production-image startup was not run in this environment. The API does not seed or read JSON fixtures for persistence.

## Current capability boundary

The web UI has real interactive 3D polygon meshes, OrbitControls, level switching, selection, presentation-only spatial explode, search, route calculation and a data-grounded deterministic assistant fallback. Studio provides configured-admin login and prototype workflows for directory record creation, source metadata intake, publishing, and audit view. These are not equivalent to a complete production system. See [feature status](docs/STATUS.md), [limitations](docs/KNOWN_LIMITATIONS.md), [test report](docs/TEST_REPORT.md), [data provenance](docs/DATA_PROVENANCE.md), and [deployment](docs/DEPLOYMENT.md).

## Documentation

- Product / architecture: `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`
- Data: `docs/SPATIAL_DATA_MODEL.md`, `docs/TOKYO_STATION_SOURCES.md`, `docs/DATA_PROVENANCE.md`, `docs/DATA_LICENSES.md`
- Feature workflows: `docs/FLOORPLAN_IMPORT.md`, `docs/ROUTING_ENGINE.md`, `docs/AI_SYSTEM.md`, `docs/ADMIN_GUIDE.md`
- Ops: `docs/SECURITY.md`, `docs/DEPLOYMENT.md`, `docs/MOBILE_BUILD.md`, `docs/RELEASE_CHECKLIST.md`
- Engineering: `AGENTS.md`, `docs/ENGINEERING_PRINCIPLES.md`, `docs/ENGINEERING_SKILLS_REVIEW.md`, `docs/REFERENCE_RESEARCH.md`

No APK, production deployment, or fully mapped station data is delivered at this stage.
