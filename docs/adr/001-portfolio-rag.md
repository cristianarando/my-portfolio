# ADR 001: Public portfolio RAG behind one on-demand Astro route

**Status:** Accepted for owner-controlled deployment on Workers Free. Not enabled
on a deployment until the owner sets the scoped credentials and feature flag.

**Context.** The public portfolio should answer visitor questions across all five
supported site languages (`en`, `es`, `de`, `ru`, `ja`), not simply return search
results. Keeping pages prerendered limits operational overhead. The application
needs cited generation, bounded conversational follow-ups, a useful degraded
mode, zero runtime index burn on cold starts, and a fixed no-paid-overage path.

**Decision.** Keep Astro and Vercel. Use one on-demand endpoint with public
Cloudflare Workers AI generation on a dedicated Free account, `@cf/baai/bge-m3`
embeddings stored offline as an Int8-quantized SHA-256 snapshot (with parallel
delta fallback for unindexed passages), `Intl.Segmenter`-based multilingual BM25
with soft intent boosting, and reciprocal rank fusion. The default text model is
`@cf/google/gemma-4-26b-a4b-it` with `chat_template_kwargs: { enable_thinking: false }`, `response_format: { type: "json_object" }`, and a 900-token completion limit (because default thinking mode and Cloudflare's `json_schema` compiler stall past 15s on Workers AI). Apply a
dual-tier rate limiter (per hashed IP + provider-aware global burst ceiling).
Cloudflare's account quota (`3036`) enforces the hard no-overage cap until
`00:00 UTC`. Keep Gemini optional for local development or a protected Preview
only; never use it as automatic failover from public Cloudflare generation.
Validate claim source IDs and canonical quotes per claim against retrieved
evidence, support up to 3 bounded follow-up turns in memory on the client, and
never persist visitor conversations.

**Alternatives.** Re-embedding the full corpus on every Vercel cold start wastes
daily Neurons and risks 5.5s timeouts; an external vector DB adds operational
coupling that a ~300-passage static portfolio does not need. Hard boolean scope
filtering blinds cross-category queries; soft intent boosting keeps precision
without losing recall. A global 5-RPM cap allows one visitor to block all others;
hashed per-IP windows isolate visitors without persisting PII.

**Consequence.** The existing site remains statically deployed across all five
locales on Vercel. Generating or refreshing `src/data/portfolio-rag-vectors.json`
via `pnpm rag:index` eliminates runtime indexing overhead, while delta fallback
ensures unindexed content still embeds automatically. Mocked tests prove wiring,
schema conformance, per-IP isolation, and quota fallback; real model output
quality should still be verified in a protected Preview before Production launch.
