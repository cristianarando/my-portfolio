import { playUiTick, scrambleElement } from "./ui-effects.ts";
import { observeMotion } from "./motion-visibility.ts";
import {
  computeJacobiConstant,
  createInjectedProbe,
  createPresetOrbit,
  LIVE_SUBSTEPS,
  precomputeOrbitTrail,
  sampleDurationMs,
  stepCr3bpRk4,
  synodicToSvg,
  TRAIL_STEPS,
  type LagrangePointId,
  type OrbitalState,
  type SvgPoint,
} from "./lagrange-physics.ts";

type Regime = LagrangePointId | "CUSTOM";
const DEFAULT_POINT = "L4";
const SAMPLE_MEDIA =
  "(width < 48rem), (pointer: coarse) and (height <= 520px) and (width < 64rem)";
// Allow a probe to leave the 200-unit orbital plane briefly before recentering.
const PROBE_MARGIN = 30;
const PLANE_SIZE = 200;
const VELOCITY_VECTOR_SCALE = 8;

const COLOR_MAP: Record<LagrangePointId, string> = {
  L1: "#3b82f6",
  L2: "#10b981",
  L3: "#f59e0b",
  L4: "#8b5cf6",
  L5: "#ec4899",
};

const REGIME_LABELS: Record<Regime, string> = {
  L1: "RK4 · L1_HALO",
  L2: "RK4 · L2_EPICYCLE",
  L3: "RK4 · L3_HORSESHOE",
  L4: "RK4 · L4_TROJAN",
  L5: "RK4 · L5_TROJAN",
  CUSTOM: "RK4 · TEST_PROBE",
};

// Equal RK4 time intervals have unequal lengths. Follow the probe with one
// animated dash on the existing polyline, shrinking it at both turnarounds.
function sampleTrailFrames(positions: number[][]) {
  const distances = [0];
  for (let i = 1; i < positions.length; i++) {
    const [x, y] = positions[i];
    const [px, py] = positions[i - 1];
    distances.push(distances[i - 1] + Math.hypot(x - px, y - py));
  }
  const end = distances.length - 1;
  const tail = Math.ceil(end / 4);
  return Array.from({ length: end * 2 + 1 }, (_, i) => {
    const forward = i <= end;
    const head = forward ? i : 2 * end - i;
    const span = Math.min(tail, head, end - head);
    const start = forward ? head - span : head;
    const length = distances[start + span] - distances[start];
    return {
      strokeDasharray: `${length}px ${distances[end] + 1}px`,
      strokeDashoffset: `${-distances[start]}px`,
    };
  });
}

// One path, probe and telemetry readout shared by live integration and sample playback.
function createOrbitDisplay(
  card: HTMLElement,
  compact: MediaQueryList,
  signal: AbortSignal,
) {
  const trail = card.querySelector<SVGPolylineElement>("[data-lagrange-trail]");
  const probe = card.querySelector<SVGGElement>("[data-lagrange-sample-probe]");
  const dots = card.querySelectorAll<SVGCircleElement>(
    "[data-lagrange-probe], [data-lagrange-probe-glow]",
  );
  const velocity = card.querySelector<SVGLineElement>(
    "[data-lagrange-velocity]",
  );
  const jacobi = card.querySelector<HTMLElement>("[data-lagrange-jacobi]");
  const hud = card.querySelector<HTMLElement>("[data-lagrange-regime]");

  let state: OrbitalState;
  let history: SvgPoint[];
  let regime: Regime = DEFAULT_POINT;
  let frame: number | undefined;
  const sample: Animation[] = [];
  let running = false;

  function setRegime(id: Regime, interactive = false) {
    regime = id;
    if (!hud) return;
    if (interactive && running && !compact.matches)
      scrambleElement(hud, REGIME_LABELS[id], signal);
    else hud.textContent = REGIME_LABELS[id];
  }

  function placeProbe(x: string, y: string) {
    dots.forEach((dot) => {
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
    });
  }

  function drawLive() {
    const pos = synodicToSvg(state.x, state.y);
    const x = pos.x.toFixed(2);
    const y = pos.y.toFixed(2);
    placeProbe(x, y);
    if (velocity) {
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
    trail?.setAttribute(
      "points",
      history.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
    );
    const value = computeJacobiConstant(state).toFixed(3);
    if (jacobi && jacobi.textContent !== value) jacobi.textContent = value;
  }

  function loadLive(id: LagrangePointId) {
    const orbit = precomputeOrbitTrail(createPresetOrbit(id));
    state = orbit.finalState;
    history = orbit.svgTrail;
  }

  function tick() {
    if (compact.matches || !running || signal.aborted) {
      frame = undefined;
      return;
    }
    // Match the original three RK4 substeps per frame and re-center runaway probes.
    for (let i = 0; i < LIVE_SUBSTEPS; i++) {
      state = stepCr3bpRk4(state);
      const pt = synodicToSvg(state.x, state.y);
      if (
        pt.x < -PROBE_MARGIN ||
        pt.x > PLANE_SIZE + PROBE_MARGIN ||
        pt.y < -PROBE_MARGIN ||
        pt.y > PLANE_SIZE + PROBE_MARGIN
      ) {
        const id = regime === "CUSTOM" ? DEFAULT_POINT : regime;
        setRegime(id);
        loadLive(id);
        break;
      }
      history.push(pt);
      if (history.length > TRAIL_STEPS + 1) history.shift();
    }
    drawLive();
    frame = requestAnimationFrame(tick);
  }

  function loadSample(node?: SVGElement) {
    const points = node?.dataset.samplePoints;
    if (!points || !probe) return;
    trail?.setAttribute("points", points);
    if (jacobi) jacobi.textContent = node.dataset.sampleJacobi ?? "";
    const positions = points.split(" ");
    // A representative still also works without the Web Animations API.
    placeProbe("0", "0");
    probe.setAttribute(
      "transform",
      `translate(${positions[Math.floor(positions.length / 2)]})`,
    );
  }

  function playSample() {
    const points = trail?.getAttribute("points");
    if (!points || !probe?.animate || regime === "CUSTOM") return;
    if (sample.length) {
      for (const animation of sample) animation.play();
      return;
    }
    const duration = sampleDurationMs(regime);
    const positions = points
      .split(" ")
      .map((pair) => pair.split(",").map(Number));
    const keyframes = positions.map(([x, y]) => ({
      transform: `translate(${x}px, ${y}px)`,
    }));
    sample.push(
      probe.animate(keyframes, {
        duration,
        direction: "alternate",
        easing: "linear",
        iterations: Infinity,
      }),
    );
    if (trail?.animate) {
      sample.push(
        trail.animate(sampleTrailFrames(positions), {
          duration: duration * 2,
          iterations: Infinity,
        }),
      );
    }
  }

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    for (const animation of sample) animation.pause();
  }

  function dispose() {
    stop();
    for (const animation of sample) animation.cancel();
    sample.length = 0;
    probe?.removeAttribute("transform");
  }

  function setRunning(enabled: boolean) {
    running = enabled;
    if (!enabled) stop();
    else if (compact.matches) playSample();
    else if (frame === undefined) frame = requestAnimationFrame(tick);
  }

  signal.addEventListener("abort", dispose, { once: true });

  return {
    setRunning,
    select(id: LagrangePointId, node?: SVGElement, interactive = false) {
      if (sample.length || compact.matches) dispose();
      setRegime(id, interactive);
      if (compact.matches) loadSample(node);
      else {
        probe?.removeAttribute("transform");
        loadLive(id);
        drawLive();
      }
      setRunning(running);
    },
    inject(x: number, y: number) {
      setRegime("CUSTOM", true);
      state = createInjectedProbe(x, y);
      history = [synodicToSvg(state.x, state.y)];
      drawLive();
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
  const compact = window.matchMedia(SAMPLE_MEDIA);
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

  function select(id: LagrangePointId | null, interactive = true) {
    selected = id;
    const point = id ?? DEFAULT_POINT;
    display.select(point, nodeFor(point), interactive);
    highlight(id);
    if (interactive) playUiTick("tick");
  }

  function syncMode() {
    card.toggleAttribute("data-lag-sample", compact.matches);
    if (svg)
      svg.setAttribute(
        "aria-label",
        compact.matches ? (svg.dataset.sampleHint ?? liveHint) : liveHint,
      );
    select(selected, false);
  }

  function syncMotion() {
    const running = inView && !obscured;
    card.toggleAttribute("data-lag-stopped", !running);
    display.setRunning(running);
  }

  // Labels extend the pointer hit area. A single keyboard stop per principle
  // remains on the corresponding reticle, with its full accessible name.
  for (const target of [...nodes, ...labels]) {
    const id = (target.dataset.id ??
      target.dataset.lagrangeLabel) as LagrangePointId;
    const preview = () => highlight(id);
    const restore = () => highlight(compact.matches ? selected : null);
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
          select(id);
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
      selected = null;
      highlight(null);
      display.inject(position.x, position.y);
      playUiTick("tick");
    },
    { signal },
  );
  card
    .querySelector("[data-lagrange-reset]")
    ?.addEventListener("click", () => select(null), { signal });

  compact.addEventListener?.("change", syncMode, { signal });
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
  observeMotion(card, signal, (visible) => {
    inView = visible;
    syncMotion();
  });
}
