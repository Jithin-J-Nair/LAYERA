# Test report — 2026-12-21

## Current revision verification

- `npm test -- --reporter=dot`: PASS, 20 tests across 3 files.
- `npm run test:db -- --reporter=dot`: PASS, 5 integration tests using the configured real PostgreSQL/PostGIS test service available in this environment. Added coverage verifies multipart upload returns 201, job retrieval keeps staged feature unverified, source download is byte-identical, and the source asset row is persisted.
- `npm run lint`: PASS, API/web/admin TypeScript checks.
- `npm run build`: PASS, admin and web Next.js production builds and API Nest build.
- `git diff --check`: PASS.

Fresh GitHub Actions verification passed for commit `7cad42e`: CI run `50766846392` and real PostgreSQL 16 / PostGIS 3.4 integration run `50766846418`. The integration workflow completed readiness/version checks, migrations, PostGIS/ledger checks, database integration tests, full tests, and production builds. Links: https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50766846392 and https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50766846418. See `PHASE3_VERIFICATION.md` for outstanding feature/release gates.
