import {
  canonicalCorpus,
  corpusVersion,
  type Locale,
  type Passage,
  type PassageLinks,
} from "./corpus.ts";
import { localizeEvidence } from "./localize.ts";
import {
  fuse,
  intentKinds,
  isPrivateProfileQuestion,
  isSmallTalkOrMeta,
  lexicalRank,
  mentionedProjects,
  normalizeLatin,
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

export type Evidence = Pick<Passage, "id" | "entity" | "title" | "section"> & {
  href?: string;
  quote: string;
  links?: PassageLinks;
};

export type Claim = { text: string; sourceId: string; quote: string };

export type RagResult = {
  mode: "hybrid-rag" | "evidence";
  status: "answered" | "conversational" | "matches" | "insufficient_evidence";
  corpus: string;
  reply?: string;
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
    ...(p.href ? { href: p.href } : {}),
    section: p.section,
    ...(p.links ? { links: p.links } : {}),
    quote:
      p.text.length > 270
        ? p.text.slice(0, 267).replace(/\s+\S*$/u, "") + "…"
        : p.text,
  };
}

function sourceKey(source: Pick<Passage, "entity" | "href">): string {
  return source.href ? `href:${source.href}` : `entity:${source.entity}`;
}

function cards(evidence: Passage[]): Evidence[] {
  const seenEntities = new Set<string>();
  const seenKeys = new Set<string>();
  const picked: Passage[] = [];
  for (const p of evidence) {
    const key = sourceKey(p);
    if (seenEntities.has(p.entity) || seenKeys.has(key)) continue;
    seenEntities.add(p.entity);
    seenKeys.add(key);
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

function stripMarkdownEmphasis(raw: string): string {
  return raw
    .replace(/\*\*([^*\n]+?)\*\*/g, "$1")
    .replace(/__([^_\n]+?)__/g, "$1")
    .replace(/`([^`\n]+?)`/g, "$1")
    .replace(/(^|\W)[*_]([^*_\n]+?)[*_](?=\W|$)/g, "$1$2")
    .trim();
}

function canonicalExcerpt(text: string): string {
  return text.length > 270
    ? text.slice(0, 267).replace(/\s+\S*$/u, "") + "…"
    : text;
}

function matchSegmentInPassage(
  passageText: string,
  segment: string,
): string | null {
  const minLen = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(
    segment,
  )
    ? 8
    : 16;
  if (segment.length < minLen) return null;
  if (passageText.includes(segment)) return segment;

  const { norm: normQuote } = normalizeWithIndexMap(segment);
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

export function matchQuoteInPassage(
  passageText: string,
  rawQuote: string,
): string | null {
  const cleaned = stripMarkdownEmphasis(cleanOuterQuote(rawQuote));
  if (!cleaned || cleaned.length > 380) return null;

  const direct = matchSegmentInPassage(passageText, cleaned);
  if (direct) return direct;

  if (/(?:\.\.\.|…)/.test(cleaned)) {
    const segments = cleaned
      .split(/(?:\.\.\.|…)+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    for (const seg of segments) {
      const matched = matchSegmentInPassage(passageText, seg);
      if (matched) return matched;
    }
  }
  return null;
}

function quoteOverlapsPassage(passageText: string, rawQuote: string): boolean {
  const cleaned = stripMarkdownEmphasis(cleanOuterQuote(rawQuote));
  if (!cleaned) return false;
  const quoteTokens = [...new Set(tokens(cleaned, "en"))];
  if (!quoteTokens.length) return false;
  const passageTokens = new Set(tokens(passageText, "en"));
  let overlap = 0;
  for (const tok of quoteTokens) {
    if (passageTokens.has(tok)) overlap++;
  }
  const needed =
    quoteTokens.length === 1
      ? 1
      : Math.max(2, Math.ceil(quoteTokens.length * 0.45));
  return overlap >= needed;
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

function sanitizeReply(raw: unknown, maxLength = 650): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.length > maxLength ||
    /https?:|\bwww\.|<[^>]+>/i.test(trimmed)
  ) {
    return undefined;
  }
  return trimmed;
}

type VerifiedOutput =
  | { status: "answered"; reply: string; claims: Claim[] }
  | { status: "conversational"; reply: string }
  | { status: "insufficient_evidence"; reply?: string };

function verifyQuotes(rawQuotes: unknown, evidence: Passage[]): Claim[] {
  if (!Array.isArray(rawQuotes)) return [];
  const accepted: Claim[] = [];
  const seen = new Set<string>();
  for (const item of rawQuotes) {
    if (!item || typeof item !== "object") continue;
    const { sourceId, quote } = item as { sourceId?: unknown; quote?: unknown };
    if (typeof sourceId !== "string" || typeof quote !== "string") continue;
    const passage = evidence.find((p) => p.id === sourceId);
    if (!passage) continue;
    const canonicalQuote =
      matchQuoteInPassage(passage.text, quote) ??
      (quoteOverlapsPassage(passage.text, quote)
        ? canonicalExcerpt(passage.text)
        : null);
    if (!canonicalQuote) continue;
    const key = `${sourceId}\0${canonicalQuote}`;
    if (seen.has(key)) continue;
    seen.add(key);
    accepted.push({ text: canonicalQuote, sourceId, quote: canonicalQuote });
    if (accepted.length >= 3) break;
  }
  return accepted;
}

function verifyModelOutput(
  raw: unknown,
  evidence: Passage[],
): VerifiedOutput | null {
  if (!raw || typeof raw !== "object") return null;
  const output = raw as {
    status?: unknown;
    reply?: unknown;
    quotes?: unknown;
    claims?: unknown;
  };
  const maxReplyLen = 2800;
  const hasQuotes = Array.isArray(output.quotes) && output.quotes.length > 0;
  if (output.status === "conversational") {
    const reply = sanitizeReply(output.reply, maxReplyLen);
    return reply ? { status: "conversational", reply } : null;
  }
  if (output.status === "insufficient_evidence") {
    const reply = sanitizeReply(output.reply, maxReplyLen);
    return {
      status: "insufficient_evidence",
      ...(reply ? { reply } : {}),
    };
  }
  if (output.status === "answered") {
    const reply = sanitizeReply(output.reply, maxReplyLen);
    if (reply) {
      const claims = hasQuotes ? verifyQuotes(output.quotes, evidence) : [];
      if (!claims.length && hasQuotes) {
        const seenSources = new Set<string>();
        for (const item of output.quotes as unknown[]) {
          if (!item || typeof item !== "object") continue;
          const { sourceId } = item as { sourceId?: unknown };
          if (typeof sourceId !== "string" || seenSources.has(sourceId)) {
            continue;
          }
          const passage = evidence.find((p) => p.id === sourceId);
          if (!passage) continue;
          seenSources.add(sourceId);
          const excerpt = canonicalExcerpt(passage.text);
          claims.push({ text: excerpt, sourceId, quote: excerpt });
          if (claims.length >= 3) break;
        }
      }
      return { status: "answered", reply, claims };
    }
    const claims = verifyClaims(raw, evidence);
    if (claims && claims.length > 0) {
      return {
        status: "answered",
        reply: claims.map((c) => c.text).join("\n\n"),
        claims,
      };
    }
    return null;
  }
  return null;
}

const coreEntityOrder = [
  "about",
  "contact-overview",
  "experience-catalog",
  "umss-lic",
  "umss-dip",
  "language-en",
  "language-es",
  "project-catalog",
] as const;

function coreProfilePassages(corpus: Passage[]): Passage[] {
  const picked: Passage[] = [];
  const seen = new Set<string>();
  for (const entity of coreEntityOrder) {
    const match = corpus.find((p) => p.entity === entity);
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      picked.push(match);
    }
  }
  return picked.length ? picked : corpus.slice(0, 2);
}

function mergeContextPassages(
  selected: Passage[],
  core: Passage[],
  limit = 10,
): Passage[] {
  const merged = [...selected];
  const seen = new Set(merged.map((p) => p.id));
  for (const passage of core) {
    if (merged.length >= limit) break;
    if (seen.has(passage.id)) continue;
    seen.add(passage.id);
    merged.push(passage);
  }
  return merged;
}

export function makeAssistant(
  provider?: RagProvider,
  {
    reserve = (_clientKey?: string): number => 0,
    onEvent = (_event: string) => {
      void _event;
    },
    signalTimeout = 14500,
    getCorpus = () => canonicalCorpus(),
    getLexicalIndex,
    vectorSnapshot,
    articleTitles,
    now = Date.now,
  }: {
    reserve?: (clientKey?: string) => number;
    onEvent?: (event: string) => void;
    signalTimeout?: number;
    getCorpus?: (locale: Locale) => Passage[];
    getLexicalIndex?: (locale: Locale) => LexicalIndex;
    vectorSnapshot?: VectorSnapshot;
    articleTitles?: ReadonlyMap<string, Partial<Record<Locale, string>>>;
    now?: () => number;
  } = {},
) {
  let dailyReset = 0;
  let cachedVectors: { version: string; task: Promise<Vector[]> } | undefined;

  const index = (version: string, corpus: Passage[], signal: AbortSignal) => {
    if (cachedVectors?.version === version) return cachedVectors.task;
    if (!provider) return Promise.reject(new Error("Provider disabled"));

    const { vectors, missingIndices } = resolveCorpusVectors(
      corpus,
      vectorSnapshot,
      provider.embeddingModelId,
    );

    if (missingIndices.length === 0) {
      const resolved = Promise.resolve(vectors as Vector[]);
      cachedVectors = { version, task: resolved };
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
        if (cachedVectors?.task === task) cachedVectors = undefined;
        throw reason;
      });
    cachedVectors = { version, task };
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
    const corpusLocale = corpus[0]?.locale ?? "en";
    const version = corpusVersion(corpus);
    const ownerBio = () =>
      corpus.filter((p) => p.entity === "about").slice(0, 1);
    const emptyInsufficient = (): RagResult => ({
      mode: "evidence",
      status: "insufficient_evidence",
      corpus: version,
      claims: [],
      sources: [],
    });

    if (!question.trim() || isPrivateProfileQuestion(question)) {
      return emptyInsufficient();
    }

    const history = context?.history?.slice(-6) ?? [];
    const { retrievalQuery, carriedEntities } = resolveFollowUp(
      question,
      history,
      corpus,
      corpusLocale,
    );
    const coreProfile = coreProfilePassages(corpus);
    const lexical = lexicalRank(
      getLexicalIndex ? getLexicalIndex(locale) : corpus,
      retrievalQuery,
      corpusLocale,
    );
    const offlineMatches = () => {
      const picked = pickEvidence(lexical, retrievalQuery, 5, carriedEntities);
      if (
        !picked.length &&
        !tokens(retrievalQuery, corpusLocale).length &&
        /(?:\bcristian\b|\barando\b|кристиан|クリスティアン)/i.test(
          normalizeLatin(question) + " " + question,
        )
      ) {
        return ownerBio();
      }
      return picked;
    };
    const fallback = (selected = offlineMatches()): RagResult => ({
      mode: "evidence",
      status: selected.length ? "matches" : "insufficient_evidence",
      corpus: version,
      claims: [],
      sources: cards(selected).map((ev) =>
        localizeEvidence(ev, locale, articleTitles),
      ),
    });

    if (!provider) return fallback();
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
      let selected: Passage[];
      if (isSmallTalkOrMeta(question)) {
        selected = coreProfile;
      } else {
        const [vectors, q] = await Promise.all([
          index(version, corpus, signal),
          provider.embedQuery(retrievalQuery, signal),
        ]);
        signal.throwIfAborted();
        const ranked = fuse(
          [lexical, semanticRank(corpus, vectors, q)],
          30,
          retrievalQuery,
        );
        selected = pickEvidence(ranked, retrievalQuery, 5, carriedEntities);
      }
      const contextPassages = mergeContextPassages(selected, coreProfile);
      if (!contextPassages.length) return emptyInsufficient();
      const verified = verifyModelOutput(
        await provider.generate(
          question,
          locale,
          contextPassages,
          signal,
          history,
        ),
        contextPassages,
      );
      signal.throwIfAborted();
      if (!verified) {
        onEvent("invalid_citation");
        return fallback(selected);
      }
      const mentionedEntities = mentionedProjects(corpus, question);
      if (verified.status === "conversational") {
        if (mentionedEntities.size > 0) {
          onEvent("invalid_citation");
          return fallback(selected);
        }
        return {
          mode: "hybrid-rag",
          status: "conversational",
          corpus: version,
          reply: verified.reply,
          claims: [],
          sources: [],
        };
      }
      if (verified.status === "insufficient_evidence") {
        return {
          mode: "hybrid-rag",
          status: "insufficient_evidence",
          corpus: version,
          ...(verified.reply ? { reply: verified.reply } : {}),
          claims: [],
          sources: [],
        };
      }
      const claims = verified.claims;
      const ids = new Set(claims.map((claim) => claim.sourceId));
      const { kinds } = intentKinds(question);
      const asksBlog =
        kinds.has("article") ||
        /\b(?:hello\s*world|blog|article|essay|articulo|ensayo)\b/i.test(
          normalizeLatin(question),
        );
      let sources = contextPassages
        .filter((p) => ids.has(p.id))
        .map(toEvidence)
        .map((ev) => localizeEvidence(ev, locale, articleTitles));
      if (
        !asksBlog &&
        sources.some((s) => s.entity !== "article-hello-world")
      ) {
        sources = sources.filter((s) => s.entity !== "article-hello-world");
      }
      const dedupedSources: Evidence[] = [];
      const seenSourceKeys = new Set<string>();
      for (const src of sources) {
        const key = sourceKey(src);
        if (seenSourceKeys.has(key)) continue;
        seenSourceKeys.add(key);
        dedupedSources.push(src);
      }
      if (
        mentionedEntities.size > 1 &&
        [...mentionedEntities].some(
          (id) => !dedupedSources.some((s) => s.entity === id),
        )
      ) {
        onEvent("incomplete_comparison");
        return { ...fallback(selected), status: "matches" };
      }
      return {
        mode: "hybrid-rag",
        status: "answered",
        corpus: version,
        reply: verified.reply,
        claims,
        sources: dedupedSources,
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
