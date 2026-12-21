# Architecture Decisions

- **Monorepo:** npm workspaces for a small shared TypeScript system; avoid separate services until justified.
- **Backend:** NestJS with `/api/v1`; PostgreSQL/PostGIS is required for persistence. The API does not have a JSON fallback.
- **Routing:** Dijkstra over the explicit node/edge graph; no straight-line fallback. A 2D XY heuristic is unsafe while floors may use independent local origins. Accessibility modes require verified step-free edges and exclude stairs/escalators/restricted edges.
- **Spatial data:** local 2D polygon coordinates are explicitly marked approximate; no protected commercial map artwork is bundled or traced as metric geometry.
- **Auth:** environment-configured admin password hash, signed JWT; development fallback signing key only outside production, and API refuses production without a 32-character JWT secret.
- **AI:** no external model without credentials; current endpoint is a deterministic grounded fallback and discloses missing information.
- **Persistence:** SQL repositories and migrations are integration-tested against embedded PGlite/PostGIS. Production container verification and cross-process cache invalidation are still required.
