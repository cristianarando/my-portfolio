import { playUiTick, scrambleElement } from "./ui-effects.ts";
import { observeMotion } from "./motion-visibility.ts";
import {
  computeJacobiConstant,
  createInjectedProbe,
  createPresetOrbit,
  precomputeOrbitTrail,
  STEPS_PER_SECOND,
  stepCr3bpRk4,
  synodicToSvg,
  TRAIL_STEPS,
  type LagrangePointId,
  type OrbitalState,
  type SvgPoint,
} from "./lagrange-physics.ts";

type Regime = LagrangePointId | "CUSTOM";
const DEFAULT_POINT = "L4";
const COMPACT_MEDIA =
  "(width < 48rem), (pointer: coarse) and (height <= 520px) and (width < 64rem)";
const PROBE_MARGIN = 5;
const VELOCITY_VECTOR_SCALE = 8;
// Allow slow frames to catch up, but bound the work after a main-thread stall.
const MAX_FRAME_MS = 250;
const COMPACT_BATCH = STEPS_PER_SECOND / 30;

function trailPoint({ x, y }: SvgPoint) {
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}

const COLOR_MAP: Record<LagrangePointId, string> = {
  L1: "#3b82f6",
  L2: "#10b981",
  L3: "#f59e0b",
  L4: "#8b5cf6",
  L5: "#ec4899",
};

const REGIME_LABELS: Record<Regime, string> = {
  L1: "RK4 · L1_INNER",
  L2: "RK4 · L2_OUTER",
  L3: "RK4 · L3_ECCENTRIC",
  L4: "RK4 · L4_TROJAN",
  L5: "RK4 · L5_TROJAN",
  CUSTOM: "RK4 · TEST_PROBE",
};

function createOrbitDisplay(
  card: HTMLElement,
  compact: MediaQueryList,
  signal: AbortSignal,
) {
  const trail = card.querySelector<SVGPolylineElement>("[data-lagrange-trail]");
  const dots = card.querySelectorAll<SVGCircleElement>(
    "[data-lagrange-probe], [data-lagrange-probe-glow]",
  );
  const velocity = card.querySelector<SVGLineElement>(
    "[data-lagrange-velocity]",
  );
  const jacobi = card.querySelector<HTMLElement>("[data-lagrange-jacobi]");
  const hud = card.querySelector<HTMLElement>("[data-lagrange-regime]");
  const bounds = card.querySelector<SVGSVGElement>("[data-lagrange-svg]")
    ?.viewBox.baseVal;

  let state: OrbitalState;
  let history: string[];
  let atEdge = false;
  let frame: number | undefined;
  let lastTime: number | undefined;
  let pendingSteps = 0;
  let running = false;

  function placeProbe(x: string, y: string) {
    dots.forEach((dot) => {
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
    });
  }

  function draw() {
    const pos = synodicToSvg(state.x, state.y);
    const x = pos.x.toFixed(2);
    const y = pos.y.toFixed(2);
    placeProbe(x, y);
    if (velocity && !compact.matches) {
      velocity.setAttribute("x1", x);
      velocity.setAttribute("y1", y);
      velocity.setAttribute(
        "x2",
        (pos.x + state.vx * VELOCITY_VECTOR_SCALE).toFixed(2),
      );
      velocity.setAttribute(
        "y2",
        (pos.y - state.vy * VELOCITY_VECTOR_SCALE).toFixed(2),
      );
    }
    // Keep the entire history across resizes, thinning only the displayed line.
    const visible = compact.matches
      ? history.filter((_, i) => (history.length - 1 - i) % 3 === 0)
      : history;
    trail?.setAttribute("points", visible.join(" "));
    const value = computeJacobiConstant(state).toFixed(3);
    if (jacobi && jacobi.textContent !== value) jacobi.textContent = value;
  }

  function load(id: Regime, initial: OrbitalState, interactive: boolean) {
    scrambleElement(
      hud,
      REGIME_LABELS[id],
      signal,
      interactive && running && !compact.matches,
    );
    atEdge = false;
    const orbit = precomputeOrbitTrail(
      initial,
      id === "CUSTOM" ? 0 : TRAIL_STEPS,
    );
    state = orbit.finalState;
    history = orbit.svgTrail.map(trailPoint);
    lastTime = undefined;
    pendingSteps = 0;
    draw();
    syncClock();
  }

  function advance(steps: number) {
    for (let i = 0; i < steps; i++) {
      const next = stepCr3bpRk4(state);
      const pt = synodicToSvg(next.x, next.y);
      if (
        bounds &&
        (pt.x < bounds.x + PROBE_MARGIN ||
          pt.x > bounds.x + bounds.width - PROBE_MARGIN ||
          pt.y < bounds.y + PROBE_MARGIN ||
          pt.y > bounds.y + bounds.height - PROBE_MARGIN)
      ) {
        // A free probe can escape. Keep its last visible position and telemetry
        // until the user resets, picks a preset or launches another probe.
        atEdge = true;
        break;
      }
      state = next;
      history.push(trailPoint(pt));
    }
    if (history.length > TRAIL_STEPS + 1)
      history.splice(0, history.length - TRAIL_STEPS - 1);
    draw();
  }

  function tick(now: number) {
    frame = undefined;
    if (!running || signal.aborted) return;
    const elapsed = Math.min(now - (lastTime ?? now), MAX_FRAME_MS);
    lastTime = now;
    pendingSteps += (elapsed * STEPS_PER_SECOND) / 1000;
    // Batch the same fixed RK4 steps on small displays. A tiny tolerance
    // avoids deferring a full batch on fractional frame timestamps.
    const batch = compact.matches ? COMPACT_BATCH : 1;
    const steps = Math.floor((pendingSteps + 1e-7) / batch) * batch;
    if (steps > 0) {
      pendingSteps -= steps;
      advance(steps);
    }
    if (atEdge) syncClock();
    else frame = requestAnimationFrame(tick);
  }

  function syncClock() {
    const stopped = !running || atEdge;
    card.toggleAttribute("data-lag-stopped", stopped);
    card.toggleAttribute("data-lag-edge", atEdge);
    if (stopped) {
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      lastTime = undefined;
    } else if (frame === undefined) {
      frame = requestAnimationFrame(tick);
    }
  }

  function setRunning(enabled: boolean) {
    running = enabled;
    syncClock();
  }

  signal.addEventListener("abort", () => setRunning(false), { once: true });

  return {
    setRunning,
    draw,
    select(id: LagrangePointId, interactive: boolean) {
      load(id, createPresetOrbit(id), interactive);
    },
    inject(x: number, y: number) {
      load("CUSTOM", createInjectedProbe(x, y), true);
    },
  };
}

function localPoint(svg: SVGSVGElement, event: MouseEvent) {
  const ctm = svg.getScreenCTM?.();
  if (ctm) {
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(ctm.inverse());
  }
  // Fallback for SVG implementations without a screen transform.
  const rect = svg.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const { x, y, width, height } = svg.viewBox.baseVal;
  const scale = Math.min(rect.width / width, rect.height / height);
  return {
    x: x + width / 2 + (event.clientX - rect.left - rect.width / 2) / scale,
    y: y + height / 2 + (event.clientY - rect.top - rect.height / 2) / scale,
  };
}

export function setupLagrangeSimulation(
  card: HTMLElement,
  signal: AbortSignal,
) {
  if (signal.aborted) return;
  const compact = window.matchMedia(COMPACT_MEDIA);
  const display = createOrbitDisplay(card, compact, signal);
  const svg = card.querySelector<SVGSVGElement>("[data-lagrange-svg]");
  const liveHint = svg?.getAttribute("aria-label") ?? "";
  const nodes = Array.from(
    card.querySelectorAll<SVGGElement>(".lagrange-node"),
  );
  const labels = card.querySelectorAll<SVGGElement>("[data-lagrange-label]");
  const lines = card.querySelectorAll(".line-element");
  const contours = card.querySelectorAll(".contour-element");
  let selected: LagrangePointId | null = null;
  let inView = false;
  let obscured = document.documentElement.dataset.monolithOpen === "true";

  function nodeFor(id: LagrangePointId | null) {
    return nodes.find((node) => node.dataset.id === id);
  }

  function highlight(id: LagrangePointId | null) {
    const node = nodeFor(id);
    if (id) card.style.setProperty("--active-color", COLOR_MAP[id]);
    else card.style.removeProperty("--active-color");
    nodes.forEach((item) => {
      item.classList.toggle("node-inactive", !!id && item !== node);
      item.toggleAttribute("data-lit", item === node);
    });
    labels.forEach((label) =>
      label.toggleAttribute("data-lit", label.dataset.lagrangeLabel === id),
    );
    function emphasize(items: NodeListOf<Element>, type: "line" | "contour") {
      items.forEach(({ classList }) => {
        const matches = classList.contains(`${type}-${id}`);
        classList.toggle(`${type}-active`, matches);
        classList.toggle(`${type}-inactive`, !!id && !matches);
      });
    }
    emphasize(lines, "line");
    emphasize(contours, "contour");
  }

  function markSelection(id: LagrangePointId | null) {
    selected = id;
    for (const node of nodes)
      node.setAttribute("aria-pressed", String(node.dataset.id === id));
    highlight(id);
  }

  function select(id: LagrangePointId | null, interactive = true) {
    display.select(id ?? DEFAULT_POINT, interactive);
    markSelection(id);
    if (interactive) playUiTick("tick");
  }

  function syncMode() {
    if (svg)
      svg.setAttribute(
        "aria-label",
        compact.matches ? (svg.dataset.compactHint ?? liveHint) : liveHint,
      );
  }

  function syncMotion() {
    display.setRunning(inView && !obscured);
  }

  // Size each hit area to its translated text, including after font changes.
  // A fixed worst-case width made empty space beside short labels clickable.
  if ("ResizeObserver" in window) {
    const observer = new window.ResizeObserver((entries) => {
      for (const { target } of entries) {
        const rect = target.parentElement?.querySelector("rect");
        if (!rect || !(target instanceof window.SVGTextElement)) continue;
        const { x, width } = target.getBBox();
        rect.setAttribute("x", String(x - 4));
        rect.setAttribute("width", String(width + 8));
      }
    });
    for (const label of labels) {
      const text = label.querySelector("text");
      if (text) observer.observe(text);
    }
    signal.addEventListener("abort", () => observer.disconnect(), {
      once: true,
    });
  }

  // Labels extend the pointer hit area. A single keyboard stop per principle
  // remains on the corresponding reticle, with its full accessible name.
  for (const target of [...nodes, ...labels]) {
    const id = (target.dataset.id ??
      target.dataset.lagrangeLabel) as LagrangePointId;
    const preview = () => highlight(id);
    const restore = () => highlight(selected);
    target.addEventListener("mouseenter", preview, { signal });
    target.addEventListener("mouseleave", restore, { signal });
    target.addEventListener(
      "click",
      (event) => {
        event.stopPropagation();
        select(id);
      },
      { signal },
    );
    if (!target.dataset.id) continue;
    target.addEventListener("focus", preview, { signal });
    target.addEventListener("blur", restore, { signal });
    target.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (!event.repeat) select(id);
        }
      },
      { signal },
    );
  }

  svg?.addEventListener(
    "click",
    (event) => {
      if (compact.matches) return;
      const position = localPoint(svg, event);
      if (!position) return;
      markSelection(null);
      display.inject(position.x, position.y);
      playUiTick("tick");
    },
    { signal },
  );
  card
    .querySelector("[data-lagrange-reset]")
    ?.addEventListener("click", () => select(null), { signal });

  compact.addEventListener(
    "change",
    () => {
      syncMode();
      display.draw();
    },
    { signal },
  );
  window.addEventListener(
    "monolith:open",
    () => {
      obscured = true;
      syncMotion();
    },
    { signal },
  );
  window.addEventListener(
    "monolith:close",
    () => {
      obscured = false;
      syncMotion();
    },
    { signal },
  );
  syncMode();
  select(null, false);
  observeMotion(card, signal, (visible) => {
    inView = visible;
    syncMotion();
  });
}
