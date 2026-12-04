# Digital Twin: Review, Deployment, and Operations

This guide covers [My Portfolio PR #5](https://github.com/cristianarando/my-portfolio/pull/5), branch `feat/portfolio-rag`. The **Digital Twin** answers questions about Cristian's published portfolio and cites its sources. It does not impersonate Cristian or speak on his behalf. The documentation is in English; the visitor interface supports English and Spanish.

## 1. Choose what to deploy

| Environment                     | Visitor experience                                                                             | Configuration                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Local development without a key | Source cards with published excerpts and links                                                 | None                                                                 |
| Protected Vercel Preview        | Hybrid retrieval (keywords and embeddings) followed by Gemini-generated answers with citations | `RAG_GEMINI_ENABLED=true`, `GEMINI_API_KEY`; optional model override |
| Public production after merging | Digital Twin with search and citations, **without Gemini generation**                          | None                                                                 |

**Merging does not enable Gemini in production.** The route explicitly limits generation to local development and Preview. Adding a key to the Production environment will not change that. A public launch with generation needs a separate change covering provider terms and billing, a shared rate limit and spending cap across instances, abuse protection, privacy, and answer quality. Google's terms require a paid service when the API client is offered to users in the EEA, Switzerland, or the United Kingdom. A global portfolio is not a private pilot. Deploying this PR does not itself require upgrading Vercel or enabling Google billing.

## 2. Review the PR before merging

1. Open **Files changed** in the PR. Confirm that GitHub shows passing checks for the latest commit and Vercel marks that commit's Preview **Ready**.
2. Open **View Deployment**. Without configuring a key, open the chat in the bottom-right corner on `/en/` and `/es/`. Check the text input, mobile layout, and source links.
3. Try the following questions. Then repeat a few in Spanish on `/es/` and open at least one citation from each major category.

   | Question                                                      | Expected evidence                                                                                                   |
   | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
   | How does FluentTube work?                                     | The FluentTube project page, not a generic project list                                                             |
   | What does OneLink SaaS do?                                    | The OneLink SaaS project page                                                                                       |
   | Which backend skills does Cristian list?                      | The Backend skills card                                                                                             |
   | What did Cristian do at DTIC? What did he do as a freelancer? | Two distinct experience entries with published dates and responsibilities                                           |
   | Which AI credentials has Cristian published?                  | The credentials tab with the published records; course completion is not automatically a professional certification |
   | What is Cristian's English level?                             | The Languages tab and the reported level, not an independent assessment                                             |
   | What did Cristian write about Notes from Underground?         | The published essay, not an inference about Cristian from a literary quotation                                      |
   | What is Cristian's hourly rate?                               | No published evidence; no invented price                                                                            |

4. Check keyboard navigation: open the chat, close it with Escape, reopen it, then select a source. The relevant card or tab should be visible after the chat closes.

### Optional local verification

Use the Node version required in `package.json` and the pnpm version pinned in `packageManager`.

```sh
git fetch origin
git switch --track origin/feat/portfolio-rag
pnpm install --frozen-lockfile
pnpm lint
pnpm check:i18n
pnpm check
pnpm test
node scripts/eval-portfolio-rag.ts
pnpm build
pnpm check:build
node scripts/check-portfolio-chat.mjs
pnpm dev
```

If the branch already exists locally, use `git switch feat/portfolio-rag` and update it before testing. `pnpm preview:secure` serves only the static output; use `pnpm dev` to exercise the chat endpoint.

## 3. Enable Gemini in a protected Preview

1. In Vercel, open **Settings → Deployment Protection**. Verify that the exact Preview URL requires authentication by opening it in a signed-out browser. If you cannot protect it, test locally instead. An unlisted URL is not access control.
2. In Google AI Studio, use a project separate from FluentTube. Confirm that the generation and embedding models are available, review the active quota, and check your billing status. Google applies quotas per project, not per key.
3. In **Vercel → Project → Settings → Environment Variables**, choose **Preview** and scope the variables to `feat/portfolio-rag`:

   | Variable             | Value                                                                                                                  |
   | -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
   | `RAG_GEMINI_ENABLED` | `true`                                                                                                                 |
   | `GEMINI_API_KEY`     | Your Google AI Studio API key, stored as a server-only secret                                                          |
   | `RAG_GEMINI_MODEL`   | Optional. Defaults to `gemini-3.1-flash-lite`. If unavailable, choose a compatible model ID available to your project. |

   Do not add the key to **Production**, prefix it with `PUBLIC_`, or expose it in Git, screenshots, or chat. For local testing, copy `.env.example` to the gitignored `.env.local` and fill it in on your machine.

4. **Redeploy** the Preview. Existing deployments do not pick up changes to environment variables. Verify protection again, then use the review questions above without entering personal data.
5. Distinguish generated text with citations from the fallback that shows only source cards. Compare each generated claim with its citation: a real excerpt does not necessarily support the whole claim. Try a two-project comparison and several quick requests. At the limit, the UI should show available sources and when to try again instead of spinning. The app allows five assisted turns per rolling minute **per warm function instance**; Google's real quota varies by project and model, and embedding calls may draw from a separate quota.
6. If you see only source cards, confirm the branch-scoped flag and key, the deployment timestamp, and the provider quota. On a provider failure or HTTP 429, source cards are the expected fallback. Do not disable Preview protection or enable billing to troubleshoot without first identifying the cause.

## 4. Merge and verify the production domain

1. Once satisfied with the checks and the Preview, choose **Squash and merge** in GitHub if you want one clean commit on `main`. Suggested message: `feat(portfolio): add the bilingual Digital Twin`. The incremental commits remain available in the PR for review.
2. In Vercel, confirm that `main` is the **Production Branch**. With the Git integration enabled, the merge triggers a production deployment. Wait for **Ready** on the merged commit. No domain or DNS changes are needed.
3. Open `https://cristianarando.dev/en/` and `https://cristianarando.dev/es/`. Verify that the launcher, source cards, and source links work. That verifies public evidence-only mode, not the Gemini pilot.
4. Keep the branch if you still need its protected pilot, or move the pilot to another protected Preview with its own scoped variables. To retire it, remove the flag and key, redeploy, and revoke a dedicated pilot key in AI Studio when no longer needed. Existing deployments do not receive variable changes automatically.
5. If production regresses, restore the previous Vercel production deployment and revert the merge in GitHub so the next build does not reintroduce the feature. The chat does not store conversations and requires no database migration.

## 5. Keep the evidence current

Edit the portfolio's existing content rather than maintaining a second résumé for the assistant. After deploying, ask about the new or changed material in both languages. Article evidence excludes embedded code, components, and block quotations. The chat does not read private files, external repositories, or the contents of credential-verification links. It must not infer salary, availability, tenure, or unpublished credentials.

References: [Vercel environment variables](https://vercel.com/docs/environment-variables), [Deployment Protection](https://vercel.com/docs/deployment-protection), [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), and [Google AI Studio and Gemini terms](https://ai.google.dev/gemini-api/terms). For implementation details, read the [architecture](portfolio-rag.md).
