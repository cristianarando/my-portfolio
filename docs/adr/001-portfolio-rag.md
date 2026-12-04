# ADR 001: Public portfolio RAG behind one on-demand Astro route

**Status:** Accepted for owner-controlled deployment on Workers Free. Not enabled
on a deployment until the owner sets the scoped credentials and feature flag.

**Context.** The public portfolio should answer visitor questions, not simply
return search results. Keeping the site prerendered limits operational overhead.
The application needs generation in English and Spanish, citations, a useful
degraded mode, and a fixed no-paid-overage path. The visitor must not need an
account or a personal API key.

**Decision.** Keep Astro and Vercel. Use one on-demand endpoint with public
Cloudflare Workers AI generation on a dedicated Free account, BGE-M3
embeddings, a weighted lexical baseline and reciprocal rank fusion. The default
text model is Gemma 4 26B A4B; a server-side variable can select another compatible
Workers AI model. Cloudflare's account limit, not the warm-instance app throttle,
blocks consumption when the free allocation runs out. Keep Gemini optional for
local development or a protected Preview only; never use it as automatic failover
from public Cloudflare generation. Validate claim source IDs and exact excerpts
against the retrieved content. Do not store visitor conversations.

**Alternatives.** Keyword-only retrieval is the no-credentials fallback, not the
public launch goal. Vector-only search can miss exact names and technical terms.
Paid Gemini, a second hosting platform, a vector database, and agent workflows
are not prerequisites. A shared application rate limiter may be justified if
quotas are repeatedly exhausted by heavy traffic.

**Consequence.** The existing site remains statically deployed on Vercel. No
Cloudflare Worker, DNS change, training, or local model installation is required.
The owner must verify the Free account and run a real Preview smoke test before
enabling public generation. The no-overage boundary applies to the chosen
Cloudflare plan, not to other independently configured services. Mocked tests
prove wiring and fallback, not the quality of live model output.
