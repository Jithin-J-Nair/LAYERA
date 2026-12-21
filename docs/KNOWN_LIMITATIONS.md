# Known Limitations / Blockers

- `npm run validate:spatial` now includes a data-completeness summary, but the report only counts the current files and evidence fields; it cannot prove facility-wide completeness or spatial correctness. Current Tokyo fixture report: 0/5 verified tenant records/positions, 0/23 verified geometry features, 5 tenant source records with restricted or unknown reuse licenses, and all 22 explicitly demonstration-marked polygons remain non-navigable.
- Tokyo Station interior model is synthetic DEMONSTRATION data. None of its polygon placements, tenant-zone positioning, level heights, entrance alignment or routing links are verified or suitable for wayfinding. No station completeness claim is made.
- Official pages were reviewed 2026-12-21 for descriptive facts only (see `docs/OFFICIAL_SOURCE_RESEARCH.md`). No map artwork or geometry was copied. GRANSTA site terms prohibit reuse without permission; other official map reuse rights remain UNKNOWN and require permission review.
- PostgreSQL/PostGIS repository and migration path are implemented and exercised against embedded PGlite/PostGIS, but the sandbox has no Docker/standalone PostgreSQL binaries, so the production PostGIS container was not smoke-tested here. API reads use an in-process snapshot loaded at startup; run one API replica until cache invalidation is implemented.
- Database-backed organizations/users/roles exist, with environment bootstrapped first admin and membership-scoped user creation. Broader organization scoping for every facility read/write and database-backed token revocation are not implemented.
- Phase 3 multipart intake is partial, not production release-ready: 10 MiB originals are retained with SHA-256 metadata; GeoJSON stages, restricted SVG outlines extract, but IMDF archives and PDFs are retained without parsing. The limited SVG parser is not standards-complete and rejects arcs. Calibration uses operator-entered similarity control points and does not establish WGS84/survey truth. Existing space persistence is not yet integrated with a dedicated draft approval and immutable publish gate. Details: `PHASE3_VERIFICATION.md`.
- Public web uses interactive Three.js polygons, but no real station geometry, full camera modes, performant LOD/instancing, accessible list alternative, MapLibre, verified indoor position, deep links, route-follow or full bilingual UI.
- Studio is a prototype, not a full spatial editor/import approval/version rollback suite.
- Assistant is deterministic, not LLM-backed; no tool calling, RAG, voice, or provider configuration.
- Capacitor/Android is not configured; SDK not present; no APK/AAB.
- Offline packages not implemented.
- Docker/PostGIS not run in this environment. No deployment performed.
- Full `npm audit` reports 3 moderate dev-toolchain advisories (`@nestjs/cli`, `glob`, `minimatch`); `npm audit --omit=dev` reports zero known production dependency advisories. Keep full audit triage open before release.
