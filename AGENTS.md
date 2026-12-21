# LAYERA Agent Engineering Guidance

- Inspect existing code and status before changes; work on the current branch only.
- Prefer small cohesive changes. Do not claim work is done until tested.
- Geometry, tenant locations, hours, and accessibility must have provenance and confidence; never invent them.
- Keep original source data immutable. Mark approximate/reconstructed and unverified geometry in the UI and APIs.
- Routes come only from the connected routing graph. Accessibility modes are hard constraints requiring verified edges.
- No secrets in source or browser bundles. Admin mutations require authenticated authorization and audit records.
- Make UI controls functional; disable or label incomplete capabilities rather than faking them.
- Test changed behavior; record blockers and known limits in docs/KNOWN_LIMITATIONS.md.
- Keep APIs facility-generic; Tokyo Station is data, not app logic.
