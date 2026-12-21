# Floor-plan import

> **Phase 3 status (2026-12-21): partial; not release-ready.** The current admin upload endpoint retains signature-checked originals (10 MiB limit) and stages local GeoJSON, extracts a restricted subset of SVG outlines, and supports operator control-point similarity calibration. PDF and IMDF archives are retained without parsing. Review `PHASE3_VERIFICATION.md` before relying on this workflow. and review pipeline

## Current safe intake

`POST /api/v1/admin/floorplans/import` accepts metadata plus either a GeoJSON `FeatureCollection` (`geojson`) or an already-extracted IMDF `Unit` FeatureCollection (`imdfUnits`). GeoJSON polygons and IMDF Unit polygons are validated and stored as **UNVERIFIED** review drafts only. IMDF level IDs must map explicitly to facility levels. MultiPolygon, polygon holes, unknown levels, invalid IDs, invalid coordinates, and unsupported feature types are rejected rather than simplified. The importer does not infer CRS, scale, orientation, elevation, topology, or access rules. It does not publish geometry, create tenant joins, or make routes.

`inspectFloorplanAsset(filename, bytes)` identifies PDF/SVG source assets using signatures and identifies GeoJSON by parsed content. PDF and SVG intake is currently a **source registration/editor handoff**, not automatic geometry extraction: the original licensed asset must be retained in a secure object store (not implemented); an editor must set scale/orientation from approved controls and trace features; all output remains draft until independent review. ZIP/IMDF archive detection is only a candidate check. Archive unpacking, manifest/relationship validation and malware-safe extraction are not implemented. Do not upload ZIPs to the JSON API and assume they were ingested.

## Format support and limits

| Format | Current support | No claim made |
|---|---|---|
| GeoJSON | Polygon FeatureCollection validation and review-draft staging | CRS conversion, metric scale, holes, multipolygons, auto-repair, approval |
| IMDF | Staging of extracted Unit FeatureCollection; explicit level-ID mapping; polygon-only safe subset | ZIP extraction, complete IMDF schema/relationship validation, occupants/fixtures/openings, CRS or correctness |
| PDF | Signature recognition and source/editor workflow planning | PDF parsing, OCR, vector extraction, geometry creation, scale calibration |
| SVG | Signature recognition and source/editor workflow planning | Sanitized SVG upload/storage, path interpretation, geometry creation, scale calibration |

## Required controlled production flow

1. Verify source licence/permission for extraction, modification, derived geometry, and redistribution. Store evidence, source revision, retrieval time, attribution, and checksum.
2. Upload original through authenticated streamed upload to malware-scanned immutable object storage with size limits; do not send large base64 payloads through JSON.
3. Process PDF/SVG/IMDF in isolated, resource-limited workers; reject external references, scripts, decompression bombs, malformed structures, and oversized path/feature counts.
4. Record file checksum, parser version, processing parameters, control points, CRS, units, orientation, scale uncertainty, level mapping, and transformation history.
5. Validate topology and feature semantics. Join tenants only from approved records with stable source IDs and explicit spatial match confidence.
6. Require separate editor and reviewer approvals. Any change to geometry or provenance invalidates prior approval. Publish immutable version snapshots with rollback.
7. Route only over independently field-verified walkable graph edges and operationally confirmed vertical connectors; step-free paths require verified access and availability.

## Tokyo Station status

The official source audit is recorded in `docs/OFFICIAL_SOURCE_RESEARCH.md` and `data/tokyo-station/provenance/research-2026-12-21.json`. It found publicly displayed plan material and factual level/platform descriptions, not open machine-readable geometry. No source map art or derived spatial geometry was copied. GRANSTA's terms restrict reuse; other reviewed map source rights remain unconfirmed. **No real geometry, shop coordinates, or route edges were imported.** Existing fixture geometry remains synthetic demonstration data, visibly identified as such, and is not suitable for wayfinding.
