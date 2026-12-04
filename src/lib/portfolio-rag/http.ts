import { createHash, randomBytes } from "node:crypto";
import { isRagLocale, type Locale } from "./corpus.ts";
import type { ConversationTurn } from "./retrieve.ts";
import type { RagResult } from "./service.ts";

const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };
export const maxQuestionLength = 400;
const maxAnswerLength = 1400;
const maxPayloadBytes = 14000;
const maxHistoryTurns = 6;

export function slidingWindow(limit = 5, period = 60000, now = Date.now) {
  const starts: number[] = [];
  return () => {
    const t = now();
    while (starts.length && starts[0] + period <= t) starts.shift();
    if (starts.length >= limit) {
      return Math.max(1, Math.ceil((starts[0] + period - t) / 1000));
    }
    starts.push(t);
    return 0;
  };
}

export function createRateLimiter({
  perIpLimit = 6,
  globalLimit = 45,
  period = 60_000,
  maxTrackedIps = 512,
  now = Date.now,
}: {
  perIpLimit?: number;
  globalLimit?: number;
  period?: number;
  maxTrackedIps?: number;
  now?: () => number;
} = {}) {
  const salt = randomBytes(16).toString("hex");
  const globalStarts: number[] = [];
  const ipWindows = new Map<string, number[]>();

  const prune = (list: number[], t: number) => {
    while (list.length && list[0] + period <= t) list.shift();
  };

  const keyFor = (clientIp?: string) => {
    const cleaned = clientIp?.trim();
    if (!cleaned) return "anon";
    return createHash("sha256")
      .update(`${salt}:${cleaned}`)
      .digest("hex")
      .slice(0, 16);
  };

  return (clientIp?: string): number => {
    const t = now();
    prune(globalStarts, t);

    const key = keyFor(clientIp);
    const ipStarts = ipWindows.get(key) ?? [];
    prune(ipStarts, t);

    const ipCap =
      key === "anon" ? Math.min(globalLimit, perIpLimit * 2) : perIpLimit;
    if (ipStarts.length >= ipCap) {
      ipWindows.delete(key);
      ipWindows.set(key, ipStarts);
      return Math.max(1, Math.ceil((ipStarts[0] + period - t) / 1000));
    }
    if (globalStarts.length >= globalLimit) {
      return Math.max(1, Math.ceil((globalStarts[0] + period - t) / 1000));
    }

    ipStarts.push(t);
    globalStarts.push(t);
    ipWindows.delete(key);
    ipWindows.set(key, ipStarts);
    while (ipWindows.size > maxTrackedIps) {
      const oldest = ipWindows.keys().next().value;
      if (oldest === undefined) break;
      ipWindows.delete(oldest);
    }
    return 0;
  };
}

export function extractClientIp(request: Request): string | undefined {
  for (const header of [
    "x-vercel-forwarded-for",
    "cf-connecting-ip",
    "x-real-ip",
    "x-forwarded-for",
  ]) {
    const raw = request.headers.get(header);
    if (!raw) continue;
    const first = raw.split(",")[0]?.trim();
    if (first && first.length <= 80) return first;
  }
  return undefined;
}

function parseHistory(raw: unknown): ConversationTurn[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > maxHistoryTurns) return null;
  const turns: ConversationTurn[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      return null;
    const obj = entry as Record<string, unknown>;
    if (
      Object.keys(obj).some(
        (k) => k !== "question" && k !== "answer" && k !== "entities",
      )
    ) {
      return null;
    }
    if (
      typeof obj.question !== "string" ||
      obj.question.length > maxQuestionLength ||
      !obj.question.trim()
    ) {
      return null;
    }
    let answer: string | undefined;
    if (obj.answer !== undefined) {
      if (
        typeof obj.answer !== "string" ||
        obj.answer.length > maxAnswerLength ||
        !obj.answer.trim()
      ) {
        return null;
      }
      answer = obj.answer.trim();
    }
    let entities: string[] | undefined;
    if (obj.entities !== undefined) {
      if (
        !Array.isArray(obj.entities) ||
        obj.entities.length > 5 ||
        !obj.entities.every(
          (id) => typeof id === "string" && /^[a-z0-9-]{1,64}$/.test(id),
        )
      ) {
        return null;
      }
      entities = obj.entities as string[];
    }
    turns.push({
      question: obj.question.trim(),
      ...(answer ? { answer } : {}),
      ...(entities ? { entities } : {}),
    });
  }
  return turns;
}

async function readBounded(request: Request) {
  if (
    Number(request.headers.get("content-length") ?? 0) > maxPayloadBytes ||
    !request.body
  ) {
    return null;
  }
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
    context?: { history?: readonly ConversationTurn[]; clientKey?: string },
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
    ) {
      return error(403, "origin");
    }
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() !== "application/json"
    ) {
      return error(415, "content_type");
    }
    const raw = await readBounded(request);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return error(400, "payload");
    }
    const payload = raw as Record<string, unknown>;
    if (
      Object.keys(payload).some(
        (key) => key !== "question" && key !== "locale" && key !== "history",
      )
    ) {
      return error(400, "payload");
    }
    const { question, locale, history } = payload;
    const parsedHistory = parseHistory(history);
    if (
      !isRagLocale(locale) ||
      typeof question !== "string" ||
      question.length > maxQuestionLength ||
      !question.trim() ||
      parsedHistory === null
    ) {
      return error(400, "payload");
    }
    try {
      const result = await ask(question.trim(), locale, request.signal, {
        history: parsedHistory,
        clientKey: extractClientIp(request),
      });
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
