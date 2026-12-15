import { scrollBehavior } from "./page-lifecycle.ts";

interface SkillsSectorEntry {
  element: HTMLElement;
  latin: string;
  alpha: string;
  railBtn: HTMLButtonElement | null;
  radarSvg: SVGElement | null;
}

interface FocusProfile {
  deadzone: number;
  maxOpacityDrop: number;
  maxBlurPx: number;
  maxScaleDrop: number;
}

const FOCAL_ANCHOR_RATIO = 0.48;
const FOCUS_RANGE_RATIO = 0.56;
const FOCUS_EXPONENT = 1.25;
const MIN_BEAM_PCT = 8;

const DESKTOP_FOCUS: FocusProfile = {
  deadzone: 0.18,
  // This fade compounds with the constellation label's own text opacity.
  maxOpacityDrop: 0.1,
  maxBlurPx: 2.1,
  maxScaleDrop: 0.015,
};

const TABLET_FOCUS: FocusProfile = {
  deadzone: 0.3,
  maxOpacityDrop: 0.06,
  maxBlurPx: 0.65,
  maxScaleDrop: 0.008,
};

// Keep the smaller phone labels at full size and contrast as they scroll.
const MOBILE_FOCUS: FocusProfile = {
  deadzone: 0.18,
  maxOpacityDrop: 0,
  maxBlurPx: 1.5,
  maxScaleDrop: 0,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function matchesMedia(query: string, fallback = false): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia(query).matches
    : fallback;
}

function getFocusProfile(): FocusProfile | null {
  if (matchesMedia("(prefers-reduced-motion: reduce)")) return null;
  if (
    !matchesMedia("(min-width: 560px)", true) ||
    matchesMedia("(pointer: coarse) and (max-height: 520px)")
  ) {
    return MOBILE_FOCUS;
  }
  return matchesMedia("(min-width: 1024px)", true) &&
    matchesMedia("(hover: hover) and (pointer: fine)", true)
    ? DESKTOP_FOCUS
    : TABLET_FOCUS;
}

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

function applySectorFocus(
  sector: SkillsSectorEntry,
  distance: number,
  vpHeight: number,
  profile: FocusProfile,
): void {
  const norm = clamp(distance / (vpHeight * FOCUS_RANGE_RATIO), 0, 1);
  const raw =
    norm <= profile.deadzone
      ? 0
      : (norm - profile.deadzone) / (1 - profile.deadzone);
  const eased = Math.pow(raw, FOCUS_EXPONENT);
  const opacity = 1 - eased * profile.maxOpacityDrop;
  const blur = eased * profile.maxBlurPx;
  const scale = 1 - eased * profile.maxScaleDrop;

  sector.element.style.opacity = profile.maxOpacityDrop
    ? opacity.toFixed(3)
    : "";
  sector.element.style.filter =
    blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
  sector.element.style.transform = profile.maxScaleDrop
    ? `scale(${scale.toFixed(4)})`
    : "";
}

/**
 * Drive the BC.1 orbital scroll choreography on the Skills category panel:
 * - Updates left circular radar constellation SVG & coordinates when switching sectors
 * - Fills vertical orbital rail progress beam and marks active/passed nodes
 * - Softly blurs categories outside the reading area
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

  const clearSectorTransforms = () => {
    for (const sector of sectors) {
      if (!sector.element.style.filter) continue;
      sector.element.style.transform = "";
      sector.element.style.opacity = "";
      sector.element.style.filter = "";
    }
  };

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
          const vpHeight = window.innerHeight || 900;
          const delta =
            rect.top + rect.height * 0.5 - vpHeight * FOCAL_ANCHOR_RATIO;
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

  const update = () => {
    if (panel.hidden) return;

    const focusProfile = getFocusProfile();
    const vpHeight = window.innerHeight || 900;
    const vpCenter = vpHeight * FOCAL_ANCHOR_RATIO;

    // Batch all layout reads before any DOM writes to avoid layout thrashing.
    const distances = sectors.map((sector) => {
      const rect = sector.element.getBoundingClientRect();
      return Math.abs(rect.top + rect.height * 0.5 - vpCenter);
    });

    let activeIdx = 0;
    for (let i = 1; i < distances.length; i++) {
      if (distances[i] < distances[activeIdx]) activeIdx = i;
    }

    const current = scrollingToIndex ?? activeIdx;
    setActiveState(current);

    if (!focusProfile) {
      clearSectorTransforms();
      return;
    }

    for (let i = 0; i < sectors.length; i++) {
      // Keep the tapped category readable throughout a smooth scroll.
      const pinned = focusProfile === MOBILE_FOCUS && i === current;
      applySectorFocus(
        sectors[i],
        pinned ? 0 : distances[i],
        vpHeight,
        focusProfile,
      );
    }
  };

  let rafId = 0;
  const cancelPending = () => {
    if (rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const scheduleUpdate = () => {
    if (rafId || signal.aborted || panel.hidden) return;
    if (typeof requestAnimationFrame === "function") {
      let ranSynchronously = false;
      const handle = requestAnimationFrame(() => {
        ranSynchronously = true;
        rafId = 0;
        if (!signal.aborted && !panel.hidden) update();
      });
      if (!ranSynchronously) rafId = handle;
    } else {
      update();
    }
  };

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

  window.addEventListener("scroll", scheduleUpdate, { passive: true, signal });
  window.addEventListener("resize", scheduleUpdate, { passive: true, signal });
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
    const id = window.location.hash.slice(1);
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
