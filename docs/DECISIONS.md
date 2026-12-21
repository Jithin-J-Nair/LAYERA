# Architecture Decisions

- **Monorepo:** npm workspaces for a small shared TypeScript system; avoid separate services until justified.
- **Backend:** NestJS with `/api/v1`, currently using local fixture JSON and a file-backed dev mutation store; migration schema targets PostgreSQL/PostGIS.
- **Routing:** A* over explicit node/edge graph; no straight-line fallback. Accessibility modes require verified step-free edges and exclude stairs/escalators/restricted edges.
- **Spatial data:** local 2D polygon coordinates are explicitly marked approximate; no protected commercial map artwork is bundled or traced as metric geometry.
- **Auth:** environment-configured admin password hash, signed JWT; development fallback signing key only outside production, and API refuses production without a 32-character JWT secret.
- **AI:** no external model without credentials; current endpoint is a deterministic grounded fallback and discloses missing information.
- **Persistence:** JSON fallback enables local work where Docker/PostGIS is unavailable. PostgreSQL query integration remains required before production deployment.
