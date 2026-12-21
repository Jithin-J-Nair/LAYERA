# Test Report (2026-12-21)

Current verification after official-source research, import-format work, and routing safety gate:

- `npm test`: PASS, 1 file / 8 tests. Added PDF/SVG content-signature detection and extracted IMDF Unit draft conversion tests.
- `npm run build --workspace @layera/api`: PASS.
- `npm run build --workspace @layera/web`: PASS.
- `npm run build --workspace @layera/admin`: PASS.
- `npm run lint`: PASS for API, web, and admin TypeScript workspaces.
- `npm run validate:spatial`: PASS with 0 structural errors and 22 warnings; all station spaces are demonstration fixtures.
- `npm audit --omit=dev`: PASS, 0 known production advisories. Full audit: 3 moderate dev-toolchain advisories (`@nestjs/cli`, `glob`, `minimatch`).
- Routing API now builds its route graph only from verified edges. Current fixture graph has no verified edges, so no route should be returned. HTTP integration smoke test for this change was not run.
- Official website review: successful for the four designated pages and GRANSTA terms page; no PDFs were downloaded and no spatial geometry was imported.
- Postgres/PostGIS, Docker, browser end-to-end, upload scanning, Android, and production security hardening: NOT TESTED/BLOCKED. `npm run db:migrate` requires `DATABASE_URL`; none was configured and Docker/Postgres binaries were unavailable.

Build/test results are not production readiness or station data verification.
