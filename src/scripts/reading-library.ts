import { onPageLoad } from "./page-lifecycle";
import { readingEntries, writeLocal } from "../utils/reader";

export function initReadingLibrary(): void {
  onPageLoad((signal) => {
    const root = document.getElementById("reading-list");
    if (!root) return;

    const render = () => {
      root.replaceChildren();
      const entries = readingEntries().filter(
        (e) => e.saved || e.completed || e.progress > 0.03,
      );
      document.getElementById("reading-empty")!.hidden = entries.length > 0;
      for (const entry of entries) {
        const card = document.createElement("article");
        card.className = "card bg-base-200 p-5 border border-base-300 gap-3";
        const h = document.createElement("h2");
        const a = document.createElement("a");
        a.href = entry.url;
        a.textContent = entry.title;
        a.className =
          "text-sm md:text-base font-semibold hover:text-primary transition-colors";
        h.append(a);
        const p = document.createElement("p");
        p.className = "text-xs opacity-75";
        p.textContent = `${entry.lang} · ${Math.round(entry.progress * 100)}%${entry.completed || entry.progress >= 0.98 ? ` · ${root.dataset.complete}` : ""}`;
        card.append(h, p);
        if (entry.saved) {
          const remove = document.createElement("button");
          remove.className = "btn btn-xs btn-outline w-fit";
          remove.textContent = root.dataset.saved!;
          remove.addEventListener(
            "click",
            () => {
              writeLocal(
                "portfolio-reading-v1",
                readingEntries().map((e) =>
                  e.url === entry.url ? { ...e, saved: false } : e,
                ),
              );
              render();
            },
            { signal },
          );
          card.append(remove);
        }
        root.append(card);
      }
    };

    render();
    document.getElementById("reading-clear")!.addEventListener(
      "click",
      () => {
        writeLocal(
          "portfolio-reading-v1",
          readingEntries()
            .filter((e) => e.saved)
            .map((e) => ({
              ...e,
              progress: 0,
              completed: false,
              heading: "",
              offset: 0,
            })),
        );
        render();
      },
      { signal },
    );
    window.addEventListener("storage", render, { signal });
  });
}
