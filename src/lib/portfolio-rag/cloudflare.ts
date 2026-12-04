import {
  evidencePayload,
  groundingInstruction,
  historyMessages,
  ProviderDailyQuota,
  ProviderRateLimit,
  retryAfter,
  type RagProvider,
} from "./provider.ts";
import type { Vector } from "./retrieve.ts";

export const cloudflareEmbeddingModel = "@cf/baai/bge-m3";
export const defaultCloudflareModel = "@cf/google/gemma-4-26b-a4b-it";

export function isCloudflareModel(model: string) {
  // Hosted models only. Never route this token to third-party provider URLs.
  return /^@(?:cf|hf)\/[a-z0-9][a-z0-9._-]{0,63}\/[a-z0-9][a-z0-9._-]{0,95}$/i.test(
    model,
  );
}

export function nextUtcMidnight(now: number) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return next.getTime();
}

function readVector(raw: unknown): Vector {
  if (
    !Array.isArray(raw) ||
    raw.length < 8 ||
    raw.length > 4096 ||
    !raw.every((n) => typeof n === "number" && Number.isFinite(n)) ||
    !raw.some((n) => n !== 0)
  ) {
    throw new Error("Invalid Workers AI vector");
  }
  return raw as number[];
}

export function cloudflareProvider(
  account: string,
  token: string,
  model = defaultCloudflareModel,
  {
    fetcher = fetch,
    now = Date.now,
  }: { fetcher?: typeof fetch; now?: () => number } = {},
): RagProvider {
  if (!/^[a-f0-9]{32}$/i.test(account) || !token || !isCloudflareModel(model)) {
    throw new Error("Invalid Workers AI configuration");
  }
  const base = `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1`;

  async function post(
    path: "/embeddings" | "/chat/completions",
    body: object,
    signal: AbortSignal,
  ) {
    const response = await fetcher(base + path, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal,
    });
    if (response.status === 429) {
      const detail = (await response.json().catch(() => null)) as {
        errors?: { code?: number }[];
        error?: { code?: number };
      } | null;
      const hasDailyCode =
        Number(detail?.error?.code) === 3036 ||
        (Array.isArray(detail?.errors) &&
          detail.errors.some((error) => Number(error?.code) === 3036));
      if (hasDailyCode) throw new ProviderDailyQuota(nextUtcMidnight(now()));
      throw new ProviderRateLimit(
        retryAfter(response.headers.get("Retry-After"), now()),
      );
    }
    if (!response.ok) throw new Error("Workers AI unavailable");
    return response.json();
  }

  async function embeddings(input: string[], signal: AbortSignal) {
    const payload = (await post(
      "/embeddings",
      { model: cloudflareEmbeddingModel, input },
      signal,
    )) as { data?: { index?: number; embedding?: unknown }[] };
    if (!Array.isArray(payload.data) || payload.data.length !== input.length) {
      throw new Error("Workers AI embedding count mismatch");
    }
    const byIndex = new Map<number, Vector>();
    for (const row of payload.data) {
      if (
        !row ||
        !Number.isInteger(row.index) ||
        row.index === undefined ||
        row.index < 0 ||
        row.index >= input.length ||
        byIndex.has(row.index)
      ) {
        throw new Error("Workers AI invalid embedding index");
      }
      byIndex.set(row.index, readVector(row.embedding));
    }
    const vectors = input.map((_, index) => byIndex.get(index)!);
    if (vectors.some((vector) => vector.length !== vectors[0].length)) {
      throw new Error("Workers AI inconsistent embeddings");
    }
    return vectors;
  }

  return {
    embeddingModelId: cloudflareEmbeddingModel,
    async embedDocuments(corpus, signal) {
      const batches: string[][] = [];
      for (let i = 0; i < corpus.length; i += 32) {
        batches.push(
          corpus
            .slice(i, i + 32)
            .map(
              ({ title, section, text }) => `${title} · ${section}\n${text}`,
            ),
        );
      }
      const vectors: Vector[] = [];
      for (let i = 0; i < batches.length; i += 2) {
        const pair = batches.slice(i, i + 2);
        const results = await Promise.all(
          pair.map((batch) => embeddings(batch, signal)),
        );
        for (const chunk of results) vectors.push(...chunk);
      }
      return vectors;
    },
    async embedQuery(question, signal) {
      return (await embeddings([question], signal))[0];
    },
    async generate(question, locale, evidence, signal, history) {
      const payload = (await post(
        "/chat/completions",
        {
          model,
          stream: false,
          temperature: 0.35,
          max_tokens: 900,
          ...(model === defaultCloudflareModel
            ? {
                response_format: { type: "json_object" },
                chat_template_kwargs: { enable_thinking: false },
              }
            : {}),
          messages: [
            {
              role: "system",
              content:
                groundingInstruction(locale) +
                ' Return only a raw JSON object (no Markdown fences) in one of these shapes: 1) {"status":"answered","reply":"...","quotes":[{"sourceId":"...","quote":"..."}]} for factual answers grounded in the evidence; 2) {"status":"conversational","reply":"...","quotes":[]} for greetings, thanks, memory/meta questions, or light off-topic redirections; 3) {"status":"insufficient_evidence","reply":"...","quotes":[]} when factual evidence is missing.',
            },
            ...historyMessages(history),
            {
              role: "user",
              content: evidencePayload(question, evidence, history),
            },
          ],
        },
        signal,
      )) as {
        choices?: { finish_reason?: string; message?: { content?: unknown } }[];
      };
      const first = payload.choices?.[0];
      const value = first?.message?.content;
      if (
        first?.finish_reason !== "stop" ||
        typeof value !== "string" ||
        value.length > 10000
      ) {
        throw new Error("Incomplete Workers AI response");
      }
      // Tolerate only a single surrounding JSON fence, not additional prose.
      const json = value
        .trim()
        .replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, "$1");
      return JSON.parse(json) as unknown;
    },
  };
}
