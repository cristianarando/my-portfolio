import {
  corpusFor,
  corpusVersion,
  type Locale,
  type Passage,
  type PassageLinks,
} from "./corpus.ts";
import {
  fuse,
  isPrivateProfileQuestion,
  lexicalRank,
  mentionedProjects,
  pickEvidence,
  resolveFollowUp,
  semanticRank,
  tokens,
  type ConversationTurn,
  type LexicalIndex,
  type Vector,
} from "./retrieve.ts";
import {
  ProviderDailyQuota,
  ProviderRateLimit,
  type RagProvider,
} from "./provider.ts";
import { resolveCorpusVectors, type VectorSnapshot } from "./vectors.ts";

export type Evidence = Pick<
  Passage,
  "id" | "entity" | "title" | "href" | "section"
> & { quote: string; links?: PassageLinks };

export type Claim = { text: string; sourceId: string; quote: string };

export type RagResult = {
  mode: "hybrid-rag" | "evidence";
  status: "answered" | "matches" | "insufficient_evidence";
  corpus: string;
  claims: Claim[];
  sources: Evidence[];
  notice?:
    | { kind: "rate_limited"; retryAfterSeconds: number }
    | { kind: "provider_unavailable" }
    | { kind: "daily_quota"; resetAt: string };
};

function toEvidence(p: Passage): Evidence {
  return {
    id: p.id,
    entity: p.entity,
    title: p.title,
    href: p.href,
    section: p.section,
    ...(p.links ? { links: p.links } : {}),
    quote:
      p.text.length > 270
        ? p.text.slice(0, 267).replace(/\s+\S*$/u, "") + "…"
        : p.text,
  };
}

function cards(evidence: Passage[]): Evidence[] {
  const seenEntities = new Set<string>();
  const seenHrefs = new Set<string>();
  const picked: Passage[] = [];
  for (const p of evidence) {
    if (seenEntities.has(p.entity) || seenHrefs.has(p.href)) continue;
    seenEntities.add(p.entity);
    seenHrefs.add(p.href);
    picked.push(p);
    if (picked.length >= 3) break;
  }
  return picked.map(toEvidence);
}

function normalizeCharForQuote(rawChar: string): string {
  if (/\s/u.test(rawChar)) return " ";
  if (rawChar === "’" || rawChar === "‘") return "'";
  if (
    rawChar === "“" ||
    rawChar === "”" ||
    rawChar === "«" ||
    rawChar === "»" ||
    rawChar === "„"
  )
    return '"';
  if (rawChar === "–" || rawChar === "—" || rawChar === "―") return "-";
  return rawChar
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase();
}

function normalizeWithIndexMap(text: string): {
  norm: string;
  mapStart: number[];
  mapEnd: number[];
} {
  const chars: string[] = [];
  const mapStart: number[] = [];
  const mapEnd: number[] = [];
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i)!;
    const len = cp > 0xffff ? 2 : 1;
    const piece = normalizeCharForQuote(text.slice(i, i + len));
    if (piece === " ") {
      if (chars.length === 0) {
        i += len;
        continue;
      }
      if (chars[chars.length - 1] === " ") {
        mapEnd[mapEnd.length - 1] = i + len;
        i += len;
        continue;
      }
    }
    for (const ch of piece) {
      chars.push(ch);
      mapStart.push(i);
      mapEnd.push(i + len);
    }
    i += len;
  }
  if (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    mapStart.pop();
    mapEnd.pop();
  }
  return { norm: chars.join(""), mapStart, mapEnd };
}

function cleanOuterQuote(raw: string): string {
  let s = raw.trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'")) ||
    (s.startsWith("“") && s.endsWith("”")) ||
    (s.startsWith("«") && s.endsWith("»"))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s
    .replace(/^(?:\.\.\.|…)+/, "")
    .replace(/(?:\.\.\.|…)+$/, "")
    .trim();
}

export function matchQuoteInPassage(
  passageText: string,
  rawQuote: string,
): string | null {
  const cleaned = cleanOuterQuote(rawQuote);
  if (!cleaned || cleaned.length > 380) return null;
  const minLen = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(
    cleaned,
  )
    ? 8
    : 16;
  if (cleaned.length < minLen) return null;
  if (passageText.includes(cleaned)) return cleaned;

  const { norm: normQuote } = normalizeWithIndexMap(cleaned);
  if (normQuote.length < minLen) return null;
  const {
    norm: normPassage,
    mapStart,
    mapEnd,
  } = normalizeWithIndexMap(passageText);
  const idx = normPassage.indexOf(normQuote);
  if (idx === -1) return null;
  const slice = passageText
    .slice(mapStart[idx], mapEnd[idx + normQuote.length - 1])
    .trim();
  return slice.length >= minLen ? slice : null;
}

export function verifyClaims(
  raw: unknown,
  evidence: Passage[],
): Claim[] | null {
  if (!raw || typeof raw !== "object") return null;
  const output = raw as { status?: unknown; claims?: unknown };
  if (
    output.status === "insufficient_evidence" &&
    Array.isArray(output.claims) &&
    !output.claims.length
  ) {
    return [];
  }
  if (
    output.status !== "answered" ||
    !Array.isArray(output.claims) ||
    output.claims.length < 1 ||
    output.claims.length > 4
  ) {
    return null;
  }

  const accepted: Claim[] = [];
  for (const item of output.claims) {
    if (!item || typeof item !== "object") continue;
    const { text, sourceId, quote } = item as {
      text?: unknown;
      sourceId?: unknown;
      quote?: unknown;
    };
    if (
      typeof text !== "string" ||
      typeof sourceId !== "string" ||
      typeof quote !== "string"
    ) {
      continue;
    }
    const trimmedText = text.trim();
    if (
      !trimmedText ||
      trimmedText.length > 650 ||
      /https?:|\bwww\.|<[^>]+>/i.test(trimmedText)
    ) {
      continue;
    }
    const passage = evidence.find((p) => p.id === sourceId);
    if (!passage) continue;
    const canonicalQuote = matchQuoteInPassage(passage.text, quote);
    if (!canonicalQuote) continue;
    accepted.push({ text: trimmedText, sourceId, quote: canonicalQuote });
    if (accepted.length >= 3) break;
  }

  return accepted.length > 0 ? accepted : null;
}

export function makeAssistant(
  provider?: RagProvider,
  {
    reserve = (_clientKey?: string): number => 0,
    onEvent = (_event: string) => {
      void _event;
    },
    signalTimeout = 14500,
    getCorpus = corpusFor,
    getLexicalIndex,
    vectorSnapshot,
    now = Date.now,
  }: {
    reserve?: (clientKey?: string) => number;
    onEvent?: (event: string) => void;
    signalTimeout?: number;
    getCorpus?: (locale: Locale) => Passage[];
    getLexicalIndex?: (locale: Locale) => LexicalIndex;
    vectorSnapshot?: VectorSnapshot;
    now?: () => number;
  } = {},
) {
  let dailyReset = 0;
  const cache = new Map<Locale, { version: string; task: Promise<Vector[]> }>();

  const index = (
    locale: Locale,
    version: string,
    corpus: Passage[],
    signal: AbortSignal,
  ) => {
    const existing = cache.get(locale);
    if (existing?.version === version) return existing.task;
    if (!provider) return Promise.reject(new Error("Provider disabled"));

    const { vectors, missingIndices } = resolveCorpusVectors(
      corpus,
      vectorSnapshot,
      provider.embeddingModelId,
    );

    if (missingIndices.length === 0) {
      const resolved = Promise.resolve(vectors as Vector[]);
      cache.set(locale, { version, task: resolved });
      return resolved;
    }

    const missingPassages = missingIndices.map((idx) => corpus[idx]);
    // Independent of a visitor disconnect so another request can reuse a cold delta index.
    const task = provider
      .embedDocuments(missingPassages, AbortSignal.timeout(7000))
      .then((embedded) => {
        const merged = [...vectors];
        for (let i = 0; i < missingIndices.length; i++) {
          merged[missingIndices[i]] = embedded[i];
        }
        return merged as Vector[];
      })
      .catch((reason: unknown) => {
        if (cache.get(locale)?.task === task) cache.delete(locale);
        throw reason;
      });
    cache.set(locale, { version, task });
    if (signal.aborted) {
      void task.catch(() => {});
      throw signal.reason;
    }
    return task;
  };

  return async (
    question: string,
    locale: Locale,
    requestSignal?: AbortSignal,
    context?: { history?: readonly ConversationTurn[]; clientKey?: string },
  ): Promise<RagResult> => {
    const corpus = getCorpus(locale);
    const version = corpusVersion(corpus);
    const history = context?.history?.slice(-3) ?? [];
    const { retrievalQuery, carriedEntities } = resolveFollowUp(
      question,
      history,
      corpus,
      locale,
    );
    const lexical = lexicalRank(
      getLexicalIndex ? getLexicalIndex(locale) : corpus,
      retrievalQuery,
      locale,
    );
    const fallback = (
      selected = pickEvidence(lexical, retrievalQuery, 5, carriedEntities),
    ): RagResult => ({
      mode: "evidence",
      status: selected.length ? "matches" : "insufficient_evidence",
      corpus: version,
      claims: [],
      sources: cards(selected),
    });

    if (isPrivateProfileQuestion(question)) return fallback([]);
    if (!provider || !tokens(retrievalQuery, locale).length) return fallback();
    if (dailyReset > now()) {
      return {
        ...fallback(),
        notice: {
          kind: "daily_quota",
          resetAt: new Date(dailyReset).toISOString(),
        },
      };
    }
    const cooldown = reserve(context?.clientKey);
    if (cooldown > 0) {
      return {
        ...fallback(),
        notice: { kind: "rate_limited", retryAfterSeconds: cooldown },
      };
    }

    const timeout = AbortSignal.timeout(signalTimeout);
    const signal = requestSignal
      ? AbortSignal.any([timeout, requestSignal])
      : timeout;
    try {
      signal.throwIfAborted();
      const [vectors, q] = await Promise.all([
        index(locale, version, corpus, signal),
        provider.embedQuery(retrievalQuery, signal),
      ]);
      signal.throwIfAborted();
      const selected = pickEvidence(
        fuse([lexical, semanticRank(corpus, vectors, q)], 30, retrievalQuery),
        retrievalQuery,
        5,
        carriedEntities,
      );
      if (!selected.length) return fallback([]);
      const claims = verifyClaims(
        await provider.generate(question, locale, selected, signal, history),
        selected,
      );
      signal.throwIfAborted();
      if (claims === null) {
        onEvent("invalid_citation");
        return fallback(selected);
      }
      if (claims.length === 0) {
        return { ...fallback(selected), status: "insufficient_evidence" };
      }
      const mentionedEntities = mentionedProjects(corpus, question);
      const ids = new Set(claims.map((claim) => claim.sourceId));
      const sources = selected.filter((p) => ids.has(p.id)).map(toEvidence);
      if (
        mentionedEntities.size > 1 &&
        [...mentionedEntities].some(
          (id) => !sources.some((s) => s.entity === id),
        )
      ) {
        onEvent("incomplete_comparison");
        return { ...fallback(selected), status: "insufficient_evidence" };
      }
      return {
        mode: "hybrid-rag",
        status: "answered",
        corpus: version,
        claims,
        sources,
      };
    } catch (failure) {
      if (failure instanceof ProviderDailyQuota) {
        dailyReset = failure.resetAt;
        onEvent("provider_daily_quota");
        return {
          ...fallback(),
          notice: {
            kind: "daily_quota",
            resetAt: new Date(dailyReset).toISOString(),
          },
        };
      }
      if (failure instanceof ProviderRateLimit) {
        onEvent("provider_rate_limited");
        return {
          ...fallback(),
          notice: {
            kind: "rate_limited",
            retryAfterSeconds: failure.retryAfterSeconds,
          },
        };
      }
      onEvent("provider_fallback");
      return { ...fallback(), notice: { kind: "provider_unavailable" } };
    }
  };
}
