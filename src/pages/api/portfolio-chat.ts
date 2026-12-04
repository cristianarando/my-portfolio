import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { articlePassages, corpusFor } from "../../lib/portfolio-rag/corpus";
import { getSecret } from "astro:env/server";
import { configureProvider } from "../../lib/portfolio-rag/config";
import { makeAssistant } from "../../lib/portfolio-rag/service";
import { makePost, slidingWindow } from "../../lib/portfolio-rag/http";

export const prerender = false;
let handle: Promise<ReturnType<typeof makePost>> | undefined;

async function initialize() {
  const provider = configureProvider(getSecret, import.meta.env.DEV);
  const posts = (await getCollection("blog")).map(({ data, body }) => ({
    ...data,
    body,
  }));
  const buildAt = new Date(import.meta.env.PORTFOLIO_BUILD_AT ?? Date.now());
  const forLocale = (locale: "en" | "es") => [
    ...corpusFor(locale),
    ...articlePassages(posts, locale, buildAt),
  ];
  const corpora = { en: forLocale("en"), es: forLocale("es") };
  const getCorpus = (locale: keyof typeof corpora) => corpora[locale];
  return makePost(
    makeAssistant(provider, { reserve: slidingWindow(5), getCorpus }),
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
