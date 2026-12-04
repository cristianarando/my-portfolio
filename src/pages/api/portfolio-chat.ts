import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { getSecret } from "astro:env/server";
import rawVectorSnapshot from "../../data/portfolio-rag-vectors.json";
import {
  articlePassages,
  corpusFor,
  ragLocales,
  type Locale,
  type Passage,
} from "../../lib/portfolio-rag/corpus";
import { configureProvider } from "../../lib/portfolio-rag/config";
import { createRateLimiter, makePost } from "../../lib/portfolio-rag/http";
import {
  buildLexicalIndex,
  type LexicalIndex,
} from "../../lib/portfolio-rag/retrieve";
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

  const corpora = {} as Record<Locale, Passage[]>;
  const lexicalIndices = {} as Record<Locale, LexicalIndex>;
  for (const locale of ragLocales) {
    const passages = [
      ...corpusFor(locale),
      ...articlePassages(posts, locale, buildAt),
    ];
    corpora[locale] = passages;
    lexicalIndices[locale] = buildLexicalIndex(passages, locale);
  }

  return makePost(
    makeAssistant(provider, {
      reserve: createRateLimiter({
        perIpLimit: 6,
        globalLimit:
          provider?.embeddingModelId === "gemini-embedding-001" ? 5 : 45,
      }),
      getCorpus: (locale) => corpora[locale],
      getLexicalIndex: (locale) => lexicalIndices[locale],
      vectorSnapshot: rawVectorSnapshot as VectorSnapshot,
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
