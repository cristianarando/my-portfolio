import type { ComparisonAxes } from "../data/project-telemetry";
import { playUiTick } from "./ui-effects.ts";

export interface ComparatorProjectEntry {
  id: string;
  title: string;
  categoryLabel: string;
  tech: string[];
  href: string;
  axes: ComparisonAxes;
}

const AXIS_KEYS: readonly (keyof ComparisonAxes)[] = [
  "persistence",
  "concurrency",
  "realtime",
  "security",
  "footprint",
  "coreTradeoff",
];

function safeInternalHref(raw: string): string {
  return /^\/(?:en|es|de|ru|ja)\/projects\/[a-z0-9-]+\/$/.test(raw) ? raw : "#";
}

export function setupProjectComparator(
  root: HTMLElement,
  signal: AbortSignal,
): void {
  const rawData = root.dataset.comparatorData;
  if (!rawData) return;

  let projects: ComparatorProjectEntry[] = [];
  try {
    projects = JSON.parse(rawData) as ComparatorProjectEntry[];
  } catch {
    return;
  }
  if (!Array.isArray(projects) || projects.length < 2) return;

  const byId = new Map(projects.map((p) => [p.id, p]));
  const toggleBtn = root.querySelector<HTMLButtonElement>(
    "[data-compare-toggle]",
  );
  const panel = root.querySelector<HTMLElement>("[data-compare-panel]");
  const selectA = root.querySelector<HTMLSelectElement>(
    '[data-compare-select="a"]',
  );
  const selectB = root.querySelector<HTMLSelectElement>(
    '[data-compare-select="b"]',
  );
  const swapBtn = root.querySelector<HTMLButtonElement>("[data-compare-swap]");

  if (!toggleBtn || !panel || !selectA || !selectB || !swapBtn) return;

  const titleA = root.querySelector<HTMLElement>('[data-compare-title="a"]');
  const titleB = root.querySelector<HTMLElement>('[data-compare-title="b"]');
  const catA = root.querySelector<HTMLElement>('[data-compare-category="a"]');
  const catB = root.querySelector<HTMLElement>('[data-compare-category="b"]');
  const linkA = root.querySelector<HTMLAnchorElement>(
    '[data-compare-link="a"]',
  );
  const linkB = root.querySelector<HTMLAnchorElement>(
    '[data-compare-link="b"]',
  );
  const mobileLabelsA = [
    ...root.querySelectorAll<HTMLElement>('[data-compare-mobile-label="a"]'),
  ];
  const mobileLabelsB = [
    ...root.querySelectorAll<HTMLElement>('[data-compare-mobile-label="b"]'),
  ];
  const presetBtns = [
    ...root.querySelectorAll<HTMLButtonElement>("[data-compare-preset]"),
  ];

  const shortTitle = (title: string) => title.split(" - ")[0].trim();

  const resolveProject = (
    id: string | undefined,
    fallbackIndex: number,
  ): ComparatorProjectEntry =>
    (id ? byId.get(id) : undefined) ??
    projects[Math.min(fallbackIndex, projects.length - 1)];

  const renderColumn = (
    side: "a" | "b",
    entry: ComparatorProjectEntry,
    titleEl: HTMLElement | null,
    catEl: HTMLElement | null,
    linkEl: HTMLAnchorElement | null,
    mobileLabels: HTMLElement[],
  ) => {
    const short = shortTitle(entry.title);
    if (titleEl) titleEl.textContent = short;
    const techEl = root.querySelector<HTMLElement>(
      `[data-compare-tech="${side}"]`,
    );
    if (techEl) techEl.textContent = entry.tech.join(" · ");
    if (catEl) catEl.textContent = entry.categoryLabel;
    if (linkEl) linkEl.setAttribute("href", safeInternalHref(entry.href));
    for (const label of mobileLabels) {
      label.textContent = short;
    }

    for (const axis of AXIS_KEYS) {
      const cell = root.querySelector<HTMLElement>(
        `[data-compare-cell="${side}:${axis}"]`,
      );
      if (cell) cell.textContent = entry.axes[axis];
    }
  };

  const syncPresets = (idA: string, idB: string) => {
    for (const btn of presetBtns) {
      const [pa, pb] = (btn.dataset.comparePreset || "").split(",");
      const active = pa === idA && pb === idB;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("border-primary/50", active);
      btn.classList.toggle("bg-primary/15", active);
      btn.classList.toggle("text-primary", active);
      btn.classList.toggle("font-semibold", active);
      btn.classList.toggle("border-base-content/15", !active);
      btn.classList.toggle("bg-base-100/50", !active);
      btn.classList.toggle("text-base-content/75", !active);
    }
  };

  const sync = () => {
    const entryA = resolveProject(selectA.value, 0);
    const entryB = resolveProject(selectB.value, 1);
    selectA.value = entryA.id;
    selectB.value = entryB.id;
    renderColumn("a", entryA, titleA, catA, linkA, mobileLabelsA);
    renderColumn("b", entryB, titleB, catB, linkB, mobileLabelsB);
    syncPresets(entryA.id, entryB.id);
  };

  toggleBtn.addEventListener(
    "click",
    () => {
      const nextExpanded = panel.hidden;
      panel.hidden = !nextExpanded;
      toggleBtn.setAttribute("aria-expanded", String(nextExpanded));
      playUiTick(nextExpanded ? "open" : "close");
    },
    { signal },
  );

  selectA.addEventListener(
    "change",
    () => {
      sync();
      playUiTick("tick");
    },
    { signal },
  );

  selectB.addEventListener(
    "change",
    () => {
      sync();
      playUiTick("tick");
    },
    { signal },
  );

  presetBtns.forEach((btn) =>
    btn.addEventListener(
      "click",
      () => {
        const [idA, idB] = (btn.dataset.comparePreset || "").split(",");
        if (!idA || !idB) return;
        selectA.value = idA;
        selectB.value = idB;
        sync();
        playUiTick("confirm");
      },
      { signal },
    ),
  );

  swapBtn.addEventListener(
    "click",
    () => {
      const prevA = selectA.value;
      selectA.value = selectB.value;
      selectB.value = prevA;
      sync();
      playUiTick("confirm");
    },
    { signal },
  );

  sync();
}

export function initProjectComparator(signal: AbortSignal): void {
  const root = document.querySelector<HTMLElement>("[data-project-comparator]");
  if (!root) return;
  setupProjectComparator(root, signal);
}
