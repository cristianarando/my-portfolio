import type { APIRoute } from "astro";
import { getSecret } from "astro:env/server";
import { geminiProvider } from "../../lib/portfolio-rag/gemini";
import { makeAssistant } from "../../lib/portfolio-rag/service";
import { makePost, slidingWindow } from "../../lib/portfolio-rag/http";

export const prerender = false;
let handle: ReturnType<typeof makePost> | undefined;

export const POST: APIRoute = ({ request }) => {
  if (!handle) {
    const preview =
      import.meta.env.DEV || getSecret("VERCEL_ENV") === "preview";
    const key =
      preview && getSecret("RAG_GEMINI_ENABLED") === "true"
        ? getSecret("GEMINI_API_KEY")
        : undefined;
    const model = getSecret("RAG_GEMINI_MODEL")?.trim() || undefined;
    const provider =
      key && (!model || /^gemini-[a-z0-9.-]{1,60}$/.test(model))
        ? geminiProvider(key, model)
        : undefined;
    handle = makePost(makeAssistant(provider, { reserve: slidingWindow(5) }));
  }
  return handle(request);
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
