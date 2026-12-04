# Digital Twin for cristianarando.dev

**Visitor label:** Digital Twin · Ask about Cristian / Pregunta sobre Cristian.
**Scope:** public portfolio evidence, Spanish and English. The assistant is not Cristian.
No AWS, separate app, database, persistent history, contact automation, or redesign.

## Architecture

```mermaid
flowchart LR
    Sources[Approved public portfolio modules] --> Corpus[Versioned passages per language]
    Site[Prerendered Astro pages] --> Dialog[Digital Twin dialog]
    Dialog -->|POST /api/portfolio-chat/| Route[Vercel function]
    Corpus --> Keyword[Weighted BM25-style search]
    Corpus --> Embed[Gemini document embeddings cached by instance]
    Route --> Keyword
    Route -->|Preview + flag + quota| Query[Gemini query embedding]
    Embed --> Semantic[Cosine ranking]
    Query --> Semantic
    Keyword --> Fuse[Reciprocal rank fusion]
    Semantic --> Fuse
    Fuse --> Generate[Gemini structured answer]
    Generate --> Check[Check IDs, quotations and comparison coverage]
    Check --> Dialog
    Keyword -->|Disabled, unavailable or limited| Dialog
```

| Responsibility                                               | Module                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Public sources and corpus fingerprint                        | `src/lib/portfolio-rag/corpus.ts`                                        |
| Weighted lexical, vector scoring, fusion, evidence selection | `src/lib/portfolio-rag/retrieve.ts`                                      |
| Developer API transport, embeddings, structured generation   | `src/lib/portfolio-rag/gemini.ts`                                        |
| Orchestration and verification                               | `src/lib/portfolio-rag/service.ts`                                       |
| Bounded input, cache controls, local window                  | `src/lib/portfolio-rag/http.ts`                                          |
| Function entry point                                         | `src/pages/api/portfolio-chat.ts`                                        |
| Bilingual mobile/desktop dialog                              | `src/components/ui/PortfolioChat.astro`, `src/scripts/portfolio-chat.ts` |

The corpus is drawn from explicit source types in the portfolio itself:

| Included           | Evidence                                                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projects           | The complete public catalog, individual descriptions, stack, architecture and trade-offs, plus FluentTube features                                                          |
| Work               | Freelance and DTIC, with published dates, responsibilities and technologies                                                                                                 |
| Profile            | About, technical and interpersonal skills, education, reported language levels, and workspace/tools                                                                         |
| Credentials        | All published entries, with issuer, date, description and a link to the exact portfolio card; a record may be training, a badge or a certification, depending on the source |
| Blog and bookshelf | Deployed ES/EN articles, descriptions, FAQs and bounded prose chunks; reading checklists preserve read vs. planned                                                          |

Excluded: unpublished or other-language material, private information, arbitrary repositories,
external credential documents, HTML/MDX components, embedded code and block quotations.
The Markdown prose passed to the model is normalized; a supporting quotation is exact relative
to the normalized chunk. Article chunk IDs are local to a corpus version, while project and
profile IDs remain stable across ordinary edits. Updating the portfolio data and redeploying
also updates the corpus. The chat cannot guarantee every answer or an exhaustive list in a
single reply; the source links take visitors to the complete portfolio section.

The lexical baseline works without credentials. It ranks weighted title and alias terms
alongside the passage. In the enabled preview, Gemini Embedding 001 supplies 256-dimensional
document and query vectors, scored with cosine similarity. The two ranked lists are fused
without treating their raw score scales as interchangeable. A coverage rule preserves
explicitly named projects and rejects a generated comparison that cites only one named
project. The first instance request per locale builds an index with a bounded batch and
warm instances reuse it. A failed batch is not cached. This is not a durable cross-instance
cache; if cold batching drives latency or consumes quota, generate the approved public
vector artifact in a controlled build, version it by corpus fingerprint and model, and
move cache management outside the handler. An exact in-memory search fits this corpus; an approximate nearest-neighbor database is not required.

The model receives **one question** and **up to five passages**, not conversation
history. It emits structured text, passage IDs and supporting excerpts. The server verifies
that IDs are in context and quotations occur verbatim there; link URLs come only from
the local corpus. This does **not** prove that the complete claim is entailed by its
quotation. Review generated outputs manually before considering public enablement.
The initial vector threshold is a tuning value, not a confidence probability.

## Run and review

### No keys needed

```sh
pnpm install --frozen-lockfile
pnpm dev
node --test tests/portfolio-rag.test.ts
node scripts/eval-portfolio-rag.ts
pnpm build
pnpm check:build
```

Open `/es/` or `/en/`. Use the lower-right button to ask about FluentTube, then compare
CrowdSafe with Kerr. The no-key mode returns evidence cards, not generated text.
The chat stays closed on navigation and does not save a transcript to browser storage.
The current tab shows a bounded visible conversation; each message is independent.

The Vercel adapter emits static pages to `.vercel/output/static` and maps the API to one
function. `pnpm preview:secure` inspects **static output only** with local headers. Use
`pnpm dev` or a Vercel Preview to exercise the actual endpoint. No DNS change is needed.

### Private Gemini pilot

1. Create/use a **separate** Google AI Studio project from FluentTube and check model,
   current quota, account billing state and regional terms in that project. Do not
   activate billing just to run the lexical demo.
2. Verify Vercel Deployment Protection and restrict the preview to people you authorize.
   A hard-to-guess URL is not access control. Do not place the key into an unprotected
   Preview environment. If you cannot confirm protection, test locally instead.
3. Set `GEMINI_API_KEY` and `RAG_GEMINI_ENABLED=true` in Vercel **for the protected
   Preview branch only**, then redeploy Preview. `RAG_GEMINI_MODEL` is optional;
   default: `gemini-3.1-flash-lite`. Locally you can use a gitignored `.env.local`
   copied from `.env.example`. Never use a `PUBLIC_` prefix or put the value in
   client code, Git, a pull request, or a screenshot.
4. Try a normal request, a two-project question, an unsupported claim and a sixth
   rapid request. Check citations, readable fallback and the retry timer. Disable
   by removing the flag and redeploying.

**Production mode deliberately remains evidence-only**, even with an enabled secret.
A later release can add public generation after verifying Google terms for the intended
audience, an atomic shared request/generation budget across instances, and privacy and
account limits. Vercel hosting limits and Google API quotas are separate. Consult the
[Google terms](https://aistudio.google.com/docs/terms) and
[Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing): in particular, the
unpaid tier is not appropriate for the global public rollout as-is.

### Quota behavior and privacy

Five assisted requests per rolling minute are allowed **per warm function instance**
in the preview. This is an application guard, not a promise of Gemini's actual quota
or a distributed limiter. Google's account-level 429 remains authoritative across
instances and is also handled. The count includes attempted assisted requests;
embedding and generation models can have different provider quota buckets. The API
returns useful evidence plus a machine-readable pause and `Retry-After` when given;
the UI does not keep spinning or retry on its own. When the interval ends the visitor
can send again. On a provider timeout or error, return lexical evidence, no model error
body. The app does not store the conversation or log questions. The preview warns
not to submit personal data; the provider's data-use and retention terms still apply.
Same-origin request checking reduces browser cross-site triggers but is not
authentication; preview access control is required.

## Evaluation and release gates

- `node scripts/eval-portfolio-rag.ts` runs 20 fixed bilingual queries on the structured profile corpus (article content is supplied by Astro and covered separately in route tests).
  Sixteen have expected entities and four intentionally have no answer. Entity
  recall@5 checks **entity** coverage in retrieved passages, not factual faithfulness.
  No-candidate counts are retrieval diagnostics; they are not model refusal accuracy.
- **Observed on the expanded structured profile:** the lexical baseline retrieved every tagged
  entity for 16/16 answerable cases and returned no candidate for 4/4 out-of-corpus
  questions. This small in-repo set helped tune the baseline; it is not an independent
  benchmark and does not prove a hybrid improvement.
- To compare retrieval modes after provision, run
  `RAG_EVAL_LIVE=1 node --env-file=.env.local scripts/eval-portfolio-rag.ts --live-embeddings`
  with an authorized key. This sends the published corpus and the **fixed test
  questions** to Google. It calls embeddings, not generation. It can consume quota
  or incur charges depending on the account. No live embedding metrics are claimed
  by this initial implementation.
- Keep a blind holdout of paraphrases, missing evidence, comparisons and named
  projects before reporting gains. Review live answer correctness, unsupported
  claims, citations and abstention by hand. Report p50/p95 by cold and warm path,
  fallback rate, and cost based on the provider dashboard. Measure a ranking change
  before adding reranking, a durable index or an agent.

See [ADR 001](adr/001-portfolio-rag.md) for the decision record and the [deployment guide](portfolio-rag-deployment.md) for the owner checklist.
