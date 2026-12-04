import type { RagResult } from "../lib/portfolio-rag/service";
import { onPageLoad } from "./page-lifecycle";

type EvidenceItem = RagResult["sources"][number];
type StoredEntry =
  | { role: "user"; text: string }
  | { role: "assistant"; result: RagResult };
type StoredTurn = { question: string; entities: string[] };
type StoredChatState = { entries: StoredEntry[]; turns: StoredTurn[] };

const STORAGE_KEY = "portfolio-chat-state-v1";
const MAX_ENTRIES = 24;

type Copy = Record<
  | "empty"
  | "matches"
  | "quota"
  | "daily"
  | "seconds"
  | "retry"
  | "outage"
  | "wait"
  | "error"
  | "source"
  | "quoteToggle"
  | "repoLink"
  | "liveLink",
  string
>;

function ownHref(href: string) {
  return /^\/(en|es|de|ru|ja)\/(?:(?:projects|blog)\/[a-z0-9-]+\/|projects\/|uses\/|bookshelf\/|#(?:about|credentials|experience|skills)|#(?:experience|skills|academic|credentials?|language)-[a-z0-9-]+)$/.test(
    href,
  );
}

function safeExternalHref(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "github.com" ||
      host === "gitlab.com" ||
      host === "cristianarando.github.io" ||
      host === "onelink-saas.vercel.app" ||
      host === "cristianarando.dev" ||
      host.endsWith(".cristianarando.dev")
    );
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidEvidence(value: unknown): value is EvidenceItem {
  if (!isRecord(value)) return false;
  if (
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.entity) ||
    !isNonEmptyString(value.title) ||
    typeof value.href !== "string" ||
    !ownHref(value.href) ||
    !isNonEmptyString(value.section) ||
    typeof value.quote !== "string"
  ) {
    return false;
  }
  if (value.links !== undefined) {
    if (!isRecord(value.links)) return false;
    if (
      value.links.github !== undefined &&
      (typeof value.links.github !== "string" ||
        !safeExternalHref(value.links.github))
    ) {
      return false;
    }
    if (
      value.links.live !== undefined &&
      (typeof value.links.live !== "string" ||
        !safeExternalHref(value.links.live))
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

function isValidResult(value: unknown): value is RagResult {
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
    (typeof value.reply !== "string" || value.reply.length > 650)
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

function loadState(): StoredChatState {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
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
          isRecord(item) &&
          isNonEmptyString(item.question) &&
          item.question.length <= 400 &&
          Array.isArray(item.entities) &&
          item.entities.every(
            (entity) =>
              typeof entity === "string" && /^[a-z0-9-]+$/i.test(entity),
          )
        ) {
          turns.push({
            question: item.question,
            entities: item.entities.slice(0, 5),
          });
        }
      }
    }

    return {
      entries: entries.slice(-MAX_ENTRIES),
      turns: turns.slice(-3),
    };
  } catch {
    return { entries: [], turns: [] };
  }
}

function saveState(state: StoredChatState) {
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        entries: state.entries.slice(-MAX_ENTRIES),
        turns: state.turns.slice(-3),
      }),
    );
  } catch {
    // Ignore storage quota or restricted-session failures cleanly.
  }
}

function clearState() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore restricted-session failures cleanly.
  }
}

export function initPortfolioChat() {
  onPageLoad((signal) => {
    const root = document.querySelector<HTMLElement>("[data-portfolio-chat]");
    if (!root) return;
    const locale = root.dataset.locale;
    const required = <T extends HTMLElement>(name: string) =>
      root.querySelector<T>(`[data-chat-${name}]`)!;
    const dialog = required<HTMLDialogElement>("dialog");
    const launch = required<HTMLButtonElement>("open");
    const close = required<HTMLButtonElement>("close");
    const clear = required<HTMLButtonElement>("clear");
    const form = required<HTMLFormElement>("form");
    const input = required<HTMLInputElement>("input");
    const send = required<HTMLButtonElement>("send");
    const history = required("history");
    const messages = required("messages");
    const status = required("status");
    const countdown = required("timer");
    const expand = required<HTMLButtonElement>("expand");
    const sendLabel = send.textContent ?? "";

    expand.addEventListener(
      "click",
      () => {
        expand.setAttribute(
          "aria-pressed",
          String(dialog.classList.toggle("is-expanded")),
        );
      },
      { signal },
    );
    input.addEventListener(
      "input",
      () => {
        send.textContent = sendLabel;
      },
      { signal },
    );

    const c = JSON.parse(root.dataset.chatCopy ?? "{}") as Copy;
    const saved = loadState();
    let active: AbortController | undefined;
    let timer: number | undefined;
    let retryAt = 0;
    let lastAttempt = "";
    let entries: StoredEntry[] = saved.entries;
    let turns: StoredTurn[] = saved.turns;

    const setBusy = (busy: boolean) => {
      send.disabled = busy;
      if (busy) status.textContent = c.wait;
    };

    clear.addEventListener(
      "click",
      () => {
        active?.abort();
        active = undefined;
        entries = [];
        turns = [];
        clearState();
        lastAttempt = "";
        retryAt = 0;
        if (timer !== undefined) {
          window.clearInterval(timer);
          timer = undefined;
        }
        messages.replaceChildren();
        status.textContent = "";
        countdown.textContent = "";
        send.disabled = false;
        send.textContent = sendLabel;
        input.focus();
      },
      { signal },
    );

    launch.addEventListener(
      "click",
      () => {
        if (dialog.open) return;
        dialog.showModal();
        launch.setAttribute("aria-expanded", "true");
        if (messages.childElementCount > 0) {
          history.scrollTop = history.scrollHeight;
        }
        // Keep mobile keyboards closed until the visitor chooses to type.
        close.focus();
      },
      { signal },
    );
    close.addEventListener("click", () => dialog.close(), { signal });
    dialog.addEventListener(
      "close",
      () => {
        active?.abort();
        active = undefined;
        setBusy(false);
        if (!retryAt) status.textContent = "";
        launch.setAttribute("aria-expanded", "false");
        launch.focus({ preventScroll: true });
      },
      { signal },
    );

    function speech(text: string, mine = false) {
      const node = document.createElement("div");
      node.className = `portfolio-chat__bubble ${mine ? "portfolio-chat__mine bg-primary text-primary-content" : "bg-base-100"}`;
      node.textContent = text;
      return node;
    }

    function internalLink(
      source: RagResult["sources"][number],
      labelText: string,
      className = "link link-primary font-medium",
    ) {
      const a = document.createElement("a");
      a.className = className;
      a.href = source.href;
      // Native fragment navigation dispatches hashchange for tab-backed citations.
      if (source.href.includes("#")) a.dataset.astroReload = "";
      a.addEventListener(
        "click",
        (event) => {
          if (
            event.button === 0 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            !event.shiftKey
          ) {
            dialog.close();
          }
        },
        { signal },
      );
      a.textContent = labelText;
      return a;
    }

    function externalLink(href: string, labelText: string) {
      const a = document.createElement("a");
      a.className = "link link-hover opacity-80";
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = labelText;
      return a;
    }

    function draw(result: RagResult) {
      const bubble = speech(
        result.notice?.kind === "daily_quota"
          ? c.daily
          : result.status === "conversational"
            ? (result.reply ?? "")
            : result.status === "insufficient_evidence"
              ? (result.reply ?? c.empty)
              : result.status === "matches"
                ? result.notice?.kind === "provider_unavailable"
                  ? c.outage
                  : c.matches
                : "",
      );

      if (result.status === "answered") {
        const citedIndex = new Map<string, number>();
        const citedSources: {
          index: number;
          source: RagResult["sources"][number];
          sections: string[];
          github?: string;
          live?: string;
        }[] = [];
        const quoteItems: { index: number; quote: string }[] = [];
        const seenQuotes = new Set<string>();

        for (const claim of result.claims) {
          const source = result.sources.find((p) => p.id === claim.sourceId);
          if (!source || !ownHref(source.href)) continue;

          let idx = citedIndex.get(source.href);
          if (idx === undefined) {
            idx = citedSources.length + 1;
            citedIndex.set(source.href, idx);
            citedSources.push({
              index: idx,
              source,
              sections: source.section ? [source.section] : [],
              ...(safeExternalHref(source.links?.github)
                ? { github: source.links!.github }
                : {}),
              ...(safeExternalHref(source.links?.live)
                ? { live: source.links!.live }
                : {}),
            });
          } else {
            const existing = citedSources[idx - 1];
            if (source.section && !existing.sections.includes(source.section)) {
              existing.sections.push(source.section);
            }
            if (!existing.github && safeExternalHref(source.links?.github)) {
              existing.github = source.links!.github;
            }
            if (!existing.live && safeExternalHref(source.links?.live)) {
              existing.live = source.links!.live;
            }
          }

          const p = document.createElement("p");
          p.className = "leading-relaxed mb-2 last:mb-0";
          p.append(document.createTextNode(claim.text));
          const chip = internalLink(
            source,
            `[${idx}]`,
            "badge badge-xs badge-primary badge-outline ml-1.5 align-baseline no-underline",
          );
          chip.setAttribute("aria-label", `${c.source}: ${source.title}`);
          p.append(chip);
          bubble.append(p);

          const quoteKey = `${idx}\0${claim.quote}`;
          if (!seenQuotes.has(quoteKey)) {
            seenQuotes.add(quoteKey);
            quoteItems.push({ index: idx, quote: claim.quote });
          }
        }

        if (citedSources.length) {
          const sourcesBar = document.createElement("div");
          sourcesBar.className =
            "flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3 pt-2 border-t border-base-content/10 text-xs";
          for (const {
            index,
            source,
            sections,
            github,
            live,
          } of citedSources) {
            const item = document.createElement("span");
            item.className = "inline-flex flex-wrap items-center gap-1.5";
            const label = sections.length
              ? `[${index}] ${source.title} · ${sections.join(", ")}`
              : `[${index}] ${source.title}`;
            item.append(internalLink(source, label));
            if (github) {
              item.append(externalLink(github, c.repoLink));
            }
            if (live) {
              item.append(externalLink(live, c.liveLink));
            }
            sourcesBar.append(item);
          }
          bubble.append(sourcesBar);
        }

        if (quoteItems.length) {
          const details = document.createElement("details");
          details.className = "mt-2 text-xs";
          const summary = document.createElement("summary");
          summary.className =
            "cursor-pointer opacity-80 hover:opacity-100 select-none";
          summary.textContent = c.quoteToggle;
          details.append(summary);
          for (const { index, quote } of quoteItems) {
            const block = document.createElement("blockquote");
            block.className =
              "mt-1.5 border-l-2 border-primary/50 pl-2 opacity-85";
            block.textContent = `[${index}] “${quote}”`;
            details.append(block);
          }
          bubble.append(details);
        }
      } else if (result.status === "matches") {
        const seenHrefs = new Set<string>();
        for (const source of result.sources) {
          if (!ownHref(source.href) || seenHrefs.has(source.href)) continue;
          seenHrefs.add(source.href);
          const row = document.createElement("div");
          row.className = "mt-2 space-y-1";
          const header = document.createElement("div");
          header.className = "flex flex-wrap items-center gap-2 text-xs";
          header.append(
            internalLink(
              source,
              `${c.source}: ${source.title} · ${source.section}`,
            ),
          );
          if (safeExternalHref(source.links?.github)) {
            header.append(externalLink(source.links!.github!, c.repoLink));
          }
          if (safeExternalHref(source.links?.live)) {
            header.append(externalLink(source.links!.live!, c.liveLink));
          }
          const excerpt = document.createElement("p");
          excerpt.className = "text-xs opacity-85";
          excerpt.textContent = source.quote;
          row.append(header, excerpt);
          bubble.append(row);
        }
      }
      messages.append(bubble);
    }

    for (const entry of entries) {
      if (entry.role === "user") {
        messages.append(speech(entry.text, true));
      } else {
        draw(entry.result);
      }
    }

    function cool(seconds: number) {
      if (timer !== undefined) window.clearInterval(timer);
      status.textContent = c.quota + "…";
      retryAt = Date.now() + Math.max(1, Math.min(300, seconds)) * 1000;
      function tick() {
        const left = Math.ceil((retryAt - Date.now()) / 1000);
        if (left <= 0) {
          retryAt = 0;
          if (timer !== undefined) window.clearInterval(timer);
          timer = undefined;
          status.textContent = "";
          countdown.textContent = "";
          if (!input.value.trim()) {
            input.value = lastAttempt;
            send.textContent = c.retry;
          }
          send.disabled = !!active;
        } else {
          countdown.textContent = `${left} ${c.seconds}`;
          send.disabled = true;
        }
      }
      tick();
      timer = window.setInterval(tick, 1000);
    }

    async function submit(question: string) {
      if (!question || active || retryAt > Date.now()) return;
      const pending = new AbortController();
      active = pending;
      lastAttempt = question;
      input.value = "";
      send.textContent = sendLabel;
      messages.append(speech(question, true));
      entries.push({ role: "user", text: question });
      if (entries.length > MAX_ENTRIES) {
        entries = entries.slice(-MAX_ENTRIES);
      }
      while (messages.childElementCount > MAX_ENTRIES) {
        messages.firstElementChild?.remove();
      }
      saveState({ entries, turns });
      history.scrollTop = history.scrollHeight;
      setBusy(true);
      try {
        const response = await fetch("/api/portfolio-chat/", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            question,
            locale,
            ...(turns.length ? { history: turns.slice(-3) } : {}),
          }),
          signal: AbortSignal.any([
            signal,
            pending.signal,
            AbortSignal.timeout(18000),
          ]),
        });
        if (!response.ok) throw new Error("unavailable");
        const result = (await response.json()) as RagResult;
        if (active !== pending) return;
        draw(result);
        entries.push({ role: "assistant", result });
        if (entries.length > MAX_ENTRIES) {
          entries = entries.slice(-MAX_ENTRIES);
        }
        while (messages.childElementCount > MAX_ENTRIES) {
          messages.firstElementChild?.remove();
        }
        const entities = [
          ...new Set(result.sources.map((s) => s.entity)),
        ].slice(0, 5);
        if (entities.length) {
          turns.push({ question, entities });
          if (turns.length > 3) turns = turns.slice(-3);
        }
        saveState({ entries, turns });
        if (result.notice?.kind === "rate_limited") {
          cool(result.notice.retryAfterSeconds);
        } else {
          status.textContent = "";
        }
        history.scrollTop = history.scrollHeight;
      } catch {
        if (!signal.aborted && active === pending) {
          status.textContent = c.error;
          if (!input.value.trim()) input.value = question;
        }
      } finally {
        if (active === pending) {
          active = undefined;
          send.disabled = retryAt > Date.now();
        }
      }
    }

    form.addEventListener(
      "submit",
      (event) => {
        event.preventDefault();
        void submit(input.value.trim());
      },
      { signal },
    );
    required("examples").addEventListener(
      "click",
      (event) => {
        const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
          "[data-chat-example]",
        );
        if (button?.dataset.chatExample) {
          void submit(button.dataset.chatExample);
        }
      },
      { signal },
    );
    return () => {
      active?.abort();
      if (timer !== undefined) window.clearInterval(timer);
      if (dialog.open) dialog.close();
    };
  });
}
