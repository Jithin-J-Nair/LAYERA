# Feature Status Matrix (2026-12-21)

| Capability | Status | Evidence / blocker |
|---|---|---|
| Monorepo/shared types/core packages | IMPLEMENTED | npm workspaces and reusable packages |
| A* graph routing and hard step-free filters | TESTED | Six unit tests; API calculation verified against demo graph; all current graph edges unverified so accessibility route must fail |
| Tokyo facility demo geometry | IMPLEMENTED | 5 levels, 23 synthetic polygons, 5 demonstration directory records, 27 nodes/24 demo edges. Explicitly not actual station geometry and not suitable for directions |
| Official-source provenance research | IN PROGRESS | Official JR East, Tokyo Station City, GRANSTA and First Avenue pages reviewed 2026-12-21; descriptive facts only. GRANSTA terms restrict content reuse; other map reuse permissions remain unknown. No map geometry imported. See `docs/OFFICIAL_SOURCE_RESEARCH.md` |
| Nest API read endpoints | TESTED | TypeScript build and API smoke checks |
| JWT admin login and protected mutation endpoints | IMPLEMENTED | Environment credential bootstrap; no organization/membership isolation |
| JSON fallback persistence | IMPLEMENTED | `data/runtime`; prototype only |
| PostGIS schema | IMPLEMENTED | SQL migration exists; not applied, API not wired to SQL |
| Typed API client | IMPLEMENTED | `packages/api-client/src/index.ts` |
| Interactive 3D explorer | TESTED | Next.js/R3F polygon viewer build, API data load, level selection, selection, explode control, route overlay. Demo geometry only |
| Studio prototype | TESTED | Next build; gated login, content create, source intake, publish, audit interfaces |
| Import pipeline | IN_PROGRESS | GeoJSON and extracted IMDF Unit Polygon data can be staged as UNVERIFIED drafts; PDF/SVG signature identification only. No PDF/SVG extraction, IMDF archive validation, file storage, georeferencing, or publish approval |
| AI provider/tool calling | BLOCKED | no configured model integration; deterministic grounded response only |
| Android app/APK | BLOCKED | Android SDK/Gradle missing; no project/artifact |
| Offline packs | NOT_STARTED | — |
| Docker/PostGIS deployment | BLOCKED | Docker unavailable; no deployment |
| Automated tests | TESTED | `npm test`: 6 passing unit tests; no integration/e2e suites |
| Dependency audit | IN_PROGRESS | `npm audit --omit=dev` reports 0; full audit reports 3 moderate dev-toolchain advisories (`@nestjs/cli`, `glob`, `minimatch`) pending triage |

## Separate completion metrics

**Platform completeness:** early integrated prototype slice (API, 3D web explorer, Studio prototype); not production-complete.

**Spatial-data completeness:** 0 verified geometry, 0 verified tenant positions, 0 verified entrances, 0 verified vertical connections, 0 verified routable areas. Five vertical layers and synthetic fixture records are demonstration-only. Official source coverage: none yet retrieved. Unmapped area/campus extent unknown; licensing restrictions: unknown. No “fully mapped” claim.
