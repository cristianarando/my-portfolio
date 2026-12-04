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
  | "source",
  string
>;
function ownHref(href: string) {
  return /^\/(en|es)\/(?:(?:projects|blog)\/[a-z0-9-]+\/|projects\/|uses\/|#(?:about|credentials|experience|skills)|#(?:experience|skills|academic|credentials?|language)-[a-z0-9-]+)$/.test(
    href,
  );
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
    const setBusy = (busy: boolean) => {
      send.disabled = busy;
      if (busy) status.textContent = c.wait;
    };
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
      const link = (source: RagResult["sources"][number]) => {
        const a = document.createElement("a");
        a.className = "link link-primary font-medium";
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
            )
              dialog.close();
          },
          { signal },
        );
        a.textContent = `${c.source}: ${source.title} · ${source.section}`;
        return a;
      };
      if (result.status === "answered") {
        for (const claim of result.claims) {
          const source = result.sources.find((p) => p.id === claim.sourceId);
          if (!source || !ownHref(source.href)) continue;
          const block = document.createElement("div");
          block.className = "space-y-1 mb-3 last:mb-0";
          const p = document.createElement("p");
          p.textContent = claim.text;
          const quote = document.createElement("blockquote");
          quote.className = "text-xs border-l border-primary/50 pl-2";
          quote.textContent = claim.quote;
          block.append(p, quote, link(source));
          bubble.append(block);
        }
      } else {
        for (const source of result.sources) {
          if (!ownHref(source.href)) continue;
          const row = document.createElement("div");
          row.className = "mt-2";
          const excerpt = document.createElement("p");
          excerpt.className = "text-xs opacity-85";
          excerpt.textContent = source.quote;
          row.append(link(source), excerpt);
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
      while (messages.childElementCount > 23)
        messages.firstElementChild?.remove();
      history.scrollTop = history.scrollHeight;
      setBusy(true);
      try {
        const response = await fetch("/api/portfolio-chat/", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ question, locale }),
          signal: AbortSignal.any([
            signal,
            pending.signal,
            AbortSignal.timeout(12500),
          ]),
        });
        if (!response.ok) throw new Error("unavailable");
        const result = (await response.json()) as RagResult;
        if (active !== pending) return;
        draw(result);
        if (result.notice?.kind === "rate_limited")
          cool(result.notice.retryAfterSeconds);
        else status.textContent = "";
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
        if (button?.dataset.chatExample)
          void submit(button.dataset.chatExample);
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
