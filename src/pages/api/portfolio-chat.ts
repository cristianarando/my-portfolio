import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { getSecret } from "astro:env/server";
import rawProfileMarkdown from "../../data/digital-twin-profile.md?raw";
import rawVectorSnapshot from "../../data/portfolio-rag-vectors.json";
import {
  articlePassages,
  canonicalCorpus,
} from "../../lib/portfolio-rag/corpus";
import { configureProvider } from "../../lib/portfolio-rag/config";
import { createRateLimiter, makePost } from "../../lib/portfolio-rag/http";
import { buildArticleTitleMap } from "../../lib/portfolio-rag/localize";
import { buildLexicalIndex } from "../../lib/portfolio-rag/retrieve";
import { makeAssistant } from "../../lib/portfolio-rag/service";
import type { VectorSnapshot } from "../../lib/portfolio-rag/vectors";

export const prerender = false;
let handle: Promise<ReturnType<typeof makePost>> | undefined;

async function initialize() {
  const provider = configureProvider(getSecret, import.meta.env.DEV);
  const posts = (await getCollection("blog")).map(({ data, body }) => ({
    ...data,
    body,
  }));
  const buildAt = new Date(import.meta.env.PORTFOLIO_BUILD_AT ?? Date.now());

  const corpus = [
    ...canonicalCorpus(rawProfileMarkdown),
    ...articlePassages(posts, buildAt),
  ];
  const lexicalIndex = buildLexicalIndex(corpus, "en");
  const articleTitles = buildArticleTitleMap(posts);

  return makePost(
    makeAssistant(provider, {
      reserve: createRateLimiter({
        perIpLimit: 6,
        globalLimit:
          provider?.embeddingModelId === "gemini-embedding-001" ? 5 : 45,
      }),
      getCorpus: () => corpus,
      getLexicalIndex: () => lexicalIndex,
      vectorSnapshot: rawVectorSnapshot as VectorSnapshot,
      articleTitles,
    }),
  );
}

export const POST: APIRoute = async ({ request }) => {
  handle ??= initialize().catch((error: unknown) => {
    handle = undefined;
    throw error;
  });
  return (await handle)(request);
};

export const ALL: APIRoute = () =>
  Response.json(
    { error: "method" },
    {
      status: 405,
      headers: {
        allow: "POST",
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
      },
    },
  );
