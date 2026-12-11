import { scrollBehavior } from "./page-lifecycle.ts";

interface SkillsSectorEntry {
  id: string;
  element: HTMLElement;
  latin: string;
  alpha: string;
  railBtn: HTMLButtonElement | null;
  mobilePill: HTMLButtonElement | null;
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
  maxOpacityDrop: 0.62,
  maxBlurPx: 1.65,
  maxScaleDrop: 0.015,
};

const TABLET_FOCUS: FocusProfile = {
  deadzone: 0.3,
  maxOpacityDrop: 0.28,
  maxBlurPx: 0.65,
  maxScaleDrop: 0.008,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function matchesMedia(query: string, fallback = false): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia(query).matches
    : fallback;
}

function collectSectors(panel: HTMLElement): SkillsSectorEntry[] {
  const railBtns = new Map<string, HTMLButtonElement>();
  for (const btn of panel.querySelectorAll<HTMLButtonElement>(
    "[data-skills-rail-btn]",
  )) {
    const id = btn.dataset.skillsRailBtn;
    if (id) railBtns.set(id, btn);
  }

  const mobilePills = new Map<string, HTMLButtonElement>();
  for (const pill of panel.querySelectorAll<HTMLButtonElement>(
    "[data-skills-mobile-pill]",
  )) {
    const id = pill.dataset.skillsMobilePill;
    if (id) mobilePills.set(id, pill);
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
      id,
      element,
      latin: element.dataset.skillsLatin || "",
      alpha: element.dataset.skillsAlpha || "",
      railBtn: railBtns.get(id) ?? null,
      mobilePill: mobilePills.get(id) ?? null,
      radarSvg: radarSvgs.get(id) ?? null,
    });
  }

  return entries;
}

function applySectorFocus(
  sector: SkillsSectorEntry,
  sectorCenter: number,
  vpCenter: number,
  vpHeight: number,
  profile: FocusProfile,
): void {
  const norm = clamp(
    Math.abs(sectorCenter - vpCenter) / (vpHeight * FOCUS_RANGE_RATIO),
    0,
    1,
  );
  const raw =
    norm <= profile.deadzone
      ? 0
      : (norm - profile.deadzone) / (1 - profile.deadzone);
  const eased = Math.pow(raw, FOCUS_EXPONENT);
  const opacity = 1 - eased * profile.maxOpacityDrop;
  const blur = eased * profile.maxBlurPx;
  const scale = 1 - eased * profile.maxScaleDrop;

  sector.element.style.opacity = opacity.toFixed(3);
  sector.element.style.filter =
    blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
  sector.element.style.transform = `scale(${scale.toFixed(4)})`;
}

/**
 * Drive the BC.1 orbital scroll choreography on the Skills category panel:
 * - Updates left circular radar constellation SVG & coordinates when switching sectors
 * - Fills vertical orbital rail progress beam and marks active/passed nodes
 * - Applies soft optical lens blur to peripheral editorial bands on tablet/desktop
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

  for (const sector of sectors) {
    const scrollToSector = () => {
      const rect = sector.element.getBoundingClientRect();
      if (rect.height > 0 && typeof window.scrollTo === "function") {
        const vpHeight = window.innerHeight || 900;
        const currentY = window.scrollY || window.pageYOffset || 0;
        const delta =
          rect.top + rect.height * 0.5 - vpHeight * FOCAL_ANCHOR_RATIO;
        window.scrollTo({
          top: Math.max(0, currentY + delta),
          behavior: scrollBehavior(),
        });
        return;
      }
      sector.element.scrollIntoView({
        behavior: scrollBehavior(),
        block: "center",
      });
    };
    sector.railBtn?.addEventListener("click", scrollToSector, { signal });
    sector.mobilePill?.addEventListener("click", scrollToSector, { signal });
  }

  const clearSectorTransforms = () => {
    for (const sector of sectors) {
      sector.element.style.transform = "";
      sector.element.style.opacity = "";
      sector.element.style.filter = "";
    }
  };

  let lastActiveIdx = -1;

  const setActiveState = (activeIdx: number, forceFullBeam = false) => {
    sectors.forEach((sector, index) => {
      const active = index === activeIdx;
      const passed = index <= activeIdx;

      sector.element.dataset.active = String(active);

      if (sector.railBtn) {
        sector.railBtn.dataset.active = String(active);
        sector.railBtn.dataset.passed = String(passed);
        sector.railBtn.setAttribute("aria-current", active ? "step" : "false");
      }

      if (sector.mobilePill) {
        sector.mobilePill.dataset.active = String(active);
        sector.mobilePill.setAttribute(
          "aria-current",
          active ? "step" : "false",
        );
      }

      if (sector.radarSvg) {
        sector.radarSvg.setAttribute("data-active", String(active));
      }
    });

    if (railBeam) {
      const beamPct = forceFullBeam
        ? 100
        : clamp(((activeIdx + 1) / sectors.length) * 100, MIN_BEAM_PCT, 100);
      railBeam.style.height = `${beamPct.toFixed(1)}%`;
    }

    if (activeIdx !== lastActiveIdx) {
      const current = sectors[activeIdx];
      if (radarLatin && current) {
        radarLatin.textContent = current.latin ? `✦ ${current.latin}` : "";
      }
      if (radarAlpha && current) {
        radarAlpha.textContent = current.alpha ? `★ ${current.alpha}` : "";
      }
      lastActiveIdx = activeIdx;
    }
  };

  const hashTargetIndex = (): number => {
    const hashId =
      typeof location !== "undefined" && location.hash
        ? decodeURIComponent(location.hash.slice(1))
        : "";
    if (!hashId) return 0;
    const matched = sectors.findIndex((sector) => sector.element.id === hashId);
    return matched >= 0 ? matched : 0;
  };

  if (matchesMedia("(prefers-reduced-motion: reduce)")) {
    clearSectorTransforms();
    setActiveState(hashTargetIndex(), true);
    window.addEventListener(
      "hashchange",
      () => setActiveState(hashTargetIndex(), true),
      { signal },
    );
    return () => {};
  }

  const update = () => {
    if (panel.hidden) return;

    const isTwoColumn = matchesMedia("(min-width: 560px)", true);
    const isFineDesktop =
      matchesMedia("(min-width: 1024px)", true) &&
      matchesMedia("(hover: hover) and (pointer: fine)", true);
    const vpHeight = window.innerHeight || 900;
    const vpCenter = vpHeight * FOCAL_ANCHOR_RATIO;

    // Batch all layout reads before any DOM writes to avoid layout thrashing.
    const sectorCenters = sectors.map((sector) => {
      const rect = sector.element.getBoundingClientRect();
      return rect.top + rect.height * 0.5;
    });

    let activeIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < sectorCenters.length; i++) {
      const dist = Math.abs(sectorCenters[i] - vpCenter);
      if (dist < bestDist) {
        bestDist = dist;
        activeIdx = i;
      }
    }

    setActiveState(activeIdx);

    if (!isTwoColumn) {
      clearSectorTransforms();
      return;
    }

    const focusProfile = isFineDesktop ? DESKTOP_FOCUS : TABLET_FOCUS;
    for (let i = 0; i < sectors.length; i++) {
      applySectorFocus(
        sectors[i],
        sectorCenters[i],
        vpCenter,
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
  window.addEventListener("hashchange", scheduleUpdate, { signal });
  signal.addEventListener("abort", cleanup, { once: true });

  update();
  scheduleUpdate();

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
