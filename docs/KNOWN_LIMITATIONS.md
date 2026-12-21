# Known Limitations / Blockers

- Tokyo Station interior model is synthetic DEMONSTRATION data. None of its polygon placements, tenant-zone positioning, level heights, entrance alignment or routing links are verified or suitable for wayfinding. No station completeness claim is made.
- Official site URLs in the source registry are supplied research leads, not retrieved, reviewed or reuse-authorized source assets. Their license/reuse class remains UNKNOWN.
- API's PostgreSQL pool is instantiated but queries still read fixture JSON. PostGIS schema is not applied and DB-backed CRUD is absent.
- File-mode admin changes persist to local `data/runtime`; not production-safe or organization-isolated.
- No actual PDF/image/GIS upload/parser pipeline; source endpoint only registers metadata.
- Public web uses interactive Three.js polygons, but no real station geometry, full camera modes, performant LOD/instancing, accessible list alternative, MapLibre, verified indoor position, deep links, route-follow or full bilingual UI.
- Studio is a prototype, not a full spatial editor/import approval/version rollback suite.
- Assistant is deterministic, not LLM-backed; no tool calling, RAG, voice, or provider configuration.
- Capacitor/Android is not configured; SDK not present; no APK/AAB.
- Offline packages not implemented.
- Docker/PostGIS not run in this environment. No deployment performed.
- Full `npm audit` reports 24 vulnerabilities in the workspace (including development/transitive dependencies); `npm audit --omit=dev` reports zero known production dependency advisories. Keep full audit triage open before release.
