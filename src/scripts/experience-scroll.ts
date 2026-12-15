import { scrollBehavior } from "./page-lifecycle.ts";

interface ExperienceEntry {
  item: HTMLElement;
  card: HTMLElement;
  node: HTMLButtonElement | null;
  side: "left" | "right";
  year: string;
}

const FOCAL_ANCHOR_RATIO = 0.48;
const FOCUS_RANGE_RATIO = 0.62;
const FOCAL_DEADZONE = 0.14;
const FOCUS_EXPONENT = 1.35;
const MAX_PARALLAX_PX = 6;
const MAX_SCALE_DROP = 0.024;
// The company name uses the secondary palette. Let blur and scale carry
// the depth effect without washing out that text on an unfocused card.
const MAX_OPACITY_DROP = 0.06;
const MAX_BLUR_PX = 1.1;
const RETICLE_OFFSET_PX = 30;
const MIN_BEAM_PCT = 4;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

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
    entries.push({
      item,
      card,
      node: item.querySelector<HTMLButtonElement>("[data-exp-node]"),
      side: item.dataset.expSide === "left" ? "left" : "right",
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

function applyCardFocus(
  entry: ExperienceEntry,
  cardCenter: number,
  vpCenter: number,
  vpHeight: number,
  isFinePointer: boolean,
): void {
  const signedNorm = clamp(
    (cardCenter - vpCenter) / (vpHeight * FOCUS_RANGE_RATIO),
    -1,
    1,
  );
  const norm = Math.abs(signedNorm);
  const raw =
    norm <= FOCAL_DEADZONE ? 0 : (norm - FOCAL_DEADZONE) / (1 - FOCAL_DEADZONE);
  const eased = Math.pow(raw, FOCUS_EXPONENT);
  const dir = entry.side === "left" ? -1 : 1;
  const shiftY = isFinePointer ? signedNorm * MAX_PARALLAX_PX * dir : 0;
  const scale = 1 - eased * MAX_SCALE_DROP;
  const opacity = 1 - eased * MAX_OPACITY_DROP;
  const blur = eased * MAX_BLUR_PX;

  entry.card.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
  entry.card.style.opacity = opacity.toFixed(3);
  entry.card.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";
}

/** Format a compact, locale-independent year label for the orbital reticle (e.g. "2025+", "2023–25", "2024"). */
export function extractExperienceYear(date: string): string {
  const years = date.match(/(?:19|20)\d{2}/g);
  if (!years || years.length === 0) return "";

  const start = years[0];
  if (years.length >= 2) {
    const end = years[years.length - 1];
    if (end === start) return start;
    const shortEnd = start.slice(0, 2) === end.slice(0, 2) ? end.slice(2) : end;
    return `${start}–${shortEnd}`;
  }

  const tail = date.slice(date.indexOf(start) + start.length);
  return /[–—\-~〜]\s*\S+/.test(tail) ? `${start}+` : start;
}

/**
 * Drive the V2.A staggered orbital scroll choreography on the Experience section:
 * - Continuous luminous spine beam tracking scroll progress between nodes
 * - Traveling orbital year reticle pinned to the active node on desktop
 * - Subtle asymmetric micro-parallax, depth scale, and soft lens blur outside focal band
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

  const clearCardTransforms = () => {
    for (const entry of entries) {
      entry.card.style.transform = "";
      entry.card.style.opacity = "";
      entry.card.style.filter = "";
    }
  };

  const setActiveState = (activeIdx: number) => {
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
    const hashId =
      typeof location !== "undefined" && location.hash
        ? decodeURIComponent(location.hash.slice(1))
        : "";
    if (!hashId) return 0;
    const matched = entries.findIndex((entry) => entry.item.id === hashId);
    return matched >= 0 ? matched : 0;
  };

  if (matchesMedia("(prefers-reduced-motion: reduce)")) {
    clearCardTransforms();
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
    const isFinePointer = matchesMedia("(pointer: fine)");
    const vpHeight = window.innerHeight || 900;
    const vpCenter = vpHeight * FOCAL_ANCHOR_RATIO;

    // Batch all layout reads before performing any DOM writes to avoid thrashing.
    const cardCenters = entries.map((entry) => {
      const rect = entry.card.getBoundingClientRect();
      return rect.top + rect.height * 0.5;
    });

    let activeIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < cardCenters.length; i++) {
      const dist = Math.abs(cardCenters[i] - vpCenter);
      if (dist < bestDist) {
        bestDist = dist;
        activeIdx = i;
      }
    }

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

    if (!isDesktop) {
      clearCardTransforms();
      return;
    }

    if (beam && spineRect) {
      applyBeamHeight(beam, spineRect, firstNodeRect, lastNodeRect, vpCenter);
    }
    if (reticle && timelineRect) {
      applyReticlePosition(reticle, timelineRect, activeNodeRect);
    }
    for (let i = 0; i < entries.length; i++) {
      applyCardFocus(
        entries[i],
        cardCenters[i],
        vpCenter,
        vpHeight,
        isFinePointer,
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
    if (rafId || signal.aborted) return;
    if (typeof requestAnimationFrame === "function") {
      let ranSynchronously = false;
      const handle = requestAnimationFrame(() => {
        ranSynchronously = true;
        rafId = 0;
        if (!signal.aborted) update();
      });
      if (!ranSynchronously) rafId = handle;
    } else {
      update();
    }
  };

  window.addEventListener("scroll", scheduleUpdate, { passive: true, signal });
  window.addEventListener("resize", scheduleUpdate, { passive: true, signal });
  window.addEventListener("hashchange", scheduleUpdate, { signal });
  signal.addEventListener("abort", cancelPending, { once: true });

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
