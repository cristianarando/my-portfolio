import type { RagResult } from "../lib/portfolio-rag/service";
import { onPageLoad } from "./page-lifecycle";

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
    let active: AbortController | undefined;
    let timer: number | undefined;
    let retryAt = 0;
    let lastAttempt = "";
    let turns: { question: string; entities: string[] }[] = [];

    const setBusy = (busy: boolean) => {
      send.disabled = busy;
      if (busy) status.textContent = c.wait;
    };

    clear.addEventListener(
      "click",
      () => {
        active?.abort();
        active = undefined;
        turns = [];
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
          : result.status === "insufficient_evidence"
            ? c.empty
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
        }[] = [];
        const quoteItems: { index: number; quote: string }[] = [];

        for (const claim of result.claims) {
          const source = result.sources.find((p) => p.id === claim.sourceId);
          if (!source || !ownHref(source.href)) continue;

          let idx = citedIndex.get(source.id);
          if (idx === undefined) {
            idx = citedSources.length + 1;
            citedIndex.set(source.id, idx);
            citedSources.push({ index: idx, source });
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
          quoteItems.push({ index: idx, quote: claim.quote });
        }

        if (citedSources.length) {
          const sourcesBar = document.createElement("div");
          sourcesBar.className =
            "flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3 pt-2 border-t border-base-content/10 text-xs";
          for (const { index, source } of citedSources) {
            const item = document.createElement("span");
            item.className = "inline-flex flex-wrap items-center gap-1.5";
            item.append(
              internalLink(
                source,
                `[${index}] ${source.title} · ${source.section}`,
              ),
            );
            if (safeExternalHref(source.links?.github)) {
              item.append(externalLink(source.links!.github!, c.repoLink));
            }
            if (safeExternalHref(source.links?.live)) {
              item.append(externalLink(source.links!.live!, c.liveLink));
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
      } else {
        for (const source of result.sources) {
          if (!ownHref(source.href)) continue;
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
      while (messages.childElementCount > 23) {
        messages.firstElementChild?.remove();
      }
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
        const entities = [
          ...new Set(result.sources.map((s) => s.entity)),
        ].slice(0, 5);
        if (entities.length) {
          turns.push({ question, entities });
          if (turns.length > 3) turns = turns.slice(-3);
        }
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
