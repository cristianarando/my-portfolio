import {
  clamp,
  closestToAnchor,
  trackViewport,
  viewportAnchor,
} from "./scroll-tracking.ts";
import { fragmentId, scrollBehavior } from "./page-lifecycle.ts";

interface SkillsSectorEntry {
  element: HTMLElement;
  latin: string;
  alpha: string;
  railBtn: HTMLButtonElement | null;
  radarSvg: SVGElement | null;
}

const MIN_BEAM_PCT = 8;

function collectSectors(panel: HTMLElement): SkillsSectorEntry[] {
  const railBtns = new Map<string, HTMLButtonElement>();
  for (const btn of panel.querySelectorAll<HTMLButtonElement>(
    "[data-skills-rail-btn]",
  )) {
    const id = btn.dataset.skillsRailBtn;
    if (id) railBtns.set(id, btn);
  }

  const radarSvgs = new Map<string, SVGElement>();
  for (const svg of panel.querySelectorAll<SVGElement>(
    "[data-skills-radar-svg]",
  )) {
    const id = svg.getAttribute("data-skills-radar-svg");
    if (id) radarSvgs.set(id, svg);
  }

  const entries: SkillsSectorEntry[] = [];
  for (const element of panel.querySelectorAll<HTMLElement>(
    "[data-skills-sector]",
  )) {
    const id = element.dataset.skillsSector;
    if (!id) continue;
    entries.push({
      element,
      latin: element.dataset.skillsLatin || "",
      alpha: element.dataset.skillsAlpha || "",
      railBtn: railBtns.get(id) ?? null,
      radarSvg: radarSvgs.get(id) ?? null,
    });
  }

  return entries;
}

/**
 * Drive the BC.1 orbital scroll choreography on the Skills category panel:
 * - Updates left circular radar constellation SVG & coordinates when switching sectors
 * - Fills vertical orbital rail progress beam and marks active/passed nodes
 * - Automatically pauses while the Topology Graph panel hides #skills-grid-panel
 */
export function setupSkillsScroll(
  panel: HTMLElement,
  signal: AbortSignal,
): () => void {
  const sectors = collectSectors(panel);
  if (sectors.length === 0) return () => {};

  const railBeam = panel.querySelector<HTMLElement>("[data-skills-rail-beam]");
  const radarLatin = panel.querySelector<HTMLElement>(
    "[data-skills-radar-latin]",
  );
  const radarAlpha = panel.querySelector<HTMLElement>(
    "[data-skills-radar-alpha]",
  );

  let lastActiveIdx = -1;

  const setActiveState = (activeIdx: number) => {
    if (activeIdx === lastActiveIdx) return;
    lastActiveIdx = activeIdx;
    sectors.forEach((sector, index) => {
      const active = index === activeIdx;
      const passed = index <= activeIdx;

      sector.element.dataset.active = String(active);

      if (sector.railBtn) {
        sector.railBtn.dataset.active = String(active);
        sector.railBtn.dataset.passed = String(passed);
        sector.railBtn.setAttribute("aria-current", active ? "step" : "false");
      }

      if (sector.radarSvg) {
        sector.radarSvg.setAttribute("data-active", String(active));
      }
    });

    if (railBeam) {
      const beamPct = clamp(
        ((activeIdx + 1) / sectors.length) * 100,
        MIN_BEAM_PCT,
        100,
      );
      railBeam.style.height = `${beamPct.toFixed(1)}%`;
    }

    const current = sectors[activeIdx];
    if (radarLatin && current) {
      radarLatin.textContent = current.latin ? `✦ ${current.latin}` : "";
    }
    if (radarAlpha && current) {
      radarAlpha.textContent = current.alpha ? `★ ${current.alpha}` : "";
    }
  };

  let scrollingToIndex: number | null = null;
  sectors.forEach((sector, index) => {
    sector.railBtn?.addEventListener(
      "click",
      () => {
        const behavior = scrollBehavior();
        const rect = sector.element.getBoundingClientRect();
        setActiveState(index);
        scrollingToIndex = null;
        if (rect.height > 0 && typeof window.scrollTo === "function") {
          const delta = rect.top + rect.height * 0.5 - viewportAnchor();
          // Keep the chosen constellation visible throughout a smooth jump.
          if (
            behavior === "smooth" &&
            "onscrollend" in document &&
            Math.abs(delta) > 1
          ) {
            scrollingToIndex = index;
          }
          window.scrollTo({
            top: Math.max(0, window.scrollY + delta),
            behavior,
          });
          return;
        }
        sector.element.scrollIntoView({ behavior, block: "center" });
      },
      { signal },
    );
  });

  const elements = sectors.map((sector) => sector.element);
  const { schedule: scheduleUpdate, cancel: cancelPending } = trackViewport(
    signal,
    () => {
      if (!panel.hidden)
        setActiveState(
          scrollingToIndex ?? closestToAnchor(elements, viewportAnchor()),
        );
    },
  );

  let observer: MutationObserver | null = null;
  if (typeof MutationObserver === "function") {
    observer = new MutationObserver(() => {
      if (!panel.hidden && !signal.aborted) {
        scheduleUpdate();
      }
    });
    observer.observe(panel, {
      attributes: true,
      attributeFilter: ["hidden"],
    });
  }

  const cleanup = () => {
    cancelPending();
    observer?.disconnect();
    observer = null;
  };

  document.addEventListener(
    "scrollend",
    () => {
      if (scrollingToIndex === null) return;
      scrollingToIndex = null;
      scheduleUpdate();
    },
    { signal },
  );

  const syncFromHash = () => {
    scrollingToIndex = null;
    const id = fragmentId(window.location.hash);
    const index = sectors.findIndex((sector) => sector.element.id === id);
    if (index >= 0) setActiveState(index);
    else scheduleUpdate();
  };

  window.addEventListener("hashchange", syncFromHash, { signal });
  signal.addEventListener("abort", cleanup, { once: true });

  syncFromHash();

  return cleanup;
}

/** Initialize the Skills BC.1 scroll choreography on the active page. */
export function initSkillsScroll(signal: AbortSignal): () => void {
  if (typeof document === "undefined") return () => {};
  const panel = document.querySelector<HTMLElement>(
    "[data-skills-panel='grid']",
  );
  if (!panel) return () => {};
  return setupSkillsScroll(panel, signal);
}
