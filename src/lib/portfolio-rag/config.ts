import {
  cloudflareProvider,
  defaultCloudflareModel,
  isCloudflareModel,
} from "./cloudflare.ts";
import { geminiProvider } from "./gemini.ts";

export function configureProvider(
  get: (key: string) => string | undefined,
  development: boolean,
  fetcher: typeof fetch = fetch,
) {
  if (get("RAG_CLOUDFLARE_ENABLED") === "true") {
    const account = get("CLOUDFLARE_ACCOUNT_ID")?.trim();
    const token = get("CLOUDFLARE_API_TOKEN")?.trim();
    const model = get("RAG_CLOUDFLARE_MODEL")?.trim() || defaultCloudflareModel;
    // An explicitly selected but misconfigured provider must not fall through to Gemini.
    return account &&
      /^[a-f0-9]{32}$/i.test(account) &&
      token &&
      isCloudflareModel(model)
      ? cloudflareProvider(account, token, model, { fetcher })
      : undefined;
  }
  if (
    (development || get("VERCEL_ENV") === "preview") &&
    get("RAG_GEMINI_ENABLED") === "true"
  ) {
    const key = get("GEMINI_API_KEY")?.trim();
    const model = get("RAG_GEMINI_MODEL")?.trim() || undefined;
    if (key && (!model || /^gemini-[a-z0-9.-]{1,60}$/.test(model)))
      return geminiProvider(key, model, fetcher);
  }
  return undefined;
}
