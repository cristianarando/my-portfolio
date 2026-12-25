# Digital Twin for cristianarando.dev

**Visitor label:** Digital Twin · Ask about Cristian.
**Scope:** Canonical English evidence corpus covering Cristian's public portfolio, `SITE` contact/social/CV links (`src/config/site.ts`), and extended personal profile (`src/data/digital-twin-profile.md`), with automatic visitor-language matching and localized chip rendering across all five supported site languages (`en`, `es`, `de`, `ru`, `ja`).

## Architecture

```mermaid
flowchart LR
    Sources["Portfolio data, SITE contacts, digital-twin-profile.md & English blog/bookshelf"] --> Corpus["Canonical English corpus (1x) + sentence-window chunking"]
    Site["Prerendered Astro pages (5 locales)"] --> Chat["Digital Twin dialog (6-turn context)"]
    Chat -->|"POST /api/portfolio-chat/"| API["Vercel function + per-IP & global rate limiter"]
    Corpus --> Keywords["Precomputed BM25 index (Intl.Segmenter) + soft intent boost"]
    Corpus --> Snapshot["Precomputed Int8 vector snapshot (SHA-256 keyed)"]
    API -->|Enabled| Provider["Cloudflare Workers AI"]
    Provider --> BGE["BGE-M3 query embedding (+ parallel delta fallback if needed)"]
    Snapshot --> Semantic["Cosine ranking"]
    BGE --> Semantic
    Keywords --> Fused["Reciprocal rank fusion + follow-up resolution"]
    Semantic --> Fused
    Fused --> LLM["Gemma 4 generation (non-thinking json_object)"]
    LLM --> Check["Silent verbatim quote verification & chip localization"]
    Check --> Chat
    Keywords -->|"No provider or unavailable"| Chat
```

| Responsibility                          | Module                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------- |
| Public sources and chunking             | `src/lib/portfolio-rag/corpus.ts`                                         |
| Extended personal profile               | `src/data/digital-twin-profile.md`                                        |
| Site-wide contact/social truth          | `src/config/site.ts`                                                      |
| Localized source & CV chips             | `src/lib/portfolio-rag/localize.ts`                                       |
| Int8 vector snapshot & loader           | `src/lib/portfolio-rag/vectors.ts`, `src/data/portfolio-rag-vectors.json` |
| Multilingual BM25 & follow-ups          | `src/lib/portfolio-rag/retrieve.ts`                                       |
| Workers AI transport                    | `src/lib/portfolio-rag/cloudflare.ts`                                     |
| Provider settings and routing           | `src/lib/portfolio-rag/config.ts`                                         |
| Private Gemini transport                | `src/lib/portfolio-rag/gemini.ts`                                         |
| Fallback and citation checks            | `src/lib/portfolio-rag/service.ts`                                        |
| HTTP guard, rate limit & route          | `src/lib/portfolio-rag/http.ts`, `src/pages/api/portfolio-chat.ts`        |
| Multilingual visitor dialog             | `src/components/ui/PortfolioChat.astro`, `src/scripts/portfolio-chat.ts`  |
| Response validation and session storage | `src/scripts/chat-state.ts`                                               |
| Localized chat strings                  | `src/i18n/chat.ts`, `src/i18n/locales/*/chat.ts`                          |
| Offline indexing & evaluation           | `scripts/index-portfolio-rag.ts`, `scripts/eval-portfolio-rag.ts`         |

## Evidence coverage

| Included         | Evidence                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Projects         | Every project in `src/data/projects.ts`, with case studies, technologies, repositories and available demos            |
| Work             | Freelance, QhanaSoft and DTIC, including dates, employment terms, work mode, responsibilities and technologies        |
| Profile          | About, skills, education, GPA/location, reported language levels, and workspace/tools                                 |
| Contact & CV     | Public LinkedIn, GitHub, email, X/Twitter, links hub, and localized PDF CVs sourced directly from `SITE`              |
| Extended profile | Cosmic portfolio symbolism, favorite author & impactful books, sci-fi/horror games, strengths/weaknesses, & interests |
| Credentials      | Published course and credential cards with issuer and date. EF SET is separate from Cambridge exam preparation.       |
| Blog and books   | Published English articles, sentence chunks with overlap, and structured bookshelf status/notes                       |

The index excludes private files, drafts, unpublished articles, external repositories, embedded executable code, hidden site easter eggs, and the contents of external credentials. Published article prose preserves editorial blockquotes without `>` markers and segments paragraphs via `Intl.Segmenter` sentence windows with overlap.

## Retrieval, indexing, and grounding

- **Single canonical English corpus + chip localization:** Instead of duplicating the corpus and embeddings across 5 languages, `corpus.ts` builds a single canonical English corpus (`1x`) that includes `SITE` contact/CV passages and `src/data/digital-twin-profile.md`. Multilingual `@cf/baai/bge-m3` embeddings + Gemma 4 answer any visitor language natively, while `localize.ts` translates chip titles, internal `/${locale}/...` routes, and `SITE.cv[locale]` links at response time.
- **Precomputed vector snapshot:** Static corpus passages are keyed by SHA-256 (`passageHash`) and stored as Int8-quantized embeddings (`@cf/baai/bge-m3`) in `src/data/portfolio-rag-vectors.json`. When populated via `pnpm rag:index`, Vercel cold starts perform **zero** document embedding calls and only embed missing deltas in parallel batches if new content was pushed without re-running the indexer.
- **Multilingual retrieval & compact aliases:** `Intl.Segmenter` tokenizes Latin scripts, Cyrillic, and Japanese while preserving kana dakuten. Precomputed BM25 indices use soft intent boosting (`intentKinds` covering `contact` and `profile` intents alongside portfolio sections) plus compact multilingual aliases so short cross-language questions avoid false follow-up carryover and still work in offline fallback mode.
- **Bounded conversational continuity:** The dialog keeps up to 6 previous user/assistant turns (`{ question, answer, entities }[]`) and recent message bubbles in tab-scoped `sessionStorage` (`portfolio-chat-state-v2`) so following navigation chips across pages does not reset the conversation; clearing the chat or closing the browser tab wipes it. Prior turns are forwarded to the model as chat history alongside the current portfolio evidence, while private-question gates and quote verification still enforce portfolio grounding.
- **Low-latency JSON grounding & silent quote verification:** Workers AI runs Gemma 4 26B A4B with `chat_template_kwargs: { enable_thinking: false }`, `max_tokens: 900`, and `response_format: { type: "json_object" }`. `verifyModelOutput` validates factual answers against exact verbatim quotes inside the retrieved passages before surfacing discreet portfolio navigation or contact/CV chips, omitting chip bars cleanly for personal passages that have no dedicated site page.

## Provider routing and rate limits

- **Public:** Set the Cloudflare flag, account ID, and scoped token in Vercel Production. Cloudflare hosts inference; the portfolio and API route stay on Vercel.
- **Private comparison:** With the Cloudflare flag off, Gemini may be enabled in local development or a protected Preview. It never runs in Vercel Production and is never an automatic backup to Cloudflare.
- **Dual-tier rate limiter:** Protects Workers Free capacity with a per-visitor sliding window (`6` requests/minute per salted SHA-256 hashed IP in a bounded LRU map) plus a global burst ceiling (`45` RPM for Workers AI; `5` RPM for private Gemini comparison).
- **Degraded mode:** No credentials, provider failure, unsupported output, or quota returns useful source cards. A short rate limit shows a manual retry timer; Cloudflare daily quota (`3036`) sets an in-instance UTC midnight cooldown and leaves source navigation active.

## Evaluation

```sh
pnpm test
pnpm rag:index --check
pnpm rag:eval
pnpm build
pnpm check:build
node scripts/check-portfolio-chat.mjs
node scripts/check-portfolio-chat-workers-ai.mjs
```

The build check resolves localized Digital Twin citations against the generated pages and their section IDs. The offline chat check sends the evaluation questions to the compiled API and checks the sources visible to visitors.

To refresh the Int8 BGE-M3 vector snapshot with the Cloudflare credentials in `.env.local`, run

```sh
node --env-file=.env.local scripts/index-portfolio-rag.ts
```

A live embeddings-only retrieval evaluation can also be run:

```sh
RAG_EVAL_LIVE=1 node --env-file=.env.local scripts/eval-portfolio-rag.ts --live-embeddings
```

See the [decision record](adr/001-portfolio-rag.md) and [deployment guide](portfolio-rag-deployment.md).
