# Digital Twin: Public Deployment with Cloudflare Workers AI

The Digital Twin answers questions about Cristian's published profile, work, projects, blog and bookshelf in all five portfolio languages (`en`, `es`, `de`, `ru`, `ja`). Visitors use the chat button without signing in or supplying an API key. The portfolio calls `POST /api/portfolio-chat/` on Vercel. Cloudflare hosts model inference.

## 1. Prepare a Workers Free account

1. Open [Cloudflare Workers AI](https://dash.cloudflare.com/?to=/:account/workers-ai). Verify that the selected account is on **Workers Free** and follow the [REST API setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). Do not upgrade the plan, attach a paid inference route, or enable AI Gateway billing for this setup.
2. From **Use REST API**, copy the **Account ID** and create a **Workers AI API Token**. Scope the token to this account; use the template, not a Global API Key. Cloudflare documents `Workers AI - Read` and `Workers AI - Edit` for a manually created token.
3. The current default is [Gemma 4 26B A4B](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) (`@cf/google/gemma-4-26b-a4b-it`) with non-thinking JSON output (`enable_thinking: false`, `json_object`) for text and [BGE-M3](https://developers.cloudflare.com/workers-ai/models/bge-m3/) (`@cf/baai/bge-m3`) for multilingual embeddings.
4. Workers Free currently includes **10,000 Neurons per day** across the account, resetting at **00:00 UTC**. On Workers Free, excess requests fail (`3036`) rather than creating a bill.

## 2. Precompute the Int8 vector snapshot (Recommended)

Run `pnpm rag:index --check` offline first. To refresh missing vectors, set the Cloudflare credentials in your local environment file and run the indexer. The indexer writes `src/data/portfolio-rag-vectors.json`.

```sh
test -f .env.local || cp .env.example .env.local
# Fill CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in .env.local
node --env-file=.env.local scripts/index-portfolio-rag.ts
```

Commit the updated `src/data/portfolio-rag-vectors.json` on your branch. If new blog posts or projects are later deployed without re-running `pnpm rag:index`, the API automatically computes delta embeddings only for missing passage hashes.

## 3. Configure and test Preview before merging

In **Vercel → Project → Settings → Environment Variables**, add the following variables to **Preview** for the branch under review. Configure [Deployment Protection](https://vercel.com/docs/deployment-protection) for the initial test.

| Variable                 | Value                                                     |
| ------------------------ | --------------------------------------------------------- |
| `RAG_CLOUDFLARE_ENABLED` | `true`                                                    |
| `CLOUDFLARE_ACCOUNT_ID`  | The Workers Free account ID (32 hexadecimal characters)   |
| `CLOUDFLARE_API_TOKEN`   | Your Workers AI API token, marked as a server-only secret |
| `RAG_CLOUDFLARE_MODEL`   | Optional; defaults to `@cf/google/gemma-4-26b-a4b-it`     |

Do not use a `PUBLIC_` prefix or paste the token into GitHub, screenshots, or chat. Do not put a Gemini key in Production. After saving the variables, **redeploy the Preview**.

### Test the actual visitor experience

| Question                                         | Verify                                                                                  |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| How does FluentTube work?                        | A link to the localized FluentTube page and expandable evidence for generated claims    |
| What did Cristian do at QhanaSoft?               | A link to the fixed-term role and its implementation and support responsibilities       |
| Where can I find his CV?                         | The public PDF in the current page language                                             |
| Follow-up: "Is it open source?"                  | Resolves FluentTube from conversation context and surfaces the verified repository link |
| What experience does Cristian have with FastAPI? | Surfaces relevant projects/skills without being blinded by category filters             |
| Which AI credentials has Cristian published?     | Links open the relevant credential tab; courses are not overclaimed as certifications   |
| Which books are in Cristian's bookshelf?         | Answers from structured bookshelf status and preserves personal reading notes           |
| What is Cristian's hourly rate?                  | No answer is invented; the app refuses without calling generation                       |

Repeat checks on `/es/`, `/de/`, `/ru/`, and `/ja/`. Confirm `pnpm rag:eval` passes offline before promoting.

## 4. Publish in Vercel

1. Once Preview produces acceptable answers, add the Cloudflare variables to **Production** and redeploy.
2. Verify from a signed-out browser across locales that visitors receive cited answers with working source links.
3. Monitor Workers AI and Vercel function usage after launch.

## 5. Operate and roll back

- A per-IP sliding window (`6` requests/minute per hashed IP) prevents a single visitor from blocking other visitors, while a `45` RPM global guard bounds bursts.
- A temporary limit shows available sources and a manual retry timer. Daily quota exhaustion (`3036`) sets an in-instance UTC midnight cooldown and keeps source browsing available.
- To disable generation quickly, set `RAG_CLOUDFLARE_ENABLED=false` in Production and redeploy. Revoke the token in Cloudflare immediately if compromised.

## 6. Reproduce all local checks without credentials

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm check:i18n
pnpm check
pnpm test
pnpm rag:index --check
pnpm rag:eval
pnpm build
pnpm check:build
node scripts/check-portfolio-chat.mjs
node scripts/check-portfolio-chat-workers-ai.mjs
```

References: [Vercel environment variables](https://vercel.com/docs/environment-variables), [Workers AI API](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/), and the [Digital Twin architecture](portfolio-rag.md).
