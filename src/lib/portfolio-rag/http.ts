import type { Locale } from "./corpus.ts";
import type { RagResult } from "./service.ts";

const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };
export const maxQuestionLength = 400;
const maxPayloadBytes = 2400;
export function slidingWindow(limit = 5, period = 60000, now = Date.now) {
  const starts: number[] = [];
  return () => {
    const t = now();
    while (starts.length && starts[0] + period <= t) starts.shift();
    if (starts.length >= limit)
      return Math.max(1, Math.ceil((starts[0] + period - t) / 1000));
    starts.push(t);
    return 0;
  };
}
async function readBounded(request: Request) {
  if (
    Number(request.headers.get("content-length") ?? 0) > maxPayloadBytes ||
    !request.body
  )
    return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "",
    count = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      count += part.value.byteLength;
      if (count > maxPayloadBytes) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(part.value, { stream: true });
    }
    return JSON.parse(body + decoder.decode()) as unknown;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}
export function makePost(
  ask: (
    question: string,
    locale: Locale,
    signal: AbortSignal,
  ) => Promise<RagResult>,
) {
  const error = (status: number, code: string) =>
    Response.json({ error: code }, { status, headers });
  return async (request: Request) => {
    if (request.method !== "POST") return error(405, "method");
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    if (
      (origin && origin !== new URL(request.url).origin) ||
      (fetchSite && !["same-origin", "none"].includes(fetchSite))
    )
      return error(403, "origin");
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() !== "application/json"
    )
      return error(415, "content_type");
    const raw = await readBounded(request);
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      return error(400, "payload");
    const payload = raw as Record<string, unknown>;
    if (
      Object.keys(payload).some((key) => key !== "question" && key !== "locale")
    )
      return error(400, "payload");
    const { question, locale } = payload;
    if (
      (locale !== "en" && locale !== "es") ||
      typeof question !== "string" ||
      question.length > maxQuestionLength ||
      !question.trim()
    )
      return error(400, "payload");
    try {
      const result = await ask(question.trim(), locale, request.signal);
      return Response.json(result, {
        headers: {
          ...headers,
          ...(result.notice?.kind === "rate_limited"
            ? { "retry-after": String(result.notice.retryAfterSeconds) }
            : {}),
        },
      });
    } catch {
      return error(503, "unavailable");
    }
  };
}
