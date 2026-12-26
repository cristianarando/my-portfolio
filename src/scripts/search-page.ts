import { onPageLoad } from "./page-lifecycle";
import { normalizeText } from "../utils/list";
import {
  loadSearchIndex,
  searchEntries,
  type ValidatedSearchEntry,
} from "../utils/search-index";

export function initSearchPage(): void {
  onPageLoad((signal) => {
    const root = document.getElementById("discovery-results");
    if (!root) return;
    const input = document.querySelector<HTMLInputElement>("#discovery-query")!;
    const all = document.querySelector<HTMLInputElement>("#discovery-all")!;
    const status = document.getElementById("discovery-status")!;
    const params = new URLSearchParams(location.search);
    input.value = params.get("q") || "";
    all.checked = params.get("all") === "1";
    const retry =
      document.querySelector<HTMLButtonElement>("#discovery-retry")!;
    let entries: ValidatedSearchEntry[] | undefined;
    let loading = false;

    const render = () => {
      if (!entries) return;
      const { words, matches } = searchEntries(entries, input.value, {
        lang: all.checked ? undefined : root.dataset.lang,
        evidence: params.get("evidence") === "1",
      });

      root.replaceChildren();
      for (const entry of matches.slice(0, 60)) {
        const card = document.createElement("article");
        card.className = "card bg-base-200 border border-base-300 p-5 gap-3";
        const h = document.createElement("h2");
        const a = document.createElement("a");
        a.href = entry.url;
        if (entry.url.includes("#")) a.setAttribute("data-astro-reload", "");
        a.className =
          "text-sm md:text-base font-semibold hover:text-primary transition-colors";
        a.textContent = entry.title;
        h.append(a);
        const meta = document.createElement("p");
        meta.className = "text-xs opacity-70";
        meta.textContent = `${root.dataset[entry.kind] || entry.kind} · ${entry.lang}`;
        const excerpt = document.createElement("p");
        excerpt.className = "text-xs md:text-sm opacity-85 leading-relaxed";
        const firstWord = words[0] || "";
        const normText = normalizeText(entry.text);
        const idx = firstWord ? normText.indexOf(firstWord) : 0;
        let at = 0;
        if (idx > 90) {
          const rawStart = idx - 60;
          const nextSpace = entry.text.indexOf(" ", rawStart);
          at = nextSpace !== -1 && nextSpace < idx ? nextSpace + 1 : rawStart;
        }
        excerpt.textContent = `${at > 0 ? "…" : ""}${entry.text.slice(at, at + 240)}${entry.text.length > at + 240 ? "…" : ""}`;
        card.append(meta, h, excerpt);
        root.append(card);
      }
      status.textContent = matches.length
        ? `${Math.min(matches.length, 60)} / ${matches.length} ${status.dataset.count}`
        : status.dataset.empty!;
    };

    const update = () => {
      const url = new URL(location.href);
      if (input.value.trim()) url.searchParams.set("q", input.value);
      else url.searchParams.delete("q");
      all.checked
        ? url.searchParams.set("all", "1")
        : url.searchParams.delete("all");
      history.replaceState(history.state, "", url);
      render();
    };

    const load = async () => {
      if (loading) return;
      loading = true;
      retry.hidden = true;
      status.textContent = status.dataset.loading!;
      try {
        const data = await loadSearchIndex();
        if (signal.aborted) return;
        entries = data;
        render();
      } catch {
        if (signal.aborted) return;
        status.textContent = status.dataset.error!;
        retry.hidden = false;
      } finally {
        loading = false;
      }
    };

    document.getElementById("discovery-form")!.addEventListener(
      "submit",
      (e) => {
        e.preventDefault();
        update();
        if (!entries) void load();
      },
      { signal },
    );
    retry.addEventListener("click", load, { signal });
    input.addEventListener("input", update, { signal });
    all.addEventListener("change", update, { signal });
    void load();
  });
}
