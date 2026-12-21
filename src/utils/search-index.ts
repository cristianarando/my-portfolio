import { normalizeText, tokenizeQuery } from "./list.ts";

export interface ValidatedSearchEntry {
  title: string;
  text: string;
  url: string;
  lang: string;
  kind: string;
}

/** Validates runtime search-index JSON payload shape and same-origin relative URLs. */
export function validateSearchEntries(data: unknown): ValidatedSearchEntry[] {
  if (!Array.isArray(data)) {
    throw new Error("Invalid search index payload: expected an array");
  }
  return data.filter((item): item is ValidatedSearchEntry => {
    if (!item || typeof item !== "object") return false;
    const candidate = item as Record<string, unknown>;
    return (
      typeof candidate.title === "string" &&
      typeof candidate.text === "string" &&
      typeof candidate.url === "string" &&
      candidate.url.startsWith("/") &&
      !candidate.url.startsWith("//") &&
      !/[\\\u0000-\u001f\u007f]/.test(candidate.url) &&
      typeof candidate.lang === "string" &&
      typeof candidate.kind === "string"
    );
  });
}

let indexPromise: Promise<ValidatedSearchEntry[]> | undefined;

// The palette and the full search page can be open at the same time.
// Keep the successful request across page swaps, but allow retries after failure.
export function loadSearchIndex(): Promise<ValidatedSearchEntry[]> {
  return (indexPromise ??= fetch("/search-index.json")
    .then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      return validateSearchEntries(await response.json());
    })
    .catch((error: unknown) => {
      indexPromise = undefined;
      throw error;
    }));
}

interface SearchOptions {
  lang?: string;
  evidence?: boolean;
}

export function searchEntries(
  entries: readonly ValidatedSearchEntry[],
  query: string,
  { lang, evidence = false }: SearchOptions = {},
) {
  const words = tokenizeQuery(query);
  const normalized = normalizeText(query);
  if (!words.length) return { words, matches: [] };

  const exact: { entry: ValidatedSearchEntry; score: number }[] = [];
  const fallback: typeof exact = [];
  for (const entry of entries) {
    if (lang !== undefined && entry.lang !== lang) continue;
    const title = normalizeText(entry.title);
    const text = normalizeText(entry.text);
    let count = 0;
    let score = 0;
    for (const word of words) {
      const inTitle = title.includes(word);
      const inText = text.includes(word);
      if (inTitle || inText) count++;
      if (inTitle) score += 20;
      if (inText) score += 5;
    }
    if (!count) continue;
    if (title === normalized) score += 100;
    else if (title.startsWith(normalized)) score += 60;
    else if (title.includes(normalized)) score += 40;

    // A skill link should prefer projects and articles demonstrating the skill.
    if (count === words.length && !(evidence && entry.kind === "skills")) {
      exact.push({ entry, score });
    } else if (evidence) {
      fallback.push({ entry, score });
    }
  }

  const results = exact.length ? exact : fallback;
  results.sort((a, b) => {
    if (evidence && !exact.length) {
      const byKind =
        Number(a.entry.kind === "skills") - Number(b.entry.kind === "skills");
      if (byKind) return byKind;
    }
    return b.score - a.score;
  });
  return { words, matches: results.map(({ entry }) => entry) };
}
