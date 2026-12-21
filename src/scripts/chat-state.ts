import type { RagResult } from "../lib/portfolio-rag/service";
export type EvidenceItem = RagResult["sources"][number];
export type StoredEntry =
  | { role: "user"; text: string }
  | { role: "assistant"; result: RagResult };
export type StoredTurn = {
  question: string;
  answer?: string;
  entities?: string[];
};
type StoredChatState = {
  entries: StoredEntry[];
  turns: StoredTurn[];
  open?: boolean;
};

const STORAGE_KEY = "portfolio-chat-state-v2";
export const MAX_ENTRIES = 24;
export const MAX_TURNS = 6;
const MAX_REPLY_LENGTH = 2800;
export const MAX_TURN_ANSWER_LENGTH = 2800;

export function ownHref(href: string) {
  return /^\/(en|es|de|ru|ja)\/(?:(?:projects|blog)\/[a-z0-9-]+\/|projects\/|uses\/|bookshelf\/|#(?:about|credentials|experience|skills)|#(?:experience|skills|academic|credentials?|language)-[a-z0-9-]+)$/.test(
    href,
  );
}

export function safeExternalHref(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "github.com" ||
      host === "gitlab.com" ||
      host === "linkedin.com" ||
      host === "www.linkedin.com" ||
      host === "x.com" ||
      host === "twitter.com" ||
      host === "cristianarando.github.io" ||
      host === "onelink-saas.vercel.app" ||
      host === "cristianarando.dev" ||
      host.endsWith(".cristianarando.dev")
    );
  } catch {
    return false;
  }
}

export function safeEmailHref(raw?: string): boolean {
  return Boolean(
    raw && /^mailto:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw),
  );
}

export function safeCvHref(raw?: string): boolean {
  return Boolean(raw && /^\/cv\/cv_(?:en|es|de|ru|ja)\.pdf$/.test(raw));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidEvidence(value: unknown): value is EvidenceItem {
  if (!isRecord(value)) return false;
  const hasValidHref =
    value.href === undefined ||
    (typeof value.href === "string" && ownHref(value.href));
  if (
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.entity) ||
    !isNonEmptyString(value.title) ||
    !hasValidHref ||
    !isNonEmptyString(value.section) ||
    typeof value.quote !== "string"
  ) {
    return false;
  }
  if (value.links !== undefined) {
    if (!isRecord(value.links)) return false;
    const externalKeys = [
      "github",
      "live",
      "linkedin",
      "linksHub",
      "twitter",
    ] as const;
    for (const key of externalKeys) {
      if (
        value.links[key] !== undefined &&
        (typeof value.links[key] !== "string" ||
          !safeExternalHref(value.links[key]))
      ) {
        return false;
      }
    }
    if (
      value.links.email !== undefined &&
      (typeof value.links.email !== "string" ||
        !safeEmailHref(value.links.email))
    ) {
      return false;
    }
    if (
      value.links.cv !== undefined &&
      (typeof value.links.cv !== "string" || !safeCvHref(value.links.cv))
    ) {
      return false;
    }
  }
  return true;
}

function isValidNotice(value: unknown): value is RagResult["notice"] {
  if (value === undefined) return true;
  if (!isRecord(value)) return false;
  if (value.kind === "rate_limited") {
    return (
      typeof value.retryAfterSeconds === "number" &&
      Number.isFinite(value.retryAfterSeconds)
    );
  }
  if (value.kind === "provider_unavailable") return true;
  if (value.kind === "daily_quota") return typeof value.resetAt === "string";
  return false;
}

export function isValidResult(value: unknown): value is RagResult {
  if (!isRecord(value)) return false;
  if (value.mode !== "hybrid-rag" && value.mode !== "evidence") return false;
  if (
    value.status !== "answered" &&
    value.status !== "conversational" &&
    value.status !== "matches" &&
    value.status !== "insufficient_evidence"
  ) {
    return false;
  }
  if (
    value.reply !== undefined &&
    (typeof value.reply !== "string" || value.reply.length > MAX_REPLY_LENGTH)
  ) {
    return false;
  }
  if (value.status === "conversational" && !isNonEmptyString(value.reply)) {
    return false;
  }
  if (
    typeof value.corpus !== "string" ||
    !Array.isArray(value.claims) ||
    !Array.isArray(value.sources) ||
    !isValidNotice(value.notice)
  ) {
    return false;
  }
  const claimsValid = value.claims.every(
    (claim) =>
      isRecord(claim) &&
      typeof claim.text === "string" &&
      isNonEmptyString(claim.sourceId) &&
      typeof claim.quote === "string",
  );
  return claimsValid && value.sources.every(isValidEvidence);
}

export function createChatStorage(host: Pick<Window, "sessionStorage">) {
  function loadState(): StoredChatState {
    try {
      const raw = host.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return { entries: [], turns: [] };
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) return { entries: [], turns: [] };

      const entries: StoredEntry[] = [];
      if (Array.isArray(parsed.entries)) {
        for (const item of parsed.entries) {
          if (!isRecord(item)) continue;
          if (
            item.role === "user" &&
            isNonEmptyString(item.text) &&
            item.text.length <= 400
          ) {
            entries.push({ role: "user", text: item.text });
          } else if (item.role === "assistant" && isValidResult(item.result)) {
            entries.push({ role: "assistant", result: item.result });
          }
        }
      }

      const turns: StoredTurn[] = [];
      if (Array.isArray(parsed.turns)) {
        for (const item of parsed.turns) {
          if (
            !isRecord(item) ||
            !isNonEmptyString(item.question) ||
            item.question.length > 400
          ) {
            continue;
          }
          const answer =
            typeof item.answer === "string" &&
            item.answer.trim().length > 0 &&
            item.answer.length <= MAX_TURN_ANSWER_LENGTH
              ? item.answer.trim()
              : undefined;
          let entities: string[] | undefined;
          if (item.entities !== undefined) {
            if (
              !Array.isArray(item.entities) ||
              !item.entities.every(
                (entity) =>
                  typeof entity === "string" && /^[a-z0-9-]+$/i.test(entity),
              )
            ) {
              continue;
            }
            entities = item.entities.slice(0, 5);
          }
          turns.push({
            question: item.question,
            ...(answer ? { answer } : {}),
            ...(entities?.length ? { entities } : {}),
          });
        }
      }

      return {
        entries: entries.slice(-MAX_ENTRIES),
        turns: turns.slice(-MAX_TURNS),
        open: typeof parsed.open === "boolean" ? parsed.open : false,
      };
    } catch {
      return { entries: [], turns: [], open: false };
    }
  }

  function saveState(state: StoredChatState) {
    try {
      host.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          entries: state.entries.slice(-MAX_ENTRIES),
          turns: state.turns.slice(-MAX_TURNS),
          open: Boolean(state.open),
        }),
      );
    } catch {
      // Ignore storage quota or restricted-session failures cleanly.
    }
  }

  function clearState() {
    try {
      host.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore restricted-session failures cleanly.
    }
  }

  return { loadState, saveState, clearState };
}
