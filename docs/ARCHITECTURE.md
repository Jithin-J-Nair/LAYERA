# LAYERA Architecture (current implementation)

LAYERA is a TypeScript npm-workspaces monorepo. `apps/api` is a NestJS HTTP API; `packages/shared-types`, `spatial-core`, `navigation-engine`, `validation`, and `api-client` define reusable domain contracts, search/geometry logic, pathfinding, validation, and typed transport. Tokyo Station fixture data is isolated under `data/tokyo-station` with provenance and confidence classifications. The API requires PostgreSQL/PostGIS. On startup it loads a read snapshot from relational tables; supported mutations write SQL before updating the in-process snapshot. Migrations are checksum-tracked and run by the Compose API entrypoint. There is no JSON persistence fallback and migrations do not seed synthetic fixtures. The cache is process-local, so deploy one API replica until invalidation is added.

## Runtime boundaries
- Public reads: facility, levels, spaces, place search/details, scene manifest/level, sources.
- Routing: A* graph engine over fixture nodes and edges; step-free modes filter to verified accessible edges.
- Admin: JWT login (environment-configured admin credentials), role guard, mutations, audit trail, metadata-only import registration, publish version bump.
- Assistant: deterministic, data-grounded answer path; no provider model/tool-calling implementation yet.

## Spatial coordinates
Fixture polygons use local metre-like coordinates and are schematic approximate layout only. Facility lat/lon is the station anchor; interior polygons are not georeferenced metric surveys. Presentation offsets must never alter source elevation.

## Planned
The web Next.js client, Three.js/R3F rendering, Studio, PostgreSQL repositories, and database-backed user/membership authentication are implemented as an early prototype. Capacitor, fully enforced organization isolation, production upload approval, provider-backed AI, offline packs, production-container verification, and deployment/monitoring remain incomplete. See `docs/KNOWN_LIMITATIONS.md` and `docs/STATUS.md`.
