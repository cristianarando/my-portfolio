import type { RagResult } from "../lib/portfolio-rag/service";
import { onPageLoad } from "./page-lifecycle";
import { playUiTick } from "./ui-effects.ts";

type EvidenceItem = RagResult["sources"][number];
type StoredEntry =
  | { role: "user"; text: string }
  | { role: "assistant"; result: RagResult };
type StoredTurn = { question: string; answer?: string; entities?: string[] };
type StoredChatState = {
  entries: StoredEntry[];
  turns: StoredTurn[];
  open?: boolean;
};

const STORAGE_KEY = "portfolio-chat-state-v2";
const MAX_ENTRIES = 24;
const MAX_TURNS = 6;
const MAX_REPLY_LENGTH = 2800;
const MAX_TURN_ANSWER_LENGTH = 2800;

type Copy = Record<
  | "empty"
  | "matches"
  | "quota"
  | "daily"
  | "seconds"
  | "retry"
  | "outage"
  | "wait"
  | "suggestions"
  | "moreBelow"
  | "stop"
  | "copy"
  | "copied"
  | "error"
  | "source"
  | "quoteToggle"
  | "contextLabel"
  | "contextProjectArch"
  | "contextProjectTradeoffs"
  | "contextPostSummary"
  | "contextPostSystems"
  | "repoLink"
  | "liveLink"
  | "githubLink"
  | "linkedinLink"
  | "emailLink"
  | "linksHubLink"
  | "cvLink"
  | "twitterLink",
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

function safeEmailHref(raw?: string): boolean {
  return Boolean(
    raw && /^mailto:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw),
  );
}

function safeCvHref(raw?: string): boolean {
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
    window.sessionStorage.setItem(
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
    const rawAvatar = root.dataset.avatarSrc;
    const avatarSrc =
      rawAvatar && rawAvatar.startsWith("/") && !rawAvatar.startsWith("//")
        ? rawAvatar
        : undefined;
    const required = <T extends HTMLElement>(name: string) =>
      root.querySelector<T>(`[data-chat-${name}]`)!;
    const dialog = required<HTMLDialogElement>("dialog");
    const launch = required<HTMLButtonElement>("open");
    const close = required<HTMLButtonElement>("close");
    const clear = required<HTMLButtonElement>("clear");
    const form = required<HTMLFormElement>("form");
    const input = required<HTMLInputElement | HTMLTextAreaElement>("input");
    const send = required<HTMLButtonElement>("send");
    const history = required("history");
    const messages = required("messages");
    const status = required("status");
    const srStatus = root.querySelector<HTMLElement>("[data-chat-sr-status]");
    const countdown = required("timer");
    const expand = required<HTMLButtonElement>("expand");
    const starters = root.querySelector<HTMLElement>("[data-chat-starters]");
    const suggestionsToggle = root.querySelector<HTMLButtonElement>(
      "[data-chat-suggestions-toggle]",
    );
    const scrollPill = root.querySelector<HTMLButtonElement>(
      "[data-chat-scroll-pill]",
    );
    const sendLabel = send.textContent ?? "";

    const emitSound = (
      kind: "tick" | "click" | "open" | "close" | "confirm" | "receive",
    ) => {
      if (typeof playUiTick === "function") {
        playUiTick(kind);
      }
    };

    const syncComposerHeight = () => {
      if (input.tagName === "TEXTAREA") {
        input.style.height = "auto";
        input.style.height = `${Math.min(input.scrollHeight, 96)}px`;
      }
    };

    const syncStartersVisibility = (show?: boolean) => {
      if (!starters || !suggestionsToggle) return;
      const hasHistory = entries.length > 0;
      if (!hasHistory) {
        suggestionsToggle.hidden = true;
        starters.hidden = false;
        suggestionsToggle.setAttribute("aria-expanded", "true");
        return;
      }
      suggestionsToggle.hidden = false;
      const nextOpen =
        show ?? suggestionsToggle.getAttribute("aria-expanded") === "true";
      starters.hidden = !nextOpen;
      suggestionsToggle.setAttribute("aria-expanded", String(nextOpen));
    };

    const hideScrollPill = () => {
      if (scrollPill) scrollPill.hidden = true;
    };

    const scrollToElementTop = (el: HTMLElement) => {
      const targetTop = Math.max(0, el.offsetTop - 12);
      if (typeof history.scrollTo === "function") {
        try {
          history.scrollTo({ top: targetTop, behavior: "smooth" });
        } catch {
          history.scrollTop = targetTop;
        }
      } else {
        history.scrollTop = targetTop;
      }
      if (scrollPill) {
        const overflows =
          el.offsetTop + el.offsetHeight >
            targetTop + history.clientHeight + 24 && history.clientHeight > 0;
        scrollPill.hidden = !overflows;
      }
    };

    const scrollToBottom = () => {
      if (typeof history.scrollTo === "function") {
        try {
          history.scrollTo({ top: history.scrollHeight, behavior: "smooth" });
        } catch {
          history.scrollTop = history.scrollHeight;
        }
      } else {
        history.scrollTop = history.scrollHeight;
      }
      hideScrollPill();
    };

    expand.addEventListener(
      "click",
      () => {
        const nextExpanded = dialog.classList.toggle("is-expanded");
        expand.setAttribute("aria-pressed", String(nextExpanded));
        emitSound(nextExpanded ? "open" : "close");
      },
      { signal },
    );
    suggestionsToggle?.addEventListener(
      "click",
      () => {
        const nextOpen =
          suggestionsToggle.getAttribute("aria-expanded") !== "true";
        syncStartersVisibility(nextOpen);
        emitSound("tick");
      },
      { signal },
    );
    scrollPill?.addEventListener(
      "click",
      () => {
        scrollToBottom();
        emitSound("tick");
      },
      { signal },
    );
    history.addEventListener(
      "scroll",
      () => {
        if (
          scrollPill &&
          !scrollPill.hidden &&
          history.scrollHeight - history.scrollTop - history.clientHeight <= 24
        ) {
          scrollPill.hidden = true;
        }
      },
      { passive: true, signal },
    );
    input.addEventListener(
      "input",
      () => {
        if (!active) send.textContent = sendLabel;
        syncComposerHeight();
      },
      { signal },
    );
    input.addEventListener(
      "keydown",
      (event) => {
        if (
          input.tagName === "TEXTAREA" &&
          event instanceof KeyboardEvent &&
          event.key === "Enter" &&
          !event.shiftKey &&
          !event.isComposing
        ) {
          event.preventDefault();
          form.requestSubmit();
        }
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
    let isOpen = Boolean(saved.open);
    let tearingDown = false;
    let skeletonRow: HTMLElement | undefined;

    const removeSkeleton = () => {
      skeletonRow?.remove();
      skeletonRow = undefined;
    };

    const setBusy = (busy: boolean) => {
      if (busy) {
        send.type = "button";
        send.disabled = false;
        send.dataset.busy = "true";
        send.textContent = c.stop || "Stop";
        if (srStatus) srStatus.textContent = c.wait;
      } else {
        send.type = "submit";
        delete send.dataset.busy;
        send.textContent = sendLabel;
        send.disabled = retryAt > Date.now();
        if (srStatus) srStatus.textContent = "";
      }
    };

    const openDialog = () => {
      if (dialog.open) return;
      dialog.show();
      isOpen = true;
      saveState({ entries, turns, open: true });
      launch.setAttribute("aria-expanded", "true");
      const lastRow = messages.lastElementChild as HTMLElement | null;
      if (lastRow) {
        scrollToElementTop(lastRow);
      }
    };

    clear.addEventListener(
      "click",
      () => {
        active?.abort();
        active = undefined;
        removeSkeleton();
        entries = [];
        turns = [];
        if (dialog.open) {
          saveState({ entries: [], turns: [], open: true });
        } else {
          clearState();
        }
        lastAttempt = "";
        retryAt = 0;
        if (timer !== undefined) {
          window.clearInterval(timer);
          timer = undefined;
        }
        messages.replaceChildren();
        status.textContent = "";
        if (srStatus) srStatus.textContent = "";
        countdown.textContent = "";
        setBusy(false);
        hideScrollPill();
        syncStartersVisibility(true);
        syncComposerHeight();
        input.focus();
      },
      { signal },
    );

    launch.addEventListener(
      "click",
      () => {
        if (dialog.open) {
          dialog.close();
          return;
        }
        openDialog();
        if (
          typeof window.matchMedia === "function" &&
          window.matchMedia("(pointer: fine)").matches
        ) {
          input.focus({ preventScroll: true });
        } else {
          // Keep mobile keyboards closed until the visitor chooses to type.
          close.focus();
        }
      },
      { signal },
    );
    close.addEventListener("click", () => dialog.close(), { signal });
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape" && dialog.open) {
          dialog.close();
        }
      },
      { signal },
    );
    dialog.addEventListener(
      "close",
      () => {
        active?.abort();
        active = undefined;
        removeSkeleton();
        setBusy(false);
        if (!retryAt) status.textContent = "";
        launch.setAttribute("aria-expanded", "false");
        if (!tearingDown) {
          isOpen = false;
          saveState({ entries, turns, open: false });
          launch.focus({ preventScroll: true });
        }
      },
      { signal },
    );

    function speech(text: string, mine = false) {
      const node = document.createElement("div");
      node.className = `portfolio-chat__bubble ${mine ? "portfolio-chat__mine bg-primary text-primary-content" : "bg-base-200/80 border border-base-content/8"}`;
      node.textContent = text;
      return node;
    }

    function chipIcon(kind: "internal" | "external" | "mail"): SVGSVGElement {
      const svgNs = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNs, "svg");
      svg.setAttribute("width", "12");
      svg.setAttribute("height", "12");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("class", "portfolio-chat__chip-icon shrink-0");

      const addPath = (d: string) => {
        const path = document.createElementNS(svgNs, "path");
        path.setAttribute("d", d);
        svg.append(path);
      };

      if (kind === "mail") {
        const rect = document.createElementNS(svgNs, "rect");
        rect.setAttribute("width", "20");
        rect.setAttribute("height", "16");
        rect.setAttribute("x", "2");
        rect.setAttribute("y", "4");
        rect.setAttribute("rx", "2");
        svg.append(rect);
        addPath("m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7");
      } else if (kind === "internal") {
        addPath("M7 17 17 7");
        addPath("M7 7h10v10");
      } else {
        addPath("M15 3h6v6");
        addPath("M10 14 21 3");
        addPath("M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6");
      }
      return svg;
    }

    function appendInlineFormatted(target: HTMLElement, text: string) {
      const pattern = /\*\*([^*\n]+?)\*\*/g;
      let cursor = 0;
      for (const match of text.matchAll(pattern)) {
        const index = match.index ?? 0;
        if (index > cursor) {
          target.append(document.createTextNode(text.slice(cursor, index)));
        }
        const strong = document.createElement("strong");
        strong.className = "font-semibold";
        strong.textContent = match[1];
        target.append(strong);
        cursor = index + match[0].length;
      }
      if (cursor < text.length) {
        target.append(document.createTextNode(text.slice(cursor)));
      }
    }

    function appendFormattedProse(container: HTMLElement, prose: string) {
      const normalized = prose.replace(/\r\n?/g, "\n").trim();
      if (!normalized) return;

      let paraLines: string[] = [];
      let list: HTMLUListElement | undefined;

      const flushParagraph = () => {
        if (!paraLines.length) return;
        const p = document.createElement("p");
        p.className = "leading-relaxed mb-2 last:mb-0";
        appendInlineFormatted(p, paraLines.join(" "));
        container.append(p);
        paraLines = [];
      };

      const flushList = () => {
        if (!list) return;
        container.append(list);
        list = undefined;
      };

      for (const rawLine of normalized.split("\n")) {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          flushParagraph();
          flushList();
          continue;
        }
        const bullet = rawLine.match(/^\s*(?:[-*]|\u2022)\s+(.+)$/);
        if (bullet) {
          flushParagraph();
          if (!list) {
            list = document.createElement("ul");
            list.className = "portfolio-chat__list";
          }
          const li = document.createElement("li");
          appendInlineFormatted(li, bullet[1].trim());
          list.append(li);
          continue;
        }
        flushList();
        paraLines.push(trimmed);
      }

      flushParagraph();
      flushList();
    }

    function internalLink(
      href: string,
      labelText: string,
      className = "link link-primary font-medium",
    ) {
      const a = document.createElement("a");
      a.className = className;
      a.href = href;
      // Native fragment navigation dispatches hashchange for tab-backed citations.
      if (href.includes("#")) a.dataset.astroReload = "";
      a.addEventListener(
        "click",
        (event) => {
          if (
            event.button === 0 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            !event.shiftKey &&
            typeof window.matchMedia === "function" &&
            window.matchMedia("(max-width: 63.99rem)").matches
          ) {
            dialog.close();
          }
        },
        { signal },
      );
      a.append(chipIcon("internal"), document.createTextNode(labelText));
      return a;
    }

    function createAvatarImg() {
      const avatar = document.createElement("img");
      avatar.className =
        "portfolio-chat__row-avatar rounded-full object-cover ring-1 ring-primary/35 shrink-0";
      avatar.src = avatarSrc!;
      avatar.alt = "";
      avatar.width = 24;
      avatar.height = 24;
      return avatar;
    }

    function createCopyButton(textToCopy: string) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "portfolio-chat__copy-btn";
      btn.setAttribute("aria-label", c.copy || "Copy reply");
      btn.title = c.copy || "Copy reply";

      const svgNs = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNs, "svg");
      svg.setAttribute("width", "13");
      svg.setAttribute("height", "13");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "1.9");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");

      const rect = document.createElementNS(svgNs, "rect");
      rect.setAttribute("width", "14");
      rect.setAttribute("height", "14");
      rect.setAttribute("x", "8");
      rect.setAttribute("y", "8");
      rect.setAttribute("rx", "2");
      const path = document.createElementNS(svgNs, "path");
      path.setAttribute(
        "d",
        "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
      );
      svg.append(rect, path);
      btn.append(svg);

      btn.addEventListener(
        "click",
        async () => {
          try {
            await navigator.clipboard?.writeText(textToCopy);
            if (signal.aborted) return;
            btn.dataset.copied = "true";
            btn.title = c.copied || "Copied";
            emitSound("confirm");
            window.setTimeout(() => {
              if (!signal.aborted) {
                delete btn.dataset.copied;
                btn.title = c.copy || "Copy reply";
              }
            }, 1400);
          } catch {
            /* Clipboard optional. */
          }
        },
        { signal },
      );
      return btn;
    }

    function createSkeletonRow() {
      const row = document.createElement("div");
      row.className = "portfolio-chat__row portfolio-chat__skeleton-row";
      row.setAttribute("aria-hidden", "true");
      if (avatarSrc) row.append(createAvatarImg());

      const card = document.createElement("div");
      card.className = "portfolio-chat__skeleton";
      for (const width of ["92%", "74%", "50%"]) {
        const line = document.createElement("span");
        line.className = "portfolio-chat__skeleton-line";
        line.style.width = width;
        card.append(line);
      }
      row.append(card);
      return row;
    }

    function assistantRow(
      bubble: HTMLElement,
      copyText?: string,
      animate = false,
    ) {
      const row = document.createElement("div");
      row.className = animate
        ? "portfolio-chat__row portfolio-chat__reply-enter"
        : "portfolio-chat__row";
      if (avatarSrc) {
        row.append(createAvatarImg());
      }
      if (copyText) {
        const wrap = document.createElement("div");
        wrap.className = "portfolio-chat__bubble-wrap";
        wrap.append(bubble, createCopyButton(copyText));
        row.append(wrap);
      } else {
        row.append(bubble);
      }
      return row;
    }

    function externalLink(
      href: string,
      labelText: string,
      openNewTab = true,
      className = "portfolio-chat__chip portfolio-chat__chip--ext",
    ) {
      const a = document.createElement("a");
      a.className = className;
      a.href = href;
      if (openNewTab) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      a.append(
        chipIcon(openNewTab ? "external" : "mail"),
        document.createTextNode(labelText),
      );
      return a;
    }

    function appendChips(bubble: HTMLElement, sources: RagResult["sources"]) {
      const unique: RagResult["sources"][number][] = [];
      const seenSources = new Set<string>();
      for (const source of sources) {
        if (source.href !== undefined && !ownHref(source.href)) continue;
        const key = source.href
          ? `href:${source.href}`
          : `entity:${source.entity}`;
        if (seenSources.has(key)) continue;
        seenSources.add(key);
        unique.push(source);
        if (unique.length >= 3) break;
      }
      if (!unique.length) return;
      const bar = document.createElement("div");
      bar.className = "portfolio-chat__chips";
      const seenHrefs = new Set<string>();
      const seenActions = new Set<string>();
      const pushAction = (
        href: string | undefined,
        valid: boolean,
        label: string,
        openNewTab = true,
      ) => {
        if (!href || !valid || seenActions.has(href)) return;
        seenActions.add(href);
        bar.append(externalLink(href, label, openNewTab));
      };
      for (const source of unique) {
        if (
          source.href &&
          ownHref(source.href) &&
          !seenHrefs.has(source.href)
        ) {
          seenHrefs.add(source.href);
          const chip = internalLink(
            source.href,
            source.title,
            "portfolio-chat__chip",
          );
          chip.setAttribute("aria-label", `${c.source}: ${source.title}`);
          bar.append(chip);
        }
        const links = source.links;
        if (!links) continue;
        const githubLabel = source.entity.startsWith("contact")
          ? c.githubLink
          : c.repoLink;
        pushAction(
          links.linkedin,
          safeExternalHref(links.linkedin),
          c.linkedinLink,
        );
        pushAction(links.github, safeExternalHref(links.github), githubLabel);
        pushAction(links.live, safeExternalHref(links.live), c.liveLink);
        pushAction(links.email, safeEmailHref(links.email), c.emailLink, false);
        pushAction(links.cv, safeCvHref(links.cv), c.cvLink);
        pushAction(
          links.linksHub,
          safeExternalHref(links.linksHub),
          c.linksHubLink,
        );
        pushAction(
          links.twitter,
          safeExternalHref(links.twitter),
          c.twitterLink,
        );
      }
      if (bar.childElementCount > 0) {
        bubble.append(bar);
      }
    }

    function appendQuotes(
      bubble: HTMLElement,
      claims: RagResult["claims"],
      sources: RagResult["sources"],
    ) {
      if (!claims.length) return;
      const sourceById = new Map(sources.map((source) => [source.id, source]));
      const seenQuotes = new Set<string>();
      const items: Array<{ quote: string; source?: EvidenceItem }> = [];

      for (const claim of claims) {
        const quote = claim.quote.trim();
        if (!quote || seenQuotes.has(quote)) continue;
        seenQuotes.add(quote);
        items.push({ quote, source: sourceById.get(claim.sourceId) });
        if (items.length >= 4) break;
      }
      if (!items.length) return;

      const details = document.createElement("details");
      details.className = "portfolio-chat__quotes";

      const summary = document.createElement("summary");
      summary.className = "portfolio-chat__quotes-summary";
      summary.textContent = `\u2713 ${items.length} · ${c.quoteToggle}`;
      details.append(summary);

      const list = document.createElement("div");
      list.className = "portfolio-chat__quotes-list";

      for (const item of items) {
        const blockquote = document.createElement("blockquote");
        blockquote.className = "portfolio-chat__quote";

        if (item.source) {
          const cite = document.createElement("cite");
          cite.className = "portfolio-chat__quote-cite";
          cite.textContent = `${item.source.title} · ${item.source.section}`;
          blockquote.append(cite);
        }

        const textSpan = document.createElement("span");
        textSpan.className = "portfolio-chat__quote-text";
        textSpan.textContent = `\u201C${item.quote}\u201D`;
        blockquote.append(textSpan);
        list.append(blockquote);
      }

      details.append(list);
      bubble.append(details);
    }

    function draw(result: RagResult, animate = false) {
      const daily = result.notice?.kind === "daily_quota";
      const bubble = speech(
        daily
          ? c.daily
          : result.status === "matches"
            ? result.notice?.kind === "provider_unavailable"
              ? c.outage
              : c.matches
            : "",
      );

      if (!daily && result.status === "answered") {
        const prose =
          result.reply?.trim() ||
          result.claims.map((claim) => claim.text).join("\n\n");
        appendFormattedProse(bubble, prose);
        appendQuotes(bubble, result.claims, result.sources);
        appendChips(bubble, result.sources);
      } else if (!daily && result.status === "conversational") {
        appendFormattedProse(bubble, result.reply ?? "");
      } else if (!daily && result.status === "insufficient_evidence") {
        appendFormattedProse(bubble, result.reply ?? c.empty);
      } else if (result.status === "matches") {
        const seenKeys = new Set<string>();
        for (const source of result.sources) {
          if (source.href !== undefined && !ownHref(source.href)) continue;
          const key = source.href
            ? `href:${source.href}`
            : `entity:${source.entity}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          const excerpt = document.createElement("p");
          excerpt.className = "text-xs opacity-85 mt-2";
          excerpt.textContent = `${source.title}: ${source.quote}`;
          bubble.append(excerpt);
        }
        appendChips(bubble, result.sources);
      }
      const copyableText =
        !daily && (result.reply?.trim() || extractAssistantText(result));
      const row = assistantRow(
        bubble,
        typeof copyableText === "string" ? copyableText : undefined,
        animate,
      );
      messages.append(row);
      return row;
    }

    function extractAssistantText(result: RagResult): string {
      if (result.reply?.trim()) return result.reply.trim();
      if (result.status === "answered" && result.claims.length) {
        return result.claims.map((claim) => claim.text).join(" ");
      }
      if (result.status === "matches") {
        return [
          c.matches,
          ...result.sources.map((s) => `${s.title}: ${s.quote}`),
        ].join(" ");
      }
      return c.empty;
    }

    for (const entry of entries) {
      if (entry.role === "user") {
        messages.append(speech(entry.text, true));
      } else {
        draw(entry.result);
      }
    }
    syncStartersVisibility(entries.length === 0);
    if (
      saved.open &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(min-width: 64rem)").matches
    ) {
      openDialog();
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
      syncComposerHeight();
      status.textContent = "";
      hideScrollPill();
      messages.append(speech(question, true));
      entries.push({ role: "user", text: question });
      if (entries.length > MAX_ENTRIES) {
        entries = entries.slice(-MAX_ENTRIES);
      }
      while (messages.childElementCount > MAX_ENTRIES) {
        messages.firstElementChild?.remove();
      }
      syncStartersVisibility(false);
      saveState({ entries, turns, open: isOpen });
      removeSkeleton();
      skeletonRow = createSkeletonRow();
      messages.append(skeletonRow);
      scrollToBottom();
      setBusy(true);
      emitSound("click");
      try {
        const response = await fetch("/api/portfolio-chat/", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            question,
            locale,
            ...(turns.length ? { history: turns.slice(-MAX_TURNS) } : {}),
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
        removeSkeleton();
        const assistantEl = draw(result, true);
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
        const answer = extractAssistantText(result).slice(
          0,
          MAX_TURN_ANSWER_LENGTH,
        );
        turns.push({
          question,
          ...(answer ? { answer } : {}),
          ...(entities.length ? { entities } : {}),
        });
        if (turns.length > MAX_TURNS) turns = turns.slice(-MAX_TURNS);
        saveState({ entries, turns, open: isOpen });
        if (result.notice?.kind === "rate_limited") {
          cool(result.notice.retryAfterSeconds);
        } else {
          status.textContent = "";
        }
        emitSound("receive");
        scrollToElementTop(assistantEl);
        if (
          dialog.open &&
          typeof window.matchMedia === "function" &&
          window.matchMedia("(pointer: fine)").matches
        ) {
          input.focus({ preventScroll: true });
        }
      } catch (err) {
        removeSkeleton();
        const aborted =
          pending.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError");
        if (!signal.aborted && active === pending && !aborted) {
          status.textContent = c.error;
          if (!input.value.trim()) {
            input.value = question;
            syncComposerHeight();
          }
        }
      } finally {
        if (active === pending) {
          active = undefined;
          setBusy(false);
        }
      }
    }

    send.addEventListener(
      "click",
      (event) => {
        if (active && send.dataset.busy === "true") {
          event.preventDefault();
          active.abort();
          removeSkeleton();
          setBusy(false);
          emitSound("close");
        }
      },
      { signal },
    );

    form.addEventListener(
      "submit",
      (event) => {
        event.preventDefault();
        void submit(input.value.trim());
      },
      { signal },
    );
    const handleSuggestedClick = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
        "[data-chat-example]",
      );
      if (button?.dataset.chatExample) {
        void submit(button.dataset.chatExample);
      }
    };
    required("examples").addEventListener("click", handleSuggestedClick, {
      signal,
    });
    root
      .querySelector<HTMLElement>("[data-chat-context]")
      ?.addEventListener("click", handleSuggestedClick, { signal });
    return () => {
      tearingDown = true;
      active?.abort();
      removeSkeleton();
      if (timer !== undefined) window.clearInterval(timer);
      if (dialog.open) dialog.close();
    };
  });
}
