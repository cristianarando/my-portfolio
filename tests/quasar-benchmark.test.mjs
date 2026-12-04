import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareScene,
  csvCell,
  parseOptions,
  planRuns,
  summarizeFrames,
} from "../tools/quasar-benchmark/metrics.mjs";

test("uses equivalent loopback pages, safe bounds, and separate A/B ports", () => {
  const config = parseOptions([]);
  assert.equal(config.urls.A, "http://127.0.0.1:4173/en/");
  assert.deepEqual(config.modes, ["immediate", "prefetch"]);
  assert.equal(config.headless, false);
  assert.throws(
    () => parseOptions(["--a", "https://example.org/en/"]),
    /loopback/,
  );
  assert.throws(
    () => parseOptions(["--a", "http://u:p@localhost:4173/en/"]),
    /loopback/,
  );
  assert.throws(
    () => parseOptions(["--a", config.urls.B]),
    /puertos distintos/,
  );
  assert.throws(
    () => parseOptions(["--a", "http://localhost:4173/es/"]),
    /misma ruta/,
  );
  assert.throws(() => parseOptions(["--repeats", "0"]), /entero/);
  assert.throws(() => parseOptions(["--width", "600"]), /entero/);
  assert.throws(() => parseOptions(["--smoke-swiftshader"]), /headless/);
});

test("alternates execution order within each paired scenario", () => {
  assert.deepEqual(
    planRuns(["immediate", "prefetch"], 2).map((x) => x.order),
    [
      ["A", "B"],
      ["B", "A"],
      ["B", "A"],
      ["A", "B"],
    ],
  );
});

test("summarizes actual callback intervals without calling them presented frames", () => {
  const frames = [0, 10, 30, 100].map((t) => ({
    t,
    width: 1440,
    height: 900,
    visibility: "visible",
  }));
  const scene = summarizeFrames(frames);
  assert.equal(scene.intervals, 3);
  assert.equal(scene.callbackHz, 30);
  assert.equal(scene.p50Ms, 20);
  assert.equal(scene.p95Ms, 65);
  assert.equal(scene.p99Ms, 69);
  assert.deepEqual(scene.buffers, ["1440×900"]);
  assert.equal(summarizeFrames([]).p95Ms, null);
  assert.equal(csvCell('quoted, "value"'), '"quoted, ""value"""');
});

test("does not compare mismatched buffers, fallbacks, hidden contexts, or headless smoke", () => {
  function entry(scene = {}, cycle = {}) {
    return {
      pageErrors: [],
      cycles: [
        {
          state: "active",
          measurementLostContexts: 0,
          visibilityChanges: [],
          scene: {
            buffers: ["1440×900"],
            missingBufferFrames: 0,
            intervals: 20,
            p95Ms: 18,
            hiddenFrames: 0,
            ...scene,
          },
          ...cycle,
        },
      ],
    };
  }
  const a = entry();
  const b = entry({ p95Ms: 16 });
  assert.deepEqual(compareScene(a, b, {}), {
    supported: true,
    reasons: [],
    deltaRafP95Ms: -2,
  });
  assert.equal(compareScene(a, b, { headless: true }).deltaRafP95Ms, null);
  assert.equal(
    compareScene(a, entry({ buffers: ["800×500"] }), {}).supported,
    false,
  );
  assert.equal(
    compareScene(a, entry({ buffers: ["1440×900", "800×500"] }), {}).supported,
    false,
  );
  assert.equal(
    compareScene(a, entry({}, { state: "fallback" }), {}).supported,
    false,
  );
  assert.equal(
    compareScene(a, entry({}, { visibilityChanges: [{ state: "hidden" }] }), {})
      .supported,
    false,
  );
  assert.equal(
    compareScene(a, entry({}, { measurementLostContexts: 1 }), {}).supported,
    false,
  );
});
