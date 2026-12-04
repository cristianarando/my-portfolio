import type { Vector } from "./retrieve.ts";
import {
  evidencePayload,
  groundingInstruction,
  historyMessages,
  ProviderRateLimit,
  retryAfter,
  type RagProvider,
} from "./provider.ts";
export { ProviderRateLimit, retryAfter, type RagProvider } from "./provider.ts";

export const embeddingModel = "gemini-embedding-001";
export const defaultAnswerModel = "gemini-3.1-flash-lite";
export const dimensions = 256;
const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/";

type Transport = typeof fetch;

export function geminiProvider(
  apiKey: string,
  model = defaultAnswerModel,
  fetcher: Transport = fetch,
): RagProvider {
  if (!/^gemini-[a-z0-9.-]{1,60}$/.test(model)) {
    throw new Error("Invalid model config");
  }
  async function post(
    modelId: string,
    action: string,
    body: object,
    signal: AbortSignal,
  ) {
    const response = await fetcher(`${endpoint}${modelId}:${action}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      redirect: "error",
      signal,
      body: JSON.stringify(body),
    });
    if (response.status === 429) {
      throw new ProviderRateLimit(
        retryAfter(response.headers.get("Retry-After")),
      );
    }
    if (!response.ok) throw new Error("Model provider unavailable");
    return await response.json();
  }
  const embeddingRequest = (
    text: string,
    taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
    title?: string,
  ) => ({
    model: `models/${embeddingModel}`,
    content: { parts: [{ text }] },
    taskType,
    ...(title ? { title } : {}),
    outputDimensionality: dimensions,
  });
  const vector = (x: unknown): Vector => {
    if (
      !Array.isArray(x) ||
      x.length !== dimensions ||
      !x.every((n) => typeof n === "number" && Number.isFinite(n)) ||
      !x.some((n) => n !== 0)
    ) {
      throw new Error("Invalid embedding shape");
    }
    return x;
  };
  return {
    embeddingModelId: embeddingModel,
    async embedDocuments(corpus, signal) {
      const batches: Vector[] = [];
      for (let i = 0; i < corpus.length; i += 40) {
        const requests = corpus
          .slice(i, i + 40)
          .map((p) =>
            embeddingRequest(
              p.text,
              "RETRIEVAL_DOCUMENT",
              `${p.title} · ${p.section}`,
            ),
          );
        const payload = await post(
          embeddingModel,
          "batchEmbedContents",
          { requests },
          signal,
        );
        if (
          !Array.isArray(payload.embeddings) ||
          payload.embeddings.length !== requests.length
        ) {
          throw new Error("Index length mismatch");
        }
        batches.push(
          ...payload.embeddings.map((v: { values: unknown }) =>
            vector(v.values),
          ),
        );
      }
      return batches;
    },
    async embedQuery(question, signal) {
      const payload = await post(
        embeddingModel,
        "embedContent",
        embeddingRequest(question, "RETRIEVAL_QUERY"),
        signal,
      );
      return vector(payload.embedding?.values);
    },
    async generate(question, locale, evidence, signal, history) {
      const payload = await post(
        model,
        "generateContent",
        {
          systemInstruction: {
            parts: [{ text: groundingInstruction(locale) }],
          },
          contents: [
            ...historyMessages(history).map((msg) => ({
              role: msg.role === "assistant" ? "model" : "user",
              parts: [{ text: msg.content }],
            })),
            {
              role: "user",
              parts: [{ text: evidencePayload(question, evidence, history) }],
            },
          ],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 1200,
            responseMimeType: "application/json",
            responseJsonSchema: {
              type: "object",
              required: ["status", "reply"],
              properties: {
                status: {
                  type: "string",
                  enum: ["answered", "conversational", "insufficient_evidence"],
                },
                reply: { type: "string" },
                quotes: {
                  type: "array",
                  maxItems: 3,
                  items: {
                    type: "object",
                    required: ["sourceId", "quote"],
                    properties: {
                      sourceId: { type: "string" },
                      quote: { type: "string" },
                    },
                  },
                },
                claims: {
                  type: "array",
                  maxItems: 3,
                  items: {
                    type: "object",
                    required: ["text", "sourceId", "quote"],
                    properties: {
                      text: { type: "string" },
                      sourceId: { type: "string" },
                      quote: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        },
        signal,
      );
      const candidate = payload.candidates?.[0];
      if (candidate?.finishReason !== "STOP") {
        throw new Error("Incomplete response");
      }
      const text = candidate.content?.parts
        ?.filter((p: { thought?: boolean }) => !p.thought)
        .map((p: { text?: string }) => p.text ?? "")
        .join("");
      if (typeof text !== "string" || text.length > 10000) {
        throw new Error("Invalid response");
      }
      return JSON.parse(text) as unknown;
    },
  };
}
