# Phase 3 Verification — partial implementation

Updated 2026-12-21. This report distinguishes implemented code from release-gate evidence. Phase 3 is **not complete**. The verification counts below describe the earlier Phase 3 verification revision, not the latest branch-wide suite; current counts and CI state are recorded in `docs/STATUS.md`.

## Implemented in this change

- Admin-only/editor-only multipart source upload, limited to 10 MiB / one file; content signature and declared MIME/extension checks for GeoJSON, SVG, PDF, and ZIP-shaped IMDF sources.
- Original bytes persisted separately in PostgreSQL `source_assets`, keyed by SHA-256, filename/format/license metadata, with authenticated download and `nosniff` response headers.
- GeoJSON FeatureCollection staging with facility level validation; original remains immutable and staged geometry is marked unverified.
- Restricted SVG polygon extraction, source outline review, manual SVG-viewbox control point calibration with residual metadata, and a canvas-based outline/tracing workspace with undo/redo, type/name editing, and draft API persistence.
- Migration `004_source_assets.sql`; real PostgreSQL/PostGIS integration test exercises upload/status 201, staged job retrieval, byte-for-byte original download, and stored checksum row.
- Similarity calibration and local geographic helpers in spatial-core; SVG parser and calibration unit tests.

## Verification performed

- `npm test -- --reporter=dot`: 20 tests passed, 3 test files.
- `npm run test:db -- --reporter=dot`: 5 tests passed against the configured real PostgreSQL/PostGIS integration service in this environment; upload retains exact source and metadata.
- `npm run lint`: passed API, web, and admin TypeScript checks.
- `npm run build`: admin, API, and web production builds passed.
- Fresh GitHub Actions runs for commit `7cad42e` passed: CI run `50766846392`; real PostgreSQL/PostGIS integration run `50766846418` (workflow configured with PostgreSQL 16 / PostGIS 3.4). The integration job ran service readiness/version checks, all migrations, PostGIS/ledger checks, DB integration tests, full tests, and production builds. See https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50766846418 and https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50766846392.

## Known release blockers / not implemented

- No end-to-end draft approval, immutable publish snapshot from reviewed spatial entities, rollback, or strict public-viewer gating specifically wired to this upload/reconstruction workflow. Existing publish behavior is not evidence of this gate.
- The workspace saves spatial edits through the existing space endpoint; it does not store editor undo history or complete draft edits in a dedicated canonical source-linked geometry schema. Vertex drag and tracing are usable, but source provenance linkage, holes, full topology repair, and concurrency/version controls are incomplete.
- IMDF ZIP is signature-checked and retained, not decompressed, validated against official OGC IMDF schema/relationships, or staged.
- PDF is retained only; raster rendering, vector extraction, page selection, safe preview, and scale calibration are not implemented.
- SVG parser is deliberately bounded and not standards-complete: arcs, nested CSS/style effects, clipping/masks, all shape types, robust XML well-formedness and complete hole semantics are unsupported. SVG path curves are sampled approximately.
- SVG calibration currently only supports 2D similarity and stores operator-provided source/target control pairs; it does not infer source CRS, verify geodetic truth, produce uncertainty covariance, or provide full WGS84 projection/control workflow. GeoJSON CRS transformation and broad topology validation are incomplete.
- No reusable end-to-end 3D geometry generation/performance benchmarks or all camera-mode/explosion requirements are verified by this change.
- No verified licensed Tokyo Station geometry or tenant-placement data has been introduced. Synthetic fixtures remain test-only.
- Revisit database asset byte storage/retention policy and backup implications for production deployments.

Do not declare Phase 3 released until the missing items are implemented, measured, documented, and a fresh CI run verifies the complete PostgreSQL/PostGIS integration path.
