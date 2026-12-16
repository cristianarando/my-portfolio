import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  computeJacobiConstant,
  createInjectedProbe,
  createPresetOrbit,
  precomputeOrbitTrail,
  samplePresetOrbit,
  stepCr3bpRk4,
  svgToSynodic,
  synodicToSvg,
} from "../src/scripts/lagrange-physics.ts";
import { setupLagrangeSimulation } from "../src/scripts/lagrange-simulation.ts";

test("CR3BP RK4 solver conserves Jacobi integral and preserves synodic-SVG coordinate bijection", () => {
  // Coordinate bijection across orbital plane
  for (const [x, y] of [
    [0.5, 0.866],
    [-1.1, -0.35],
    [0.0, 0.0],
    [1.25, 0.42],
  ]) {
    const svg = synodicToSvg(x, y);
    const back = svgToSynodic(svg.x, svg.y);
    assert.ok(Math.abs(back.x - x) < 1e-12, "x coordinate round-trip exact");
    assert.ok(Math.abs(back.y - y) < 1e-12, "y coordinate round-trip exact");
  }

  // Precompute trail length
  const { svgTrail } = precomputeOrbitTrail(createPresetOrbit("L4"), 50, 0.01);
  assert.equal(svgTrail.length, 51);

  // Outer-field injected circular probe stays bound in viewport & conserves Jacobi integral
  for (const [clickX, clickY] of [
    [15, 100],
    [185, 100],
    [100, 15],
    [152, 96],
  ]) {
    const initial = createInjectedProbe(clickX, clickY);
    const c0 = computeJacobiConstant(initial);
    const { finalState, svgTrail: customTrail } = precomputeOrbitTrail(
      initial,
      240,
      0.01,
    );
    const c1 = computeJacobiConstant(finalState);
    assert.ok(
      Math.abs(c1 - c0) < 1e-4,
      `injected probe (${clickX}, ${clickY}) conserves Jacobi integral`,
    );
    for (const pt of customTrail) {
      assert.ok(
        pt.x >= -15 && pt.x <= 215 && pt.y >= -15 && pt.y <= 215,
        `injected probe (${clickX}, ${clickY}) remains bound near orbital viewport`,
      );
    }
  }
});

const points = ["L1", "L2", "L3", "L4", "L5"];

test("all presets stay inside the chart with bounded Jacobi drift at two step sizes", () => {
  for (const id of points) {
    for (const refinement of [1, 2]) {
      let state = createPresetOrbit(id);
      const initial = computeJacobiConstant(state);
      let drift = 0;
      let radius = 0;
      for (let i = 0; i < (240 + 120 * 180) * refinement; i++) {
        state = stepCr3bpRk4(state, 0.01 / refinement);
        const { x, y } = synodicToSvg(state.x, state.y);
        radius = Math.max(radius, Math.hypot(x - 100, y - 100));
        drift = Math.max(
          drift,
          Math.abs(computeJacobiConstant(state) - initial),
        );
      }
      assert.ok(radius < 95, `${id} left the outer ring at radius ${radius}`);
      assert.ok(drift < 1e-4, `${id} drifted by ${drift}`);
    }
  }
});

test("close launches preserve the Jacobi integral throughout 120 seconds", () => {
  for (const [x, y] of [
    [100, 100],
    [100, 101],
    [102, 100],
    [105, 100],
    [150, 100],
    [152, 96],
    [188, 188],
  ]) {
    let state = createInjectedProbe(x, y);
    const initial = computeJacobiConstant(state);
    let drift = 0;
    for (let i = 0; i < 120 * 180; i++) {
      state = stepCr3bpRk4(state);
      drift = Math.max(drift, Math.abs(computeJacobiConstant(state) - initial));
    }
    assert.ok(drift < 1e-4, `launch at (${x}, ${y}) drifted by ${drift}`);
  }
});

function createFixture(t, sampled = false) {
  const dom = new JSDOM(
    `<!doctype html><html lang="en"><body>
      <div id="lagrange-container">
        <div class="lagrange-card">
          <button type="button" data-lagrange-reset>↺</button>
          <svg data-lagrange-svg aria-label="Live orbit" data-sample-hint="Sample arc" viewBox="-58 -8 316 216">
            <line class="line-element line-L2" />
            <path class="contour-element contour-L2" />
            <polyline data-lagrange-trail points="" />
            <line data-lagrange-velocity x1="0" y1="0" x2="0" y2="0" />
            <g data-lagrange-sample-probe>
            <circle data-lagrange-probe-glow cx="0" cy="0" r="4" />
            <circle data-lagrange-probe cx="0" cy="0" r="2" />
            </g>
            <g class="lagrange-node" data-id="L1"></g>
            <g class="lagrange-node" data-id="L2"></g>
            <g class="lagrange-node" data-id="L3"></g>
            <g class="lagrange-node" data-id="L5"></g>
            <g class="lagrange-node" data-id="L4"></g>
            <g class="lagrange-label" data-lagrange-label="L2" aria-hidden="true"><text>L2 Adaptability</text></g>
          </svg>
          <span data-lagrange-jacobi>3.000</span>
          <span data-lagrange-regime>RK4 · L4_TROJAN</span>
        </div>
      </div>
    </body></html>`,
    { url: "https://example.test/en/", pretendToBeVisual: true },
  );

  const media = (matches) =>
    Object.assign(new dom.window.EventTarget(), {
      matches,
      change(value) {
        this.matches = value;
        this.dispatchEvent(new dom.window.Event("change"));
      },
    });
  const compact = media(sampled),
    reduced = media(false);
  dom.window.matchMedia = (query) =>
    query.includes("prefers-reduced-motion") ? reduced : compact;
  const frames = { requested: 0, cancelled: 0 };
  const originalGlobals = new Map();
  for (const key of [
    "window",
    "document",
    "matchMedia",
    "requestAnimationFrame",
    "cancelAnimationFrame",
  ]) {
    originalGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value:
        key === "requestAnimationFrame"
          ? () => ++frames.requested
          : key === "cancelAnimationFrame"
            ? () => ++frames.cancelled
            : dom.window[key],
    });
  }

  const card = dom.window.document.getElementById("lagrange-container");
  const svg = card.querySelector("[data-lagrange-svg]");
  svg.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 316,
    height: 216,
  });
  for (const node of card.querySelectorAll(".lagrange-node")) {
    const { points, jacobi } = samplePresetOrbit(node.dataset.id);
    node.dataset.samplePoints = points;
    node.dataset.sampleJacobi = jacobi;
  }

  const controller = new dom.window.AbortController();
  const $ = (selector) => card.querySelector(selector);

  t.after(() => {
    controller.abort();
    dom.window.close();
    for (const [key, descriptor] of originalGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  return { dom, card, svg, $, frames, controller, compact, reduced };
}

test("hover and focus highlight the point and its label without rewriting chart text", (t) => {
  const { card, $, controller, dom } = createFixture(t);
  setupLagrangeSimulation(card, controller.signal);
  const node = $("[data-id='L2']");
  const label = $("[data-lagrange-label='L2']");
  const initial = card.textContent;
  for (const [target, enter, leave] of [
    [node, "mouseenter", "mouseleave"],
    [label, "mouseenter", "mouseleave"],
    [node, "focus", "blur"],
  ]) {
    target.dispatchEvent(new dom.window.Event(enter));
    assert.ok(label.hasAttribute("data-lit") && node.hasAttribute("data-lit"));
    assert.equal(card.textContent, initial);
    target.dispatchEvent(new dom.window.Event(leave));
    assert.ok(
      !label.hasAttribute("data-lit") && !node.hasAttribute("data-lit"),
    );
    assert.equal(card.textContent, initial);
  }
});

test("setupLagrangeSimulation initializes L4 orbit, switches regimes, injects custom SVG probes, and resets", (t) => {
  const { dom, card, svg, $, frames, controller } = createFixture(t);
  setupLagrangeSimulation(card, controller.signal);

  // 1. Initial L4 Trojan orbit populated
  const initialTrail = $("[data-lagrange-trail]").getAttribute("points");
  assert.ok(initialTrail && initialTrail.split(" ").length > 100);
  assert.equal(
    $("[data-lagrange-regime]").textContent.trim(),
    "RK4 · L4_TROJAN",
  );
  assert.ok(Number($("[data-lagrange-jacobi]").textContent) > 2.5);

  // 2. Clicking L2 locks the outer orbit and highlights the L2 controls.
  $("[data-id='L2']").dispatchEvent(
    new dom.window.MouseEvent("click", { bubbles: true }),
  );
  assert.equal(
    $("[data-lagrange-regime]").textContent.trim(),
    "RK4 · L2_OUTER",
  );
  assert.ok($("[data-lagrange-label='L2']").hasAttribute("data-lit"));
  assert.ok($(".contour-L2").classList.contains("contour-active"));

  const l2Trail = $("[data-lagrange-trail]").getAttribute("points");
  assert.notEqual(l2Trail, initialTrail);

  // 3. Clicking empty orbital space injects a custom RK4 test probe at the exact click point
  svg.dispatchEvent(
    new dom.window.MouseEvent("click", {
      bubbles: true,
      clientX: 118,
      clientY: 83,
    }),
  );
  assert.equal(
    $("[data-lagrange-regime]").textContent.trim(),
    "RK4 · TEST_PROBE",
  );
  assert.equal($("[data-lagrange-probe]").getAttribute("cx"), "60.00");
  assert.equal($("[data-lagrange-probe]").getAttribute("cy"), "75.00");
  assert.equal($("[data-lagrange-trail]").getAttribute("points"), "60.0,75.0");
  assert.equal($("[data-lit]"), null);

  // 4. Reset button restores L4 orbit cleanly
  $("[data-lagrange-reset]").click();
  assert.equal(
    $("[data-lagrange-regime]").textContent.trim(),
    "RK4 · L4_TROJAN",
  );
  assert.equal($("[data-lagrange-trail]").getAttribute("points"), initialTrail);

  const notify = (type) => dom.window.dispatchEvent(new dom.window.Event(type));
  assert.equal(frames.requested, 1);
  notify("monolith:open");
  assert.equal(frames.cancelled, 1);
  notify("monolith:close");
  assert.equal(frames.requested, 2);
  controller.abort();
  notify("monolith:close");
  assert.equal(frames.requested, 2, "a disposed orbit stays stopped");
});

test("compact orbits replay five sampled RK4 arcs with no solver frames", (t) => {
  const { card, svg, $, frames, controller, reduced, compact } = createFixture(
    t,
    true,
  );
  const probe = $("[data-lagrange-sample-probe]");
  const trail = $("[data-lagrange-trail]");
  const path = () => trail.getAttribute("points");
  const steps = { L1: 192, L2: 180, L3: 120, L4: 336, L5: 432 };
  let animation, dash;
  function animate(keyframes, options) {
    return {
      keyframes,
      options,
      state: "running",
      pause() {
        this.state = "paused";
      },
      play() {
        this.state = "running";
      },
      cancel() {
        this.state = "cancelled";
      },
    };
  }
  probe.animate = (...args) => (animation = animate(...args));
  trail.animate = (...args) => (dash = animate(...args));
  reduced.change(true);
  setupLagrangeSimulation(card, controller.signal);
  assert.ok(card.hasAttribute("data-lag-sample"));
  assert.equal(svg.getAttribute("aria-label"), "Sample arc");
  assert.equal(path(), samplePresetOrbit("L4").points);
  assert.ok(probe.hasAttribute("transform"));
  assert.equal(animation, undefined);
  assert.equal(dash, undefined);
  reduced.change(false);
  assert.equal(animation.options.direction, "alternate");
  assert.equal(animation.options.iterations, Infinity);

  for (const id of ["L1", "L2", "L3", "L4", "L5"]) {
    const old = animation;
    const oldDash = dash;
    const node = $(`[data-id="${id}"]`);
    if (id === "L2") {
      $("[data-lagrange-label] text").dispatchEvent(
        new window.MouseEvent("click", { bubbles: true }),
      );
      assert.ok($("[data-lagrange-label]").hasAttribute("data-lit"));
    } else {
      node.dispatchEvent(
        new window.KeyboardEvent("keydown", {
          key: id === "L1" ? "Enter" : " ",
        }),
      );
    }
    assert.ok(node.hasAttribute("data-lit"));
    assert.equal(old.state, "cancelled");
    assert.equal(oldDash.state, "cancelled");
    const { points, jacobi } = samplePresetOrbit(id);
    assert.equal(path(), points);
    assert.equal(animation.keyframes.length, 13);
    assert.equal(animation.options.duration, (1000 * steps[id]) / 180);
    assert.equal(animation.options.easing, "linear");
    assert.equal(dash.options.duration, 2 * animation.options.duration);
    assert.equal(dash.keyframes.length, 25);
    for (const i of [0, 12, 24]) {
      assert.equal(parseFloat(dash.keyframes[i].strokeDasharray), 0);
    }
    assert.ok(parseFloat(dash.keyframes[6].strokeDasharray) > 0);
    assert.ok(parseFloat(dash.keyframes[18].strokeDasharray) > 0);
    assert.equal($("[data-lagrange-jacobi]").textContent, jacobi);
    assert.equal(
      jacobi,
      computeJacobiConstant(createPresetOrbit(id)).toFixed(3),
    );
  }

  svg.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assert.equal(
    path(),
    samplePresetOrbit("L5").points,
    "empty taps cannot inject probes",
  );
  $("[data-lagrange-reset]").click();
  assert.equal(path(), samplePresetOrbit("L4").points);
  reduced.change(true);
  assert.equal(animation.state, "paused");
  assert.equal(dash.state, "paused");
  reduced.change(false);
  assert.equal(animation.state, "running");
  assert.equal(dash.state, "running");
  assert.equal(frames.requested, 0);

  compact.change(false);
  assert.equal(svg.getAttribute("aria-label"), "Live orbit");
  assert.ok(!probe.hasAttribute("transform"));
  assert.equal(animation.state, "cancelled");
  assert.equal(dash.state, "cancelled");
  assert.equal(frames.requested, 1);
  compact.change(true);
  assert.equal(frames.cancelled, 1);
  assert.equal(animation.state, "running");
  controller.abort();
  assert.equal(animation.state, "cancelled");
  assert.equal(dash.state, "cancelled");
  compact.change(false);
  assert.equal(frames.requested, 1);
});
