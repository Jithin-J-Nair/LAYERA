# Browser E2E failure analysis — run 50783463650

**Inspected revision:** `1880efe390f74c55b04d6a9eea1b33c187f51df4` (`arena/04f6b8e3-layera`).

## Evidence available

- `quality` passed: install, lint, unit tests, spatial validation, and builds all completed.
- `postgres-postgis` passed: the disposable PostgreSQL/PostGIS service initialized, migrations and DB integration tests ran, and builds completed.
- `browser-e2e` initialized its service container, installed dependencies, initialized its isolated PostGIS DB, built the API, installed Chromium, and started `npm run test:e2e`.
- The sole browser spec is `tests/e2e/spatial-workflow.spec.ts`.
- The exact surfaced failure is **`Test timeout of 180000ms exceeded`**. CI annotations do not name a failing locator/assertion or an in-progress test step. This is a test-level timeout, not a reported assertion failure.
- The API, public web and Studio dev servers each reported ready and served their root route in captured annotations. Their captured tails do not contain useful per-request traffic or the E2E progress checkpoints.
- Artifact `playwright-e2e-artifacts` exists (`17430311701`, 35,824,113 bytes), but `gh run download` and `gh run view --log-failed` both fail with EOF while following GitHub's temporary `*.blob.core.windows.net` / `results-receiver.actions.githubusercontent.com` URLs. Those hosts are not reachable from this environment. Therefore screenshots, trace, video, HTML report, full runner log, last executed browser action, console messages and network trace could not be inspected here.
- This sandbox has no installed browser binary/cache (checked before trying local reproduction); only Playwright's test runner package is installed. A browser reproduction cannot be run locally without obtaining Chromium. The earlier attempt to download Playwright Chromium failed with `ECONNRESET` to `cdn.playwright.dev`.

## Finding

**Root cause is not established from available evidence.** The CI run proves the browser test started and exceeded its 180-second test budget, but not whether it stalled in application behavior, a locator/action, a rendering wait, or test orchestration. The prior failure report is insufficient to justify changing application code or increasing timeouts. No E2E change is justified from this evidence alone. Next diagnostic increment should persist a last-checkpoint marker and capture browser request/response failures and per-step timings in the JSON report/annotations so a constrained-runner timeout identifies its exact step; retain the real workflow assertions.

## Follow-up run — 50787722082 (commit `8b60b291ec8b81ffa681f64d59dfad612f8b4a54`)

- `quality` passed, including lint/type checks, unit suite, spatial validation, and production builds.
- `postgres-postgis` passed against the CI PostgreSQL 16 / PostGIS 3.4 service, including migrations and database integration tests.
- `browser-e2e` again failed with **`Test timeout of 180000ms exceeded`**. The API, Studio and public web servers started and returned root routes; this still does not identify which in-test action stalled.
- The browser-job annotation provides no checkpoint/step. CI has uploaded `playwright-e2e-artifacts`, but both runner logs and artifact download failed with EOF from GitHub's temporary results/blob storage URLs. The exact root cause therefore remains **undetermined**, and there is not enough evidence to make a product-code change safely.
- The branch-local browser executable is absent and Docker is unavailable, so this workspace cannot reproduce the PostgreSQL-backed browser run.

The workflow now records step names/checkpoints, console and request failures, page crashes and a redacted page diagnostic attachment. The CI failure reporter now surfaces the last completed Playwright steps and checkpoint names directly in annotations (without dumping page text or response bodies), so a subsequent accessible run can localize the stall. The 180-second timeout and acceptance assertions remain unchanged. This instrumentation is diagnostic only; it does not repair or establish the cause of the timeout.

## Follow-up run — 50788911989 (commit `ef3e5a700620f0eb1e6f24498cf3a3fe9b7ccf39`)

- `quality` passed and CI's dedicated PostgreSQL 16 / PostGIS 3.4 workflow passed migrations, database tests, full tests, and production builds.
- The browser test again hit the unchanged 180-second timeout. This time Playwright step timing in the failure annotation localizes the hang to `create a deterministic synthetic facility and choose its floor` (183,555 ms); the preceding empty-state/authentication step completed in 812 ms. This is more specific than earlier runs but **not yet the actual failing sub-operation** (button click, API call(s), notice, facility selection, or floor selection).
- Artifacts and complete runner logs again could not be fetched due EOF from GitHub results storage. No screenshots or traces were available to inspect. Therefore do not claim an application root cause or fix at this point.
- Follow-up code persists redacted checkpoint and request/response metadata incrementally to the artifact directory, adds checkpoints around create/selection sub-actions, and exposes the last requests from CI annotations. It records no request/response bodies, headers, cookies, or URL query strings. Acceptance assertions and timeout remain unchanged.

## Follow-up run — 50790136372 (commit `a60a06e04992527458b021e9b79536bae1ac6027`)

- `quality` and `postgres-postgis` passed; the real browser job again timed out at 180 seconds.
- The annotation now pinpoints the UI sequence. Authentication completed, then creating the facility returned successfully, the creation notice rendered, and the new facility was active. All create requests completed: facility `201`, building `201`, both floors `201`; subsequent imports, levels, and places requests all returned `200`. No API request was left pending.
- Inspection of `createDemoFacility` and `switchFacility` established the test-side race: creation already sets the new facility active and opens `Import sources`; the test then re-selected that same facility. The change event invoked async `switchFacility`, whose completion resets the tab to `Overview`. Meanwhile the test was waiting for the floor selector inside the now-unmounted Import sources workspace. This explains the long wait; evidence points to test-induced UI navigation, not a database or API stall.
- The test now asserts that the new facility is already the active option, rather than dispatching a redundant selector change, and marks floor-option lookup/selection separately. This preserves the required active-facility and floor-selection assertions. The original 180-second timeout root cause is established as the test-side navigation race. The first rerun after removing that race progressed past facility/floor lookup in 151 ms but exposed a separate immediate locator strict-mode failure: `getByLabel('Floor')` also matched the `Floor-plan file` input. The option lookup progressed after the redundant switch was removed, but exact matching alone then timed out: the nested floor `select`'s computed accessible name included its option labels, so it was not exactly `Floor`. The floor control now declares an explicit `aria-label="Floor"`, making its accessible name deterministic and distinguishing it from the `Floor-plan file` input. The next run passed floor option lookup and selection, upload, save/recovery, 3D preview, review, and first publication. It then failed on a strict heading locator because the public explorer intentionally renders the facility name as both an `h1` and an `h2`; the assertion now targets the semantic `h1` specifically. The original timeout is cleared, but the full workflow still needs a passing browser run; subsequent CI failures are being fixed from their actual annotations rather than by relaxing checks.
- Local reproduction remains blocked by the missing browser binary and Docker, so CI is the verification environment. Previous runner artifact/log downloads still fail with EOF; the step/network annotations supplied the actionable evidence.
