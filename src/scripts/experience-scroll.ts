import type { ExperienceItem } from "../types/index.ts";
import {
  clamp,
  closestToAnchor,
  trackViewport,
  viewportAnchor,
} from "./scroll-tracking.ts";
import { fragmentId, scrollBehavior } from "./page-lifecycle.ts";

interface ExperienceEntry {
  item: HTMLElement;
  card: HTMLElement;
  node: HTMLButtonElement | null;
  year: string;
}

const RETICLE_OFFSET_PX = 30;
const MIN_BEAM_PCT = 4;

function matchesMedia(query: string, fallback = false): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia(query).matches
    : fallback;
}

function collectEntries(root: HTMLElement): ExperienceEntry[] {
  const entries: ExperienceEntry[] = [];
  for (const item of root.querySelectorAll<HTMLElement>("[data-exp-item]")) {
    const card = item.querySelector<HTMLElement>("[data-exp-card]");
    if (!card) continue;
    // Refresh ongoing roles even if the static page was built last year.
    if (item.dataset.expYear?.endsWith("+")) {
      item.dataset.expYear = ongoingYear();
    }
    entries.push({
      item,
      card,
      node: item.querySelector<HTMLButtonElement>("[data-exp-node]"),
      year: item.dataset.expYear || "",
    });
  }
  return entries;
}

function applyBeamHeight(
  beam: HTMLElement,
  spineRect: DOMRect,
  firstNodeRect: DOMRect | undefined,
  lastNodeRect: DOMRect | undefined,
  vpCenter: number,
): void {
  if (
    spineRect.height <= 0 ||
    !firstNodeRect ||
    !lastNodeRect ||
    firstNodeRect.height <= 0 ||
    lastNodeRect.height <= 0
  ) {
    return;
  }
  const minY = firstNodeRect.top + firstNodeRect.height * 0.5 - spineRect.top;
  const maxY = lastNodeRect.top + lastNodeRect.height * 0.5 - spineRect.top;
  const clampedY = clamp(vpCenter - spineRect.top, minY, maxY);
  const pct = clamp((clampedY / spineRect.height) * 100, MIN_BEAM_PCT, 100);
  beam.style.height = `${pct.toFixed(1)}%`;
}

function applyReticlePosition(
  reticle: HTMLElement,
  timelineRect: DOMRect,
  activeNodeRect: DOMRect | undefined,
): void {
  if (!activeNodeRect || activeNodeRect.height <= 0) return;
  const y = Math.max(
    0,
    activeNodeRect.top - timelineRect.top - RETICLE_OFFSET_PX,
  );
  reticle.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0)`;
}

/** Employment dates stay independent of the translated card text. */
const periods = {
  qhanasoft: ["2026-07", "2026-11"],
  "independent-systems-engineer": ["2025-02", null],
  "dtic-fullstack-intern": ["2024-08", "2024-12"],
} as const satisfies Record<
  ExperienceItem["id"],
  readonly [string, string | null]
>;

function ongoingYear(): string {
  return `${new Date().getFullYear()}+`;
}

/** Show the latest year for a role, with a plus sign while it is ongoing. */
export function experienceYear(id: ExperienceItem["id"]): string {
  const [, end] = periods[id];
  return end?.slice(0, 4) ?? ongoingYear();
}

export function extractExperienceYear(date: string): string {
  const years = date.match(/(?:19|20)\d{2}/g);
  if (!years || years.length === 0) return "";

  const start = years[0];
  if (years.length >= 2) return years[years.length - 1];

  const tail = date.slice(date.indexOf(start) + start.length);
  if (/年\d+月\s*[–—〜~-]\s*\d+月/.test(tail)) return start;
  return /[–—\-~〜]\s*\S+/.test(tail) ? ongoingYear() : start;
}

/**
 * Drive the V2.A staggered orbital scroll choreography on the Experience section:
 * - Continuous luminous spine beam tracking scroll progress between nodes
 * - Traveling orbital year reticle pinned to the active node on desktop
 */
export function setupExperienceScroll(
  root: HTMLElement,
  signal: AbortSignal,
): () => void {
  const timeline = root.querySelector<HTMLElement>("[data-exp-timeline]");
  const spine = root.querySelector<HTMLElement>("[data-exp-spine]");
  const beam = root.querySelector<HTMLElement>("[data-exp-beam]");
  const reticle = root.querySelector<HTMLElement>("[data-exp-year-reticle]");
  const entries = collectEntries(root);

  if (!timeline || entries.length === 0) return () => {};

  for (const entry of entries) {
    entry.node?.addEventListener(
      "click",
      () => {
        entry.item.scrollIntoView({
          behavior: scrollBehavior(),
          block: "center",
        });
      },
      { signal },
    );
  }

  let lastActive = -1;
  const cards = entries.map((entry) => entry.card);
  const setActiveState = (activeIdx: number) => {
    if (activeIdx === lastActive) return;
    lastActive = activeIdx;
    entries.forEach((entry, index) => {
      const active = index === activeIdx;
      entry.item.dataset.active = String(active);
      entry.item.dataset.passed = String(index <= activeIdx);
      entry.node?.setAttribute("aria-current", active ? "step" : "false");
    });
    const activeYear = entries[activeIdx]?.year;
    if (reticle && activeYear) {
      reticle.textContent = activeYear;
    }
  };

  const hashTargetIndex = (): number => {
    const hashId = fragmentId(window.location.hash);
    if (!hashId) return 0;
    const matched = entries.findIndex((entry) => entry.item.id === hashId);
    return matched >= 0 ? matched : 0;
  };

  if (matchesMedia("(prefers-reduced-motion: reduce)")) {
    if (beam) beam.style.height = "100%";
    setActiveState(hashTargetIndex());
    window.addEventListener(
      "hashchange",
      () => setActiveState(hashTargetIndex()),
      { signal },
    );
    return () => {};
  }

  const update = () => {
    const isDesktop = matchesMedia("(min-width: 768px)", true);
    const vpCenter = viewportAnchor();
    const activeIdx = closestToAnchor(cards, vpCenter);
    const spineRect =
      isDesktop && spine && beam ? spine.getBoundingClientRect() : null;
    const firstNodeRect = isDesktop
      ? entries[0].node?.getBoundingClientRect()
      : undefined;
    const lastNodeRect = isDesktop
      ? entries[entries.length - 1].node?.getBoundingClientRect()
      : undefined;
    const timelineRect =
      isDesktop && reticle ? timeline.getBoundingClientRect() : null;
    const activeNodeRect =
      isDesktop && reticle
        ? entries[activeIdx].node?.getBoundingClientRect()
        : undefined;

    setActiveState(activeIdx);

    if (!isDesktop) return;

    if (beam && spineRect) {
      applyBeamHeight(beam, spineRect, firstNodeRect, lastNodeRect, vpCenter);
    }
    if (reticle && timelineRect) {
      applyReticlePosition(reticle, timelineRect, activeNodeRect);
    }
  };

  const { schedule: scheduleUpdate, cancel: cancelPending } = trackViewport(
    signal,
    update,
  );
  window.addEventListener("hashchange", scheduleUpdate, { signal });
  update();
  scheduleUpdate();

  return cancelPending;
}

/** Initialize the Experience scroll choreography on the active page. */
export function initExperienceScroll(signal: AbortSignal): () => void {
  if (typeof document === "undefined") return () => {};
  const root = document.querySelector<HTMLElement>("[data-experience-root]");
  if (!root) return () => {};
  return setupExperienceScroll(root, signal);
}
