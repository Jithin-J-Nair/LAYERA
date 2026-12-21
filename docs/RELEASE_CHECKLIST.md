# Release Checklist

- [ ] Verify official source revisions and licenses; obtain geometry reuse permission.
- [ ] Replace demo station geometry/tenant positions/routing with reviewed source-backed data.
- [ ] Run PostGIS migration and connect API repositories; validate backups and restore.
- [ ] Finish auth/org isolation, upload validation, HTTPS/CORS and security review; clear npm audit issues.
- [ ] Generate OpenAPI; run API, DB, browser E2E, spatial, accessibility and performance tests.
- [ ] Finish Studio geometry editing/review/publish snapshots and rollback.
- [ ] Implement provider-backed grounded AI and evaluate tool policies.
- [ ] Configure Capacitor/Android, build/install/debug APK and test on emulator/device.
- [ ] Verify offline packages and freshness/version handling.
- [ ] Configure observability, alerts, logs, backups and deployment rollback.
- [ ] Record separate platform and spatial coverage report. Do not publish as a wayfinding product until safety-critical routes are verified.

Current status: release is blocked; no production deployment or APK exists.
