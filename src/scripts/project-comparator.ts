import type { ComparisonAxes } from "../data/project-telemetry";
import { playUiTick } from "./ui-effects.ts";

export interface ComparatorProjectEntry {
  id: string;
  title: string;
  categoryLabel: string;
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
  ) => {
    if (titleEl) titleEl.textContent = entry.title;
    if (catEl) catEl.textContent = entry.categoryLabel;
    if (linkEl) linkEl.setAttribute("href", safeInternalHref(entry.href));

    for (const axis of AXIS_KEYS) {
      const cell = root.querySelector<HTMLElement>(
        `[data-compare-cell="${side}:${axis}"]`,
      );
      if (cell) cell.textContent = entry.axes[axis];
    }
  };

  const sync = () => {
    const entryA = resolveProject(selectA.value, 0);
    const entryB = resolveProject(selectB.value, 1);
    selectA.value = entryA.id;
    selectB.value = entryB.id;
    renderColumn("a", entryA, titleA, catA, linkA);
    renderColumn("b", entryB, titleB, catB, linkB);
  };

  toggleBtn.addEventListener(
    "click",
    () => {
      const nextExpanded = panel.hidden;
      panel.hidden = !nextExpanded;
      toggleBtn.setAttribute("aria-expanded", String(nextExpanded));
      playUiTick(nextExpanded ? "open" : "tick");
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
