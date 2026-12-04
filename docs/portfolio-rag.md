# Digital Twin for cristianarando.dev

**Visitor label:** Digital Twin · Ask about Cristian.
**Scope:** Public portfolio evidence in English and Spanish. The assistant answers
about Cristian, not as Cristian. It does not act on anyone's behalf.

## Architecture

```mermaid
flowchart LR
    Sources[Published portfolio and blog] --> Corpus[Versioned evidence per language]
    Site[Prerendered Astro pages] --> Chat[Bilingual chat dialog]
    Chat -->|POST /api/portfolio-chat/| API[Vercel function]
    Corpus --> Keywords[Weighted keyword search]
    Corpus --> Vectors[Cached document embeddings]
    API -->|Enabled| Provider[Cloudflare Workers AI]
    Provider --> BGE[BGE-M3 query embeddings]
    Vectors --> Semantic[Cosine ranking]
    BGE --> Semantic
    Keywords --> Fused[Reciprocal rank fusion]
    Semantic --> Fused
    Fused --> LLM[Gemma 4 generation]
    LLM --> Check[Verify citation ID and quotation]
    Check --> Chat
    Keywords -->|No provider or temporarily unavailable| Chat
```

| Responsibility                 | Module                                                                   |
| ------------------------------ | ------------------------------------------------------------------------ |
| Public sources and fingerprint | `src/lib/portfolio-rag/corpus.ts`                                        |
| Keyword/vector ranking         | `src/lib/portfolio-rag/retrieve.ts`                                      |
| Workers AI transport           | `src/lib/portfolio-rag/cloudflare.ts`                                    |
| Provider settings and routing  | `src/lib/portfolio-rag/config.ts`                                        |
| Private Gemini transport       | `src/lib/portfolio-rag/gemini.ts`                                        |
| Fallback and citation checks   | `src/lib/portfolio-rag/service.ts`                                       |
| HTTP guard and API route       | `src/lib/portfolio-rag/http.ts`, `src/pages/api/portfolio-chat.ts`       |
| Bilingual visitor dialog       | `src/components/ui/PortfolioChat.astro`, `src/scripts/portfolio-chat.ts` |

## Evidence coverage

| Included       | Evidence                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------ |
| Projects       | All 10 public projects, including descriptions, stack, architecture, trade-offs and lessons      |
| Work           | Freelance and DTIC roles, with the published dates, responsibilities and technologies            |
| Profile        | About, skills, education, reported language levels and workspace/tools                           |
| Credentials    | All 24 published training records or credentials, with issuer, date and links to portfolio cards |
| Blog and books | Deployed English/Spanish articles, excerpts, FAQs, and published reading statuses                |

The index excludes private files, drafts, unpublished articles, external
repositories, embedded executable code, and the contents of external credentials.
Projects and profile fields are taken from the existing site modules. Published
article prose is normalized into bounded snippets. Deploying an update to the
public content updates its corpus fingerprint.

Keyword matching handles technical terms and names; multilingual embeddings handle
paraphrases. The two lists are fused before passing at most five passages to the
model. BGE-M3 indexes document embeddings in batches, cached per locale and corpus
version inside a warm instance. This is not a persistent or cross-instance index.
The semantic threshold is a tuning value, not a probability.

The model receives one question and selected passages, not personal records,
browse tools, actions, or conversation history. The server only accepts known
citation IDs and exact excerpts. This proves that the excerpt exists in the
retrieved evidence, not that it supports every word of a claim. Missing evidence
should produce an abstention. Named comparisons need evidence for all named projects.

## Provider routing and quota

- **Public:** Set the Cloudflare flag, account ID, and scoped token in Vercel Production.
  Cloudflare hosts the inference; the portfolio and the API route stay on Vercel.
  Defaults: Gemma 4 26B A4B for generation, BGE-M3 for retrieval.
- **Private comparison:** With the Cloudflare flag off, Gemini may be enabled in
  local development or a protected Preview. It never runs in Vercel Production
  and is never an automatic backup to Cloudflare.
- **Degraded mode:** No credentials, provider failure, unsupported output, or quota
  can return useful source cards. A short rate limit shows a manual retry timer.
  Cloudflare daily exhaustion is shown separately; no countdown or automatic retry.
  A warm instance remembers the daily reset and stops calling Cloudflare until then.
- **Cost boundary:** The local five-turn rolling limit is per warm instance, not a
  global budget or per-user promise. The Cloudflare Workers Free account's daily
  quota is the hard provider-side boundary. Do not enable a paid plan, unified
  billing, or credit-based routing for this design. Vercel's own quotas are separate.
- **Privacy:** The application does not persist conversations or include questions
  in its logs. Visitors are told not to submit personal details. The selected
  provider processes the transient question and public evidence; see its data terms.

## Evaluation

```sh
pnpm test
node scripts/eval-portfolio-rag.ts
pnpm build
pnpm check:build
node scripts/check-portfolio-chat.mjs
node scripts/check-portfolio-chat-workers-ai.mjs
```

The 20 fixed offline cases measure structured-profile entity coverage, not factual
accuracy or the full blog corpus. The compiled-function smoke tests exercise the
public endpoint without secrets; the Workers AI variant injects synthetic
responses to verify English and Spanish citations and quota fallback, not live
model quality. A protected Preview with real credentials is the release gate.

A deliberate live embeddings-only comparison can be run with a configured
provider in `.env.local`:

```sh
RAG_EVAL_LIVE=1 node --env-file=.env.local scripts/eval-portfolio-rag.ts --live-embeddings
```

The live evaluation spends provider quota and sends the curated structured corpus
and fixed test questions, but generates no answers. Record blind retrieval recall,
citation support, abstention quality, and cold/warm latency before reporting
improvements.

See the [decision record](adr/001-portfolio-rag.md) and
[deployment guide](portfolio-rag-deployment.md).
