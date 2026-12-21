# LAYERA Architecture (current implementation)

LAYERA is a TypeScript npm-workspaces monorepo. `apps/api` is a NestJS HTTP API; `packages/shared-types`, `spatial-core`, `navigation-engine`, `validation`, and `api-client` define reusable domain contracts, search/geometry logic, pathfinding, validation, and typed transport. Tokyo Station fixture data is isolated under `data/tokyo-station` with provenance and confidence classifications. The API currently reads this fixture data and persists administrative changes to `data/runtime` when PostgreSQL is not configured. A PostGIS schema migration is provided, but the current API's PostgreSQL pool may be configured but is not wired into repository queries; all prototype mutations continue to use file-backed runtime JSON—production DB-backed persistence is not complete.

## Runtime boundaries
- Public reads: facility, levels, spaces, place search/details, scene manifest/level, sources.
- Routing: A* graph engine over fixture nodes and edges; step-free modes filter to verified accessible edges.
- Admin: JWT login (environment-configured admin credentials), role guard, mutations, audit trail, metadata-only import registration, publish version bump.
- Assistant: deterministic, data-grounded answer path; no provider model/tool-calling implementation yet.

## Spatial coordinates
Fixture polygons use local metre-like coordinates and are schematic approximate layout only. Facility lat/lon is the station anchor; interior polygons are not georeferenced metric surveys. Presentation offsets must never alter source elevation.

## Planned
A web Next.js client, Three.js/R3F interactive rendering, Studio editor, Capacitor app, PostgreSQL repository layer, authenticated organization memberships, approved geometry importer, provider-backed AI, offline packages, and deployment/monitoring are incomplete. See `docs/KNOWN_LIMITATIONS.md` and `docs/STATUS.md`.
