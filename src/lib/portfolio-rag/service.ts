import {
  corpusFor,
  corpusVersion,
  type Locale,
  type Passage,
} from "./corpus.ts";
import {
  fuse,
  evidenceScope,
  isPrivateProfileQuestion,
  lexicalRank,
  mentionedProjects,
  pickEvidence,
  semanticRank,
  tokens,
  type Vector,
} from "./retrieve.ts";
import {
  ProviderDailyQuota,
  ProviderRateLimit,
  type RagProvider,
} from "./provider.ts";

export type Evidence = Pick<
  Passage,
  "id" | "entity" | "title" | "href" | "section"
> & { quote: string };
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
    quote:
      p.text.length > 270
        ? p.text.slice(0, 267).replace(/\s+\S*$/u, "") + "…"
        : p.text,
  };
}
function cards(evidence: Passage[]): Evidence[] {
  const firstByEntity = new Map<string, Passage>();
  for (const p of evidence)
    if (!firstByEntity.has(p.entity)) firstByEntity.set(p.entity, p);
  return [...firstByEntity.values()].slice(0, 3).map(toEvidence);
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
  )
    return [];
  if (
    output.status !== "answered" ||
    !Array.isArray(output.claims) ||
    output.claims.length < 1 ||
    output.claims.length > 3
  )
    return null;
  const accepted: Claim[] = [];
  for (const item of output.claims) {
    if (!item || typeof item !== "object") return null;
    const { text, sourceId, quote } = item;
    if (
      typeof text !== "string" ||
      typeof sourceId !== "string" ||
      typeof quote !== "string"
    )
      return null;
    const passage = evidence.find((p) => p.id === sourceId);
    const supporting = quote.trim();
    if (
      !passage ||
      supporting.length < 18 ||
      supporting.length > 360 ||
      !passage.text.includes(supporting) ||
      !text.trim() ||
      text.length > 650 ||
      /https?:|\bwww\.|<[^>]+>/i.test(text)
    )
      return null;
    accepted.push({ text: text.trim(), sourceId, quote: supporting });
  }
  return accepted;
}

export function makeAssistant(
  provider?: RagProvider,
  {
    reserve = (): number => 0,
    onEvent = (_event: string) => {
      void _event;
    },
    signalTimeout = 9500,
    getCorpus = corpusFor,
    now = Date.now,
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
    // Independent of a visitor disconnect so another request can reuse a cold index.
    const task = provider
      .embedDocuments(corpus, AbortSignal.timeout(5500))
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
  ): Promise<RagResult> => {
    const corpus = getCorpus(locale);
    const version = corpusVersion(corpus);
    const lexical = lexicalRank(corpus, question);
    const scope = evidenceScope(corpus, question);
    const fallback = (
      selected = pickEvidence(
        lexical.filter(({ passage }) => scope(passage)),
        question,
      ),
    ): RagResult => ({
      mode: "evidence",
      status: selected.length ? "matches" : "insufficient_evidence",
      corpus: version,
      claims: [],
      sources: cards(selected),
    });
    if (isPrivateProfileQuestion(question)) return fallback([]);
    if (!provider || !tokens(question).length) return fallback();
    if (dailyReset > now())
      return {
        ...fallback(),
        notice: {
          kind: "daily_quota",
          resetAt: new Date(dailyReset).toISOString(),
        },
      };
    const cooldown = reserve();
    if (cooldown > 0)
      return {
        ...fallback(),
        notice: { kind: "rate_limited", retryAfterSeconds: cooldown },
      };
    const timeout = AbortSignal.timeout(signalTimeout);
    const signal = requestSignal
      ? AbortSignal.any([timeout, requestSignal])
      : timeout;
    try {
      signal.throwIfAborted();
      const [vectors, q] = await Promise.all([
        index(locale, version, corpus, signal),
        provider.embedQuery(question, signal),
      ]);
      signal.throwIfAborted();
      const selected = pickEvidence(
        fuse(
          [lexical, semanticRank(corpus, vectors, q)].map((list) =>
            list.filter(({ passage }) => scope(passage)),
          ),
        ),
        question,
      );
      if (!selected.length) return fallback([]);
      const claims = verifyClaims(
        await provider.generate(question, locale, selected, signal),
        selected,
      );
      signal.throwIfAborted();
      if (claims === null) {
        onEvent("invalid_citation");
        return fallback(selected);
      }
      if (claims.length === 0)
        return { ...fallback(selected), status: "insufficient_evidence" };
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
