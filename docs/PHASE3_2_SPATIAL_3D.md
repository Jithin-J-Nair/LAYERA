# Phase 3.2 spatial-to-3D pipeline — implementation status

Updated 2026-12-21. This is a partial implementation, not the full Phase 3.2 completion claim.

## Delivered in this iteration

- Migration `005_spatial_revisions.sql`: durable source-linked spatial drafts, original/corrected GeoJSON, calibration and classification, workflow state, revision counter, event history, immutable publication snapshot records, active pointer, and a database trigger preventing snapshot update/delete.
- API saves are optimistic: first create uses no expected revision, edits require the current revision, and stale writes return HTTP 409. Editors can submit; administrators approve and publish/rollback. Approval leaves UNVERIFIED/DEMONSTRATION status unchanged.
- Explicit DEMO vs VERIFIED publication modes. DEMO requires all included records explicitly marked DEMONSTRATION. VERIFIED requires VERIFIED. Any source-linked material whose recorded license is not OPENLY_LICENSED or PERMISSION_GRANTED is rejected. Restrictive/unknown source assets therefore cannot be published.
- Snapshot rollback creates a new immutable publication version, with a previous snapshot as content; it never mutates the original snapshot.
- `packages/spatial-core/src/geometry-3d.ts` provides reusable Three.js slab and wall-boundary generation for polygon rings/holes, stable spatial object IDs, provenance metadata, and an explicit PREVIEW_ONLY default dimensional profile.
- Admin includes an interactive Three.js orbit/zoom preview for edited outlines and workflow controls. Public viewer polls the published snapshot endpoint and renders active publication geometries with the existing floor selection and camera controls when one exists.
- Real PostgreSQL/PostGIS integration coverage exercises revision conflict, review, approval, DEMO publication, immutable snapshot guard, second publication, and rollback. Procedural mesh unit tests cover stable object mapping, holes, resource disposal, and dimension checks.

## Verification performed locally

- `npm run lint`: PASS (API, web and admin TypeScript).
- `npm run build`: PASS (API, web and admin production builds).
- `npm test -- --reporter=dot`: PASS (23 tests across 4 files).
- `npm run test:db -- --reporter=dot`: PASS (6 tests; local PGlite/PostGIS integration).
- Fresh GitHub Actions verification passed for code commit `05183df`: CI run `50769201958`; real PostgreSQL 16 / PostGIS 3.4 run `50769201932`. These ran checkout/install, version readiness checks, all migrations, PostGIS/migration ledger checks, DB integration suite, full tests, and production builds. Links: https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50769201958 and https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50769201932.

## Incomplete / release blockers

- This is not yet an end-to-end browser-tested pipeline. Playwright is not configured and upload-to-public browser workflow has not been executed.
- UI upload-to-draft save is wired, but reload by facility/job is limited and saved source geometry does not create/update the legacy Space/routing model. Existing scene manifest and old facility APIs still expose pre-existing data independently of the new publication system. On facilities with no new spatial publication, the older demo viewer path remains available for backward compatibility; strict global published-only policy is not yet applied.
- Public snapshot display uses generated outlines for active publication rows and API polling, but the full model is not yet reconciled against level/building records for arbitrary vertical metadata. Multiple floor preview staging exists only where spaces have level IDs; a complete revision editing UX, archive management, and role-aware rollback UX require further validation.
- No automated fixture builds a synthetic multi-floor source upload through a browser. Integration tests use clearly named synthetic `DEMONSTRATION` records and no actual station data.
- Public viewer space search/directory lookup still queries the legacy directory model, not the spatial publication snapshot. Selection properties for new published records are limited to snapshot fields.
- License authorization is deliberately fail-closed; no permission review/admin authorization flow is yet implemented to elevate UNKNOWN license metadata.
- Geometry generator creates polygon slab and boundary wall meshes with optional holes; it does not generate semantic interior partitions/openings or extract 3D extrusions from floor plans. Default sizes are normalized/preview-only, not architectural dimensions. No measured performance budget/LOD tuning yet.
- Browser console, GPU context changes, and scene-level disposal have not been tested in an automated browser session. Unit tests explicitly dispose generated geometries; R3F scene unmount disposes geometry by component cleanup.
- Existing routing behavior is unchanged; no new verified routes or station data have been added.

Do not treat this iteration as Phase 3.2 completion. See the parent `PHASE3_VERIFICATION.md` for remaining importer limitations.
