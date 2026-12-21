# Test Report (2026-12-21)

- `npm test`: PASS, one file / six tests covering graph routing, duration-vs-distance route choices, verified step-free hard-filter, Japanese search normalization, tenant validation/sanitization, and local GeoJSON staging validation.
- `npm run build --workspace @layera/api`: PASS.
- `npm run build --workspace @layera/web`: PASS, with one CSS autoprefixer warning.
- `npm run build --workspace @layera/admin`: PASS.
- API smoke checks: PASS health, facility list, ramen search; A* STEP_FREE correctly returned `NO_ROUTE` before fixture graph was marked demonstration/unverified. After every fixture edge was marked unverified, step-free behavior is expected to remain unavailable; re-run smoke test after next API rebuild.
- Web proxy smoke: 200 for `/` and `/api/v1/facilities`.
- PostgreSQL/PostGIS, Docker, browser automation, Android, offline, security scan remediation: NOT TESTED/BLOCKED.

Build/test results are not production readiness or station data verification.
