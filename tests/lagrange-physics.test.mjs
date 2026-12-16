import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  computeJacobiConstant,
  createInjectedProbe,
  createPresetOrbit,
  precomputeOrbitTrail,
  STEPS_PER_SECOND,
  TRAIL_STEPS,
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
      for (
        let i = 0;
        i < (TRAIL_STEPS + 120 * STEPS_PER_SECOND) * refinement;
        i++
      ) {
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
    for (let i = 0; i < 120 * STEPS_PER_SECOND; i++) {
      state = stepCr3bpRk4(state);
      drift = Math.max(drift, Math.abs(computeJacobiConstant(state) - initial));
    }
    assert.ok(drift < 1e-4, `launch at (${x}, ${y}) drifted by ${drift}`);
  }
});

function createFixture(t, isCompact = false) {
  const dom = new JSDOM(
    `<!doctype html><html lang="en"><body>
      <div id="lagrange-container">
        <div class="lagrange-card">
          <button type="button" data-lagrange-reset>↺</button>
          <svg data-lagrange-svg aria-label="Live orbit" data-compact-hint="Select a point" viewBox="-58 -8 316 216">
            <line class="line-element line-L2" />
            <path class="contour-element contour-L2" />
            <polyline data-lagrange-trail points="" />
            <line data-lagrange-velocity x1="0" y1="0" x2="0" y2="0" />
            <circle data-lagrange-probe-glow cx="0" cy="0" r="4" />
            <circle data-lagrange-probe cx="0" cy="0" r="2" />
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
  const compact = media(isCompact),
    reduced = media(false);
  dom.window.matchMedia = (query) =>
    query.includes("prefers-reduced-motion") ? reduced : compact;
  const pending = new Map();
  const frames = {
    requested: 0,
    cancelled: 0,
    tick(time) {
      assert.equal(pending.size, 1, "exactly one animation loop");
      const [id, callback] = pending.entries().next().value;
      pending.delete(id);
      callback(time);
    },
    pending,
  };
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
          ? (callback) => {
              pending.set(++frames.requested, callback);
              return frames.requested;
            }
          : key === "cancelAnimationFrame"
            ? (id) => {
                if (pending.delete(id)) frames.cancelled++;
              }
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

test("previews preserve selection and holding a key does not restart the probe", (t) => {
  const { card, $, frames, controller } = createFixture(t);
  setupLagrangeSimulation(card, controller.signal);
  const l1 = $("[data-id='L1']");
  const l2 = $("[data-lagrange-label='L2']");
  for (const key of ["Enter", " "]) {
    l1.dispatchEvent(new window.KeyboardEvent("keydown", { key }));
    frames.tick(0);
    frames.tick(100);
    l1.dispatchEvent(
      new window.KeyboardEvent("keydown", { key, repeat: true }),
    );
    assertProbe(
      $,
      precomputeOrbitTrail(createPresetOrbit("L1"), TRAIL_STEPS + 18)
        .finalState,
    );
    l2.dispatchEvent(new window.MouseEvent("mouseenter"));
    assert.equal($(".lagrange-node[aria-pressed=true]"), l1);
    assert.ok(l2.hasAttribute("data-lit"));
    l2.dispatchEvent(new window.MouseEvent("mouseleave"));
    assert.ok(l1.hasAttribute("data-lit"));
    $("[data-lagrange-reset]").click();
    assert.equal($(".lagrange-node[aria-pressed=true]"), null);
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
  assert.equal($("[aria-pressed=true]"), null);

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

function assertProbe($, state) {
  const pos = synodicToSvg(state.x, state.y);
  for (const selector of [
    "[data-lagrange-probe]",
    "[data-lagrange-probe-glow]",
  ]) {
    assert.equal($(selector).getAttribute("cx"), pos.x.toFixed(2));
    assert.equal($(selector).getAttribute("cy"), pos.y.toFixed(2));
  }
  const trail = $("[data-lagrange-trail]").getAttribute("points").split(" ");
  assert.equal(trail.at(-1), `${pos.x.toFixed(1)},${pos.y.toFixed(1)}`);
  assert.equal(
    $("[data-lagrange-jacobi]").textContent,
    computeJacobiConstant(state).toFixed(3),
  );
}

for (const mode of ["compact", "wide"]) {
  test(`${mode} orbits follow forward RK4 time at 30, 60 and 120 Hz`, (t) => {
    const { card, $, frames, controller } = createFixture(
      t,
      mode === "compact",
    );
    setupLagrangeSimulation(card, controller.signal);
    let now = 0;
    for (const id of points) {
      const reference = precomputeOrbitTrail(createPresetOrbit(id)).finalState;
      for (const hz of [30, 60, 120]) {
        $(`[data-id="${id}"]`).dispatchEvent(
          new window.MouseEvent("click", { bubbles: true }),
        );
        let state = reference;
        frames.tick(now);
        assertProbe($, state);
        // Compare every 1/30 s, including both sides of the old turnarounds.
        for (let i = 1; i <= hz * 10; i++) {
          frames.tick(now + (i * 1000) / hz);
          if (i % (hz / 30) === 0) {
            for (let j = 0; j < 6; j++) state = stepCr3bpRk4(state);
            assertProbe($, state);
          }
        }
        now += 10000;
      }
    }
  });
}

test("slow compact frames catch up without replaying a long stall", (t) => {
  const { card, $, frames, controller } = createFixture(t, true);
  setupLagrangeSimulation(card, controller.signal);
  const initial = createPresetOrbit("L4");
  for (const time of [0, 123, 309, 500, 706, 837, 1000]) frames.tick(time);
  assertProbe($, precomputeOrbitTrail(initial, TRAIL_STEPS + 180).finalState);
  frames.tick(60000);
  // A stall contributes at most 250 ms (45 steps, seven compact batches).
  assertProbe($, precomputeOrbitTrail(initial, TRAIL_STEPS + 222).finalState);
});

test("resizing preserves the current preset, custom probe and remaining time", (t) => {
  const { card, svg, $, frames, controller, compact } = createFixture(t, true);
  setupLagrangeSimulation(card, controller.signal);
  assert.equal(svg.getAttribute("aria-label"), "Select a point");
  $("[data-lagrange-label] text").dispatchEvent(
    new window.MouseEvent("click", { bubbles: true }),
  );
  const l2 = createPresetOrbit("L2");
  frames.tick(0);
  frames.tick(50);
  svg.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
  assertProbe($, precomputeOrbitTrail(l2, TRAIL_STEPS + 6).finalState);
  compact.change(false);
  assert.equal(svg.getAttribute("aria-label"), "Live orbit");
  frames.tick(100);
  assertProbe($, precomputeOrbitTrail(l2, TRAIL_STEPS + 18).finalState);
  svg.dispatchEvent(
    new window.MouseEvent("click", {
      bubbles: true,
      clientX: 118,
      clientY: 83,
    }),
  );
  const probe = createInjectedProbe(60, 75);
  frames.tick(110);
  frames.tick(210);
  compact.change(true);
  assertProbe($, precomputeOrbitTrail(probe, 18).finalState);
  frames.tick(310);
  compact.change(false);
  assertProbe($, precomputeOrbitTrail(probe, 36).finalState);
  assert.equal($("[data-lagrange-regime]").textContent, "RK4 · TEST_PROBE");
});

test("reduced motion, page visibility and overlays suspend the same clock", (t) => {
  const { card, $, frames, controller, reduced, compact } = createFixture(
    t,
    true,
  );
  reduced.change(true);
  setupLagrangeSimulation(card, controller.signal);
  assert.equal(frames.pending.size, 0);
  const l4 = createPresetOrbit("L4");
  assertProbe($, precomputeOrbitTrail(l4).finalState);
  reduced.change(false);
  frames.tick(0);
  frames.tick(100);
  const notify = (type) => window.dispatchEvent(new window.Event(type));
  notify("pagehide");
  notify("monolith:open");
  notify("pageshow");
  assert.equal(frames.pending.size, 0);
  notify("monolith:close");
  frames.tick(60000);
  assertProbe($, precomputeOrbitTrail(l4, TRAIL_STEPS + 18).finalState);
  frames.tick(60100);
  reduced.change(true);
  compact.change(false);
  assertProbe($, precomputeOrbitTrail(l4, TRAIL_STEPS + 36).finalState);
  assert.equal(frames.pending.size, 0);
  reduced.change(false);
  controller.abort();
  compact.change(true);
  assert.equal(frames.pending.size, 0);
});

test("an escaping probe stops inside the SVG until a deliberate relaunch", (t) => {
  const { card, svg, $, frames, controller, compact } = createFixture(t);
  setupLagrangeSimulation(card, controller.signal);
  svg.dispatchEvent(
    new window.MouseEvent("click", {
      bubbles: true,
      clientX: 246,
      clientY: 196,
    }),
  );
  for (let i = 0; i < 100 && frames.pending.size; i++) frames.tick(i * 100);
  assert.ok(card.hasAttribute("data-lag-edge"));
  assert.ok(card.hasAttribute("data-lag-stopped"));
  const y = Number($("[data-lagrange-probe]").getAttribute("cy"));
  assert.ok(y > 202 && y <= 203, `last visible y: ${y}`);
  assert.equal($("[data-lagrange-regime]").textContent, "RK4 · TEST_PROBE");
  compact.change(true);
  window.dispatchEvent(new window.Event("pageshow"));
  assert.equal(frames.pending.size, 0);
  $("[data-lagrange-reset]").click();
  assert.ok(!card.hasAttribute("data-lag-edge"));
  assert.ok(!card.hasAttribute("data-lag-stopped"));
  assert.equal(frames.pending.size, 1);
  assertProbe($, precomputeOrbitTrail(createPresetOrbit("L4")).finalState);
});
