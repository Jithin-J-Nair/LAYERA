# Data Provenance Registry

Registry file: `data/tokyo-station/provenance/sources.json`. Every source lead has organization, URL, unretrieved retrieval date (`null`), unknown reuse status, unverified confidence/geometry accuracy, processing method, and notes. There are no imported production sources. Current fixture geometry/tenant zones/levels/routing are synthetic demonstrations and are not derived from official maps. Before accepting any new datum, require source URL, retrieval timestamp, revision, license class, permission status, confidence, geometric accuracy, and reproducible processing method. No protected artwork is redistributed.

## Phase 3 source uploads (partial implementation)

Authenticated floor-plan uploads are retained as immutable source bytes in PostgreSQL with SHA-256, detected format, declared MIME, sanitized filename, uploader, import job, and a license field defaulting to `UNKNOWN`. The upload itself does not establish permission to reuse, coordinate correctness, survey accuracy, or publication approval. Corrected geometry must remain separate from source assets. PDF and IMDF archives are retained but not parsed in this version. See `PHASE3_VERIFICATION.md`.
