# Test report — 2026-12-21

## Current revision verification

- `npm test -- --reporter=dot`: PASS, 20 tests across 3 files.
- `npm run test:db -- --reporter=dot`: PASS, 5 integration tests using the configured real PostgreSQL/PostGIS test service available in this environment. Added coverage verifies multipart upload returns 201, job retrieval keeps staged feature unverified, source download is byte-identical, and the source asset row is persisted.
- `npm run lint`: PASS, API/web/admin TypeScript checks.
- `npm run build`: PASS, admin and web Next.js production builds and API Nest build.
- `git diff --check`: PASS.

A fresh GitHub Actions run for this revision has not been triggered or inspected. The previously recorded Actions run is not evidence for this change. See `PHASE3_VERIFICATION.md` for outstanding feature/release gates.
