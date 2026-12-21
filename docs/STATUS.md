# Feature Status Matrix (2026-12-21)

| Capability | Status | Evidence / blocker |
|---|---|---|
| Monorepo/shared types/core packages | IMPLEMENTED | npm workspaces and reusable packages |
| Dijkstra graph routing and hard step-free filters | TESTED | Unit/integration coverage; shortest-path uses zero heuristic because floor-local XY origins are not globally aligned; current fixture edges are unverified so step-free route must fail |
| Tokyo facility demo geometry | IMPLEMENTED | 5 levels, 23 synthetic polygons, 5 demonstration directory records, 27 nodes/24 demo edges. Explicitly not actual station geometry and not suitable for directions |
| Official-source provenance research | IN PROGRESS | Official JR East, Tokyo Station City, GRANSTA and First Avenue pages reviewed 2026-12-21; descriptive facts only. GRANSTA terms restrict content reuse; other map reuse permissions remain unknown. No map geometry imported. See `docs/OFFICIAL_SOURCE_RESEARCH.md` |
| Nest API read endpoints | BUILT / DB-backed | API/web/admin builds pass; current API runtime was not started because no database server is available |
| Database-backed login and protected mutation endpoints | IMPLEMENTED | bcrypt users/memberships, env-configured bootstrap admin, role JWTs; facility-level org scoping is incomplete |
| PostgreSQL/PostGIS persistence | IMPLEMENTED / TESTED (embedded) | SQL repository persists facilities/buildings/floors/shops/geometry/routing/sources/imports/audit/analytics; PGlite/PostGIS migration/repository tests pass. Exact Docker PostGIS image not run in this sandbox |
| JSON fallback persistence | REMOVED | API requires DATABASE_URL; migrations do not import or seed fixture JSON |
| Typed API client | IMPLEMENTED | `packages/api-client/src/index.ts` |
| Interactive 3D explorer | TESTED | Next.js/R3F polygon viewer build, API data load, level selection, selection, explode control, route overlay. Demo geometry only |
| Studio prototype | TESTED | Next build; gated login, content create, source intake, publish, audit interfaces |
| Spatial-to-3D revision workflow | PARTIAL / NOT RELEASE-READY | Durable optimistic draft rows, admin review/approval, explicit DEMO/VERIFIED publication checks, immutable snapshots, rollback, Three.js generation and draft/public preview integration; Playwright, strict all-data public gating and production license review still outstanding. See `PHASE3_2_SPATIAL_3D.md` |
| Import pipeline | PARTIAL / NOT RELEASE-READY | Authenticated 10 MiB upload, SHA-256 source asset storage, GeoJSON staging, bounded SVG polygon outline extraction, similarity calibration endpoint, and Studio tracing/review workspace. PDF/IMDF originals retained but not parsed; no full IMDF validation, PDF extraction/rendering, WGS84 workflow, topology suite, approval/immutable publish integration. See `PHASE3_VERIFICATION.md` |
| AI provider/tool calling | BLOCKED | no configured model integration; deterministic grounded response only |
| Android app/APK | BLOCKED | Android SDK/Gradle missing; no project/artifact |
| Offline packs | NOT_STARTED | — |
| Docker/PostGIS deployment | BLOCKED | Docker unavailable; no deployment |
| Facility data completeness report | IMPLEMENTED / TESTED | `npm run validate:spatial` reports verified/unverified tenant positions, missing or mismatched floors/locations, duplicate names, source/licence gaps, and geometry confidence counts; this is a coverage inventory, not proof of spatial accuracy |
| Automated tests | PARTIAL / NOT RELEASE-READY | Local `npm test`: 26 passing tests across 5 files; `npm run lint` and production workspace builds pass. CI run `50790136372` passed `quality` and `postgres-postgis` on commit `a60a06e`, but `browser-e2e` again timed out at 180 seconds. Its diagnostics showed all facility/building/floor API writes and reload requests succeeded. Code inspection identified the timeout's test-induced UI race: redundantly re-selecting the already-active facility asynchronously navigated Studio away from the floor selector the test then awaited. Removing that re-selection exposed two label issues: broad `Floor` matching also matched `Floor-plan file`, while exact matching failed because option text polluted the select's computed accessible name. The floor select now has an explicit accessible label; the workflow has passed through first publication and public facility rendering in a real browser; diagnostics found a strict selected-place locator ambiguity, fixed by targeting its detail `h2`. The second publication/rollback assertions explicitly reload and search public revisions. CI surfaced a real status-persistence bug: editing a loaded demonstration draft reset its verification classification to `UNVERIFIED`, so the publication guard rejected revision two (HTTP 422). Studio now restores the disclosure state from the persisted draft and maintains it on selection/save. This product fix and complete lifecycle remain unverified until a fresh browser run passes. See `docs/E2E_FAILURE_ANALYSIS_50783463650.md`. See `docs/E2E_FAILURE_ANALYSIS_50783463650.md`. |
| Dependency audit | IN_PROGRESS | `npm audit --omit=dev` reports 0; full audit reports 3 moderate dev-toolchain advisories (`@nestjs/cli`, `glob`, `minimatch`) pending triage |

## Separate completion metrics

**Platform completeness:** early integrated prototype slice (API, 3D web explorer, Studio prototype); not production-complete.

**Spatial-data completeness:** 0 verified geometry, 0 verified tenant positions, 0 verified entrances, 0 verified vertical connections, 0 verified routable areas. Five vertical layers and synthetic fixture records are demonstration-only. Official source pages reviewed for descriptive facts; no licensed spatial geometry retrieved or imported. Unmapped area/campus extent unknown; licensing restrictions: unknown. No “fully mapped” claim.
