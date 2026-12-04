# Digital Twin: Public Deployment with Cloudflare Workers AI

This guide covers [My Portfolio PR #5](https://github.com/cristianarando/my-portfolio/pull/5), branch `feat/portfolio-rag`. The public Digital Twin generates answers from Cristian's published portfolio and cites its sources. Visitors do not sign in or supply an API key. The site, domain, and serverless API stay on Vercel; Cloudflare hosts only model inference.

## 1. Prepare a Workers Free account

1. Open [Cloudflare Workers AI](https://dash.cloudflare.com/?to=/:account/workers-ai). Verify that the selected account is on **Workers Free** and follow the [REST API setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/). Do not upgrade the plan, attach a paid inference route, or enable AI Gateway billing for this setup.
2. From **Use REST API**, copy the **Account ID** and create a **Workers AI API Token**. Scope the token to this account; use the template, not a Global API Key. Cloudflare documents `Workers AI - Read` and `Workers AI - Edit` for a manually created token.
3. The current default is [Gemma 4 26B A4B](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) for text and [BGE-M3](https://developers.cloudflare.com/workers-ai/models/bge-m3/) for multilingual embeddings. Gemma is not Gemini. You are calling an open model hosted by Cloudflare, not invoking Google AI Studio. No Ollama installation, GPU, DNS change, or separate Worker deployment is required.
4. Workers Free currently includes **10,000 Neurons per day** across the account, resetting at **00:00 UTC** (8:00 p.m. in Bolivia, on the preceding local date). A Neuron is a compute unit, not a message. Generation and embeddings consume units; the number of replies varies with inputs and outputs. On Workers Free, excess requests fail rather than creating a bill. The same guarantee does not apply after upgrading to Workers Paid. See [pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [provider error codes](https://developers.cloudflare.com/workers-ai/platform/errors/).

## 2. Configure and test Preview before merging

In **Vercel → Project → Settings → Environment Variables**, add the following variables to **Preview**. Scope them to `feat/portfolio-rag` if available. Configure [Deployment Protection](https://vercel.com/docs/deployment-protection) for the initial test.

| Variable                 | Value                                                     |
| ------------------------ | --------------------------------------------------------- |
| `RAG_CLOUDFLARE_ENABLED` | `true`                                                    |
| `CLOUDFLARE_ACCOUNT_ID`  | The Workers Free account ID (32 hexadecimal characters)   |
| `CLOUDFLARE_API_TOKEN`   | Your Workers AI API token, marked as a server-only secret |
| `RAG_CLOUDFLARE_MODEL`   | Optional; defaults to `@cf/google/gemma-4-26b-a4b-it`     |

Do not use a `PUBLIC_` prefix or paste the token into GitHub, screenshots, or chat. Do not put a Gemini key in Production. After saving the variables, **redeploy the Preview**; the existing deployment will not pick them up. If you prefer to test locally, copy `.env.example` to the gitignored `.env.local` and run `pnpm dev`.

### Test the actual visitor experience

| Question                                              | Verify                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| How does FluentTube work?                             | An answer in sentences with a quotation and link to FluentTube, not only a list of sources |
| Which backend skills does Cristian list?              | The Backend skills card supports the answer                                                |
| What did Cristian do at DTIC?                         | The experience citation opens the specific role                                            |
| Which AI credentials has Cristian published?          | Links open the relevant credential tab; courses are not overclaimed as certifications      |
| What did Cristian write about Notes from Underground? | The citation opens the published article                                                   |
| What is Cristian's hourly rate?                       | No answer is invented; the app cannot confirm it                                           |

Repeat two or three questions in Spanish on `/es/`. Test one comparison between two named projects, open the citations, and check their support. If you see only source cards, check the Preview deployment timestamp, flag, account/token scope, and the Workers AI dashboard. A 429 for a daily quota or a temporary capacity limit is not a reason to upgrade. Do not test by deliberately exhausting the real daily budget.

To switch models, choose a compatible text-generation model from the [Workers AI catalog](https://developers.cloudflare.com/workers-ai/models/) that your Free account can run, confirm its terms, change `RAG_CLOUDFLARE_MODEL`, and redeploy Preview. Repeat the bilingual citation checks before promoting the change. Not every catalog model is available on Free, and selecting a model does not change the embedding model.

## 3. Publish in Vercel

1. Once Preview produces acceptable answers, add the three required Cloudflare variables to **Production**. If you tested a model override, set it there too. Choose server-side secret storage for the token and verify that it belongs to the Free account you tested.
2. In [PR #5](https://github.com/cristianarando/my-portfolio/pull/5), review the latest checks, then use **Squash and merge** if you want one clean commit on `main`. Suggested message: `feat(portfolio): add the bilingual Digital Twin`.
3. Confirm that `main` is Vercel's Production Branch and that the deployment for the merged commit reaches **Ready**. If variables were added after merging or changed later, **redeploy Production**.
4. From a signed-out browser, open `https://cristianarando.dev/en/` and `https://cristianarando.dev/es/`. Verify that a visitor receives a generated answer and a valid citation without signing in. A source-card-only response means the search fallback worked, not that generation is live.
5. Check Workers AI usage and Vercel function usage after launch. Do not assume Cloudflare's Free limit covers Vercel. Add a shared application limiter only if real traffic warrants a stricter visitor budget.

## 4. Operate and roll back

- A temporary limit shows available sources and a manual retry timer. When the daily quota is exhausted, the chat says so and stays usable for sources. It does not queue retries or switch to a paid API.
- A local warm-instance throttle limits bursts but is **not** a global or per-visitor cap. The no-overage boundary comes from Workers Free at the account level.
- To disable generation quickly, set `RAG_CLOUDFLARE_ENABLED=false` in Production and redeploy. If a credential is compromised or must stop being used immediately, revoke it at Cloudflare; changing a Vercel variable does not invalidate the token in older deployments. If the application regresses, restore the previous Vercel deployment and revert the Git commit.
- Questions may be processed by the configured AI provider. The portfolio does not persist visitor chats. Do not enter personal data. See [Workers AI data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/).
- Optional Gemini comparison remains local or in a protected Preview only. With the Cloudflare flag off, use `RAG_GEMINI_ENABLED=true` and `GEMINI_API_KEY` in that environment. Public Cloudflare generation never falls back to Gemini.

## 5. Reproduce the checks without credentials

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm check
pnpm test
node scripts/eval-portfolio-rag.ts
pnpm build
pnpm check:build
node scripts/check-portfolio-chat.mjs
node scripts/check-portfolio-chat-workers-ai.mjs
```

The last command uses fake credentials and a mocked Cloudflare API to verify production routing, both languages, citations, and the daily quota state. It never calls Cloudflare. Real account availability and answer quality must be confirmed in Preview using step 2.

References: [Vercel environment variables](https://vercel.com/docs/environment-variables), [Workers AI API](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/), and the [Digital Twin architecture](portfolio-rag.md).
