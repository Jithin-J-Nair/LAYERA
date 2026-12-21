# Phase 3.3 End-to-end spatial publication workflow

## Workflow design

The public facility, building, level, place-search, scene-manifest, and scene-level endpoints use the active immutable spatial publication snapshot. A production deployment with no publication returns an empty facility collection, a not-found response for missing public facility/scene reads, and the web application's no-publication empty state. The legacy in-memory data path is available only when `NODE_ENV` is not `production` and `LAYERA_DEMO_MODE=true`.

Studio uses authenticated facility/level/place administration reads so private draft and operational data never need the public API. The synthetic facility wizard creates a facility explicitly named `LAYERA DEMO FACILITY`, one synthetic building, and two demonstration floors. Synthetic source uploads are classified as `DEMONSTRATION`; this does not make them verified. Arbitrary sources remain `UNKNOWN` licensed and cannot be published without a reviewed open license or permission. The upload-to-publication workflow remains subject to the source license rules in the API.

A published snapshot carries facility/building/level/space properties, stable spatial IDs, metadata, confidence, revision, version, and publication time. Subsequent edits fork a new draft identity rather than modifying an immutable published revision. Migration `006_spatial_metadata.sql` persists space metadata.

## Browser acceptance

`npm run test:e2e` runs Playwright with the public web frontend, Studio, NestJS API, and a real disposable PostgreSQL/PostGIS database. The browser scenario exercises authentication, synthetic facility/floor setup, upload, geometry edit, save/reload recovery, 3D preview, review, approval, publication, public rendering and search/selection, a second revision, and rollback. Failure traces, screenshots, videos, and HTML report are stored in `test-results/` and `playwright-report/`; CI uploads these as `playwright-e2e-artifacts`.

Local prerequisites: initialize an isolated PostgreSQL 16/PostGIS 3.4 database at `DATABASE_URL`, run `npm run db:migrate`, and install Playwright Chromium via `npx playwright install --with-deps chromium`. CI supplies isolated service credentials and migrates before tests.

## Verification status

This document describes intended checks and implementation. It is not evidence that Phase 3.3 acceptance has passed. Record exact test results, database version, CI run/artifact links, and commit SHA only after the corresponding commands have executed successfully. Unit and prior Phase 3.2 results are not substitutes for a successful browser run.
