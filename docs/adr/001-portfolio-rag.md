# ADR 001: Hybrid portfolio RAG behind one on-demand Astro route

**Status:** Accepted for protected pilot, not authorized for public generation.

**Context.** The existing Astro site is static, with five supported
locales and with public evidence in project descriptions, cases and experience. Its
normal search works for names but can miss natural questions. The reference project
[Akash Twin](https://github.com/akashpersetti/twin) uses managed AWS inference and a
larger conversation stack. This repository does not need to inherit it.

**Decision.** Keep the current Astro pages static and put one endpoint on Vercel.
Use a positive allowlist, weighted lexical comparison baseline, Gemini embeddings and
reciprocal rank fusion, exact-source validation and evidence-only degradation. Keep
the native modal aligned with the theme and limit the launch to ES/EN. Display
citations and source text instead of speaking as Cristian, and do not store visitor
history. A warm-instance rate guard is explicitly not a global budget. Keep production
generation unavailable until a follow-up ADR addresses access, quota and data terms.

**Alternatives.** Keyword-only is resilient but cannot synthesize or account for
semantic phrasing. Vector-only can underperform on proper names and technical tokens.
A managed RAG stack, vector DB, reranker or multi-agent setup adds operational burden;
evaluate them against a demonstrated retrieval, scale or authorization requirement.
The LLM integration stays behind an injectable adapter so provider choice can change
without a frontend rewrite.

**Consequence.** No chatbot model inference is needed to build or run CI. The public
site can degrade to an honest evidence explorer; the preview is the full end-to-end
RAG exercise after setting the project key. No production activation is implied by
deploying or merging the code.
