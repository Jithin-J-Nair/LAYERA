# AI System

**Capability status (reviewed 2026-12-21): prototype only; no model/provider integration is configured or verified.** The deterministic response behavior below is not an AI-model feature.

`POST /api/v1/assistant/chat` currently provides deterministic responses from the local directory/level dataset and states when it lacks evidence. No external model, RAG index, structured tool-call provider, voice, or speech service is configured. `AI_PROVIDER_URL` is only used to report configuration state and is not yet an integration. The endpoint must never be represented as a model-backed assistant. Production work requires provider abstraction, strict JSON schemas, allowlisted server-side spatial tools, route-engine delegation, citations to verified records, permission-aware data access, prompt-injection controls, rate limits, privacy review, and evaluation tests.
