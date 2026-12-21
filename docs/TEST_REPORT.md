# Test report — 2026-12-21

## Current branch baseline and Phase 1 work

- Branch: `arena/04f6b8e3-layera`, base commit `f95ce470f6a975011aa20342eb9c10b9582af07a`; worktree was clean at audit start.
- `npm ci`: PASS (503 packages installed; 3 moderate full-tree advisories remain).
- `npm run lint`: PASS.
- `npm test -- --reporter=dot`: PASS, 26 tests across 5 files. A regression test first reproduced an incorrect direct route under the former XY A* heuristic, then passed after switching to Dijkstra for graph-cost optimality.
- `npm run test:db -- --reporter=dot`: PASS, 6 embedded PGlite/PostGIS tests; this does **not** substitute for a real PostGIS service run.
- `npm run validate:spatial`: PASS structurally; report now includes data-completeness counts. Tokyo fixture has 5 tenant entries, 0 verified tenant records or positions, 23 geometry features with 0 verified and 22 demonstration-marked, and 5 source-license references that remain restricted or unknown.
- `npm run build`: PASS for admin, API, and public web.
- `npm audit --omit=dev`: PASS, 0 known production dependency vulnerabilities. Full install reports 3 moderate development-toolchain advisories.
- The latest prior CI browser E2E for `4f8c58f` failed after a 180-second timeout. Browser failure remains open; no current-branch browser test has been verified.
- No actual Tokyo Station geometry, directory placements, entrances, or routable paths are available in the repository. Do not use synthetic fixtures for wayfinding.

## Current revision verification

- `npm test -- --reporter=dot`: PASS, 20 tests across 3 files.
- `npm run test:db -- --reporter=dot`: PASS, 5 integration tests using the configured real PostgreSQL/PostGIS test service available in this environment. Added coverage verifies multipart upload returns 201, job retrieval keeps staged feature unverified, source download is byte-identical, and the source asset row is persisted.
- `npm run lint`: PASS, API/web/admin TypeScript checks.
- `npm run build`: PASS, admin and web Next.js production builds and API Nest build.
- `git diff --check`: PASS.

Fresh GitHub Actions verification passed for commit `7cad42e`: CI run `50766846392` and real PostgreSQL 16 / PostGIS 3.4 integration run `50766846418`. The integration workflow completed readiness/version checks, migrations, PostGIS/ledger checks, database integration tests, full tests, and production builds. Links: https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50766846392 and https://github.com/Jithin-J-Nair/LAYERA/actions/runs/50766846418. See `PHASE3_VERIFICATION.md` for outstanding feature/release gates.
