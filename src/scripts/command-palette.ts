import { navigate } from "astro:transitions/client";
import { onPageLoad } from "./page-lifecycle";
import { playUiTick, toggleUiSound } from "./ui-effects.ts";
import {
  normalizeText,
  scoreSearchEntry,
  tokenizeQuery,
  validateSearchEntries,
  type ValidatedSearchEntry,
} from "../utils/list";

interface PaletteItem {
  id: string;
  title: string;
  badge: string;
  subtitle?: string;
  keywords?: string;
  run: () => void;
}

const THEMES = ["light", "business", "sunset", "aurora", "cyberslate"];
let cachedEntries: ValidatedSearchEntry[] | null = null;
let fetchPromise: Promise<ValidatedSearchEntry[]> | null = null;

async function loadSearchIndex(): Promise<ValidatedSearchEntry[]> {
  if (cachedEntries) return cachedEntries;
  if (!fetchPromise) {
    fetchPromise = fetch("/search-index.json")
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((data: unknown) => {
        cachedEntries = validateSearchEntries(data);
        return cachedEntries;
      })
      .catch(() => {
        fetchPromise = null;
        return [];
      });
  }
  return fetchPromise;
}

export function initCommandPalette(): void {
  onPageLoad((signal) => {
    const modal = document.getElementById(
      "cmd-palette-modal",
    ) as HTMLDialogElement | null;
    const input = document.getElementById(
      "cmd-palette-input",
    ) as HTMLInputElement | null;
    const list = document.getElementById("cmd-palette-list");
    const status = document.getElementById("cmd-palette-status");
    if (!modal || !input || !list || !status) return;

    const d = modal.dataset;
    const lang = d.lang || "en";
    let entries: ValidatedSearchEntry[] = cachedEntries || [];
    let visibleItems: PaletteItem[] = [];
    let activeIndex = 0;

    const closeAndNavigate = (url: string, external = false) => {
      if (modal.open) modal.close();
      if (external) {
        window.open(url, "_blank", "noopener,noreferrer");
        return;
      }
      if (url.includes("#")) {
        window.location.assign(url);
        return;
      }
      navigate(url);
    };

    const cycleTheme = () => {
      const current = document.documentElement.dataset.theme || "business";
      const next = THEMES[(THEMES.indexOf(current) + 1) % THEMES.length];
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem("theme", next);
      } catch {
        /* Theme still applies without storage. */
      }
      document
        .querySelectorAll<HTMLButtonElement>("[data-set-theme]")
        .forEach((btn) => {
          const active = btn.dataset.setTheme === next;
          btn.setAttribute("aria-pressed", String(active));
          btn.querySelector("svg")?.classList.toggle("visible", active);
        });
      status.textContent = `${d.actTheme || "Theme"}: ${next}`;
    };

    const copyEmail = async () => {
      const email = d.email || "";
      try {
        await navigator.clipboard.writeText(email);
        status.textContent = `${d.copied || "Copied"}: ${email}`;
      } catch {
        window.location.href = `mailto:${email}`;
      }
    };

    const quickLabel = d.quickActions || "Quick actions";
    const quickActions: PaletteItem[] = [
      {
        id: "act-projects",
        title: d.navProjects || "Projects",
        badge: quickLabel,
        subtitle: d.projectsUrl,
        run: () => closeAndNavigate(d.projectsUrl || `/${lang}/projects/`),
      },
      {
        id: "act-blog",
        title: d.navBlog || "Blog",
        badge: quickLabel,
        subtitle: d.blogUrl,
        run: () => closeAndNavigate(d.blogUrl || `/${lang}/blog/`),
      },
      {
        id: "act-cv",
        title: d.actCv || "View CV (PDF)",
        badge: quickLabel,
        subtitle: d.cv,
        run: () => closeAndNavigate(d.cv || "/cv/cv_en.pdf", true),
      },
      {
        id: "act-theme",
        title: d.actTheme || "Switch theme",
        badge: quickLabel,
        subtitle: "Light · Business · Sunset · Aurora · Cyberslate",
        run: cycleTheme,
      },
      {
        id: "act-sound",
        title: d.actSound || "UI Sound",
        badge: quickLabel,
        subtitle: `${d.soundOn || "On"} / ${d.soundOff || "Off"}`,
        keywords: "sound audio mute ui tick",
        run: () => {
          const enabled = toggleUiSound();
          const stateLabel = enabled ? d.soundOn || "On" : d.soundOff || "Off";
          status.textContent = `${d.actSound || "UI Sound"}: ${stateLabel}`;
          window.dispatchEvent(new CustomEvent("ui-sound-change"));
          playUiTick(enabled ? "toggle-on" : "toggle-off", { force: true });
        },
      },
      {
        id: "act-email",
        title: d.actEmail || "Copy email address",
        badge: quickLabel,
        subtitle: d.email,
        run: () => {
          void copyEmail();
        },
      },
      {
        id: "act-series",
        title: d.navSeries || "Reading paths",
        badge: quickLabel,
        run: () => closeAndNavigate(d.seriesUrl || `/${lang}/series/`),
      },
      {
        id: "act-bookshelf",
        title: d.navBookshelf || "Bookshelf",
        badge: quickLabel,
        run: () => closeAndNavigate(d.bookshelfUrl || `/${lang}/bookshelf/`),
      },
      {
        id: "act-library",
        title: d.navLibrary || "Reading list",
        badge: quickLabel,
        run: () => closeAndNavigate(d.libraryUrl || `/${lang}/library/`),
      },
      {
        id: "act-uses",
        title: d.navUses || "Uses",
        badge: quickLabel,
        run: () => closeAndNavigate(d.usesUrl || `/${lang}/uses/`),
      },
      {
        id: "act-home",
        title: d.navHome || "Home",
        badge: quickLabel,
        run: () => closeAndNavigate(d.homeUrl || `/${lang}/`),
      },
    ];
    const quasarAction: PaletteItem = {
      id: "act-quasar-alpha",
      title: d.monolithTitle || "Anomaly 1:4:9 · Quasar Alpha",
      badge: "1:4:9",
      subtitle: d.monolithSub || "",
      keywords:
        "alpha quasar cuasar monolith monolito 1:4:9 warp horizon horizonte easter",
      run: () => {
        if (modal.open) modal.close();
        window.dispatchEvent(new CustomEvent("launch-quasar-monolith"));
      },
    };

    const kindLabel = (kind: string) => d[kind] || kind;

    const updateSelection = (nextIndex: number) => {
      if (visibleItems.length === 0) {
        activeIndex = 0;
        return;
      }
      activeIndex = (nextIndex + visibleItems.length) % visibleItems.length;
      const children =
        list.querySelectorAll<HTMLButtonElement>("[role='option']");
      children.forEach((btn, idx) => {
        const selected = idx === activeIndex;
        btn.setAttribute("aria-selected", String(selected));
        btn.classList.toggle("bg-base-200", selected);
        btn.classList.toggle("border-primary/40", selected);
        btn.classList.toggle("border-transparent", !selected);
        if (selected) btn.scrollIntoView({ block: "nearest" });
      });
    };

    const renderList = () => {
      const raw = input.value.trim();
      const qNorm = normalizeText(raw);
      const words = tokenizeQuery(raw);

      const actions = document.documentElement.hasAttribute(
        "data-quasar-desktop",
      )
        ? [...quickActions, quasarAction]
        : quickActions;
      if (words.length === 0) {
        visibleItems = actions;
        status.textContent = "";
      } else {
        const matchingActions = actions.filter((item) => {
          const hay = normalizeText(
            `${item.title} ${item.subtitle || ""} ${item.keywords || ""}`,
          );
          return words.every((w) => hay.includes(w));
        });

        const matchingEntries = entries
          .filter(
            (e) =>
              e.lang === lang &&
              words.every((w) =>
                normalizeText(`${e.title} ${e.text}`).includes(w),
              ),
          )
          .sort(
            (a, b) =>
              scoreSearchEntry(b, qNorm, words) -
              scoreSearchEntry(a, qNorm, words),
          )
          .slice(0, 14)
          .map<PaletteItem>((entry, i) => ({
            id: `entry-${i}-${entry.url}`,
            title: entry.title,
            badge: kindLabel(entry.kind),
            subtitle: entry.text.slice(0, 95),
            run: () => closeAndNavigate(entry.url),
          }));

        const fallbackSearch: PaletteItem = {
          id: "act-full-search",
          title: `${d.actSearch || "Open full search"}: "${raw}"`,
          badge: quickLabel,
          run: () =>
            closeAndNavigate(
              `${d.searchUrl || `/${lang}/search/`}?q=${encodeURIComponent(raw)}`,
            ),
        };

        visibleItems = [...matchingEntries, ...matchingActions, fallbackSearch];
        status.textContent =
          matchingEntries.length === 0 && matchingActions.length === 0
            ? d.empty || "No results yet."
            : "";
      }

      list.replaceChildren();
      activeIndex = 0;

      visibleItems.forEach((item, idx) => {
        const li = document.createElement("li");
        li.setAttribute("role", "presentation");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", String(idx === 0));
        btn.className = `w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
          idx === 0
            ? "bg-base-200 border-primary/40"
            : "border-transparent hover:bg-base-200/70"
        }`;

        const textWrap = document.createElement("div");
        textWrap.className = "min-w-0 flex-1";
        const titleEl = document.createElement("div");
        titleEl.className = "text-sm font-medium text-base-content truncate";
        titleEl.textContent = item.title;
        textWrap.append(titleEl);

        if (item.subtitle) {
          const subEl = document.createElement("div");
          subEl.className = "text-xs text-base-content/55 truncate mt-0.5";
          subEl.textContent = item.subtitle;
          textWrap.append(subEl);
        }

        const badge = document.createElement("span");
        badge.className =
          "badge badge-xs font-mono bg-base-300/70 border border-base-content/10 text-base-content/75 shrink-0 py-2 px-2";
        badge.textContent = item.badge;

        btn.append(textWrap, badge);
        btn.addEventListener("mouseenter", () => updateSelection(idx), {
          signal,
        });
        btn.addEventListener("click", () => item.run(), { signal });
        li.append(btn);
        list.append(li);
      });
    };

    const openPalette = async () => {
      if (modal.open) {
        modal.close();
        return;
      }
      playUiTick("open");
      input.value = "";
      renderList();
      modal.showModal();
      input.focus();
      if (entries.length === 0) {
        entries = await loadSearchIndex();
        if (!signal.aborted && modal.open) renderList();
      }
    };

    window.addEventListener(
      "quasar:availability",
      () => {
        if (modal.open) renderList();
      },
      { signal },
    );
    input.addEventListener("input", renderList, { signal });
    input.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          updateSelection(activeIndex + 1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          updateSelection(activeIndex - 1);
        } else if (e.key === "Enter") {
          if (visibleItems[activeIndex]) {
            e.preventDefault();
            visibleItems[activeIndex].run();
          }
        }
      },
      { signal },
    );

    window.addEventListener("open-command-palette", openPalette, { signal });

    document
      .querySelectorAll<HTMLElement>("[data-cmd-open]")
      .forEach((trigger) => {
        trigger.addEventListener(
          "click",
          (e) => {
            if (
              e.ctrlKey ||
              e.metaKey ||
              e.shiftKey ||
              e.altKey ||
              (e as MouseEvent).button !== 0
            ) {
              return;
            }
            e.preventDefault();
            void openPalette();
          },
          { signal },
        );
      });

    return () => {
      if (modal.open) modal.close();
    };
  });
}
