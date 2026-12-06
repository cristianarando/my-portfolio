# ADR 001: Public portfolio RAG behind one on-demand Astro route

**Status:** Accepted for owner-controlled deployment on Workers Free. Not enabled
on a deployment until the owner sets the scoped credentials and feature flag.

**Context.** The public portfolio should answer visitor questions across all five
supported site languages (`en`, `es`, `de`, `ru`, `ja`), not simply return search
results. Keeping pages prerendered limits operational overhead. The application
needs cited generation, bounded conversational follow-ups, public `SITE` contact/CV
links, an easily editable personal profile for the Digital Twin, a useful degraded
mode, zero runtime index burn on cold starts, and a fixed no-paid-overage path.

**Decision.** Keep Astro and Vercel. Use one on-demand endpoint with public
Cloudflare Workers AI generation on a dedicated Free account, `@cf/baai/bge-m3`
embeddings stored offline as an Int8-quantized SHA-256 snapshot (with parallel
delta fallback for unindexed passages), `Intl.Segmenter`-based BM25 with soft
intent boosting, and reciprocal rank fusion over a **single canonical English
corpus (`1x`)** combining portfolio data, `SITE` (`src/config/site.ts`),
`src/data/digital-twin-profile.md`, and English articles/bookshelf. Because
BGE-M3 and Gemma 4 handle cross-lingual retrieval and response generation
natively, `src/lib/portfolio-rag/localize.ts` localizes returned chip titles,
internal `/${locale}/...` routes, and `SITE.cv[locale]` links at response time
without duplicating the corpus or vector snapshot 5x. The default text model is
`@cf/google/gemma-4-26b-a4b-it` with `chat_template_kwargs: { enable_thinking: false }`, `response_format: { type: "json_object" }`, and a 900-token completion limit (because default thinking mode and Cloudflare's `json_schema` compiler stall past 15s on Workers AI). Apply a
dual-tier rate limiter (per hashed IP + provider-aware global burst ceiling).
Cloudflare's account quota (`3036`) enforces the hard no-overage cap until
`00:00 UTC`. Keep Gemini optional for local development or a protected Preview
only; never use it as automatic failover from public Cloudflare generation.
Validate claim source IDs and canonical quotes per claim against retrieved
evidence, support up to 6 bounded follow-up turns in tab-scoped `sessionStorage`
on the client, and never persist visitor conversations on the server.

**Alternatives.** Re-embedding the full corpus on every Vercel cold start wastes
daily Neurons and risks 5.5s timeouts; an external vector DB adds operational
coupling that a small static portfolio does not need. Duplicating all passages
and embeddings across all 5 languages inflates vector snapshots and codebase
maintenance 5x when BGE-M3 + Gemma 4 already operate cross-lingually. Hard boolean
scope filtering blinds cross-category queries; soft intent boosting keeps
precision without losing recall. A global 5-RPM cap allows one visitor to block
all others; hashed per-IP windows isolate visitors without persisting PII.

**Consequence.** The existing site remains statically deployed across all five
locales on Vercel. Generating or refreshing `src/data/portfolio-rag-vectors.json`
via `pnpm rag:index` indexes only the canonical English passages (about 5x smaller
than a 5-locale snapshot), while delta fallback ensures unindexed content still
embeds automatically. Non-AI fallback keyword search stays centered on English
plus compact multilingual aliases. Mocked tests prove wiring, schema conformance,
per-IP isolation, contact/profile retrieval, and quota fallback; real model
output quality should still be verified in a protected Preview before Production
launch.
