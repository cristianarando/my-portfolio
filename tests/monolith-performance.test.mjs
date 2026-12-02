import assert from "node:assert/strict";
import test from "node:test";
import { createAdaptiveResolution } from "../src/scripts/monolith/scene/quality.js";
import { createSceneFrameLoop } from "../src/scripts/monolith/scene/frameLoop.js";
import { ScrollTravel } from "../src/scripts/monolith/scene/ScrollTravel.js";

test("resolution recovers at the target refresh rate after sustained load", () => {
  for (const fps of [30, 60]) {
    const quality = createAdaptiveResolution(fps);
    const run = (seconds, rate) => {
      for (let i = 0; i < seconds * rate; i++) quality.sample(1 / rate);
    };
    run(2, fps);
    quality.sample(0.4); // A one-off shader compile.
    run(4, fps);
    assert.equal(quality.scale, 1);
    run(12, fps / 2);
    assert.equal(quality.scale, 0.55);
    run(2, fps);
    assert.equal(quality.scale, 0.55, "wait for a stable recovery window");
    run(40, fps);
    assert.equal(quality.scale, 1);
    run(6, fps / 2);
    assert.ok(quality.scale < 1);
    run(40, fps);
    assert.equal(quality.scale, 1, "failed probes never cap future recovery");
  }
});

test("damped travel settles on the dark boundary and retains the reverse starting point", () => {
  const travel = new ScrollTravel({ length: 2600 });
  travel.seek(0.96);
  for (let i = 0; i < 300; i++) travel.update(1 / 60);
  assert.equal(travel.restBeyond(0.96), true);
  travel.seek(1);
  assert.equal(travel.restBeyond(0.96), true);
  travel.seek(0.985);
  assert.equal(travel.restBeyond(0.96), true);
  travel.seek(0.93);
  assert.equal(travel.restBeyond(0.96), false);
  assert.equal(travel.progress, 0.985);
});

test("a resting chamber schedules only sound and wakes on navigation or resize", (t) => {
  const frames = new Map();
  const intervals = new Map();
  let id = 0;
  function schedule(queue, callback) {
    queue.set(++id, callback);
    return id;
  }
  const overrides = {
    requestAnimationFrame: (callback) => schedule(frames, callback),
    cancelAnimationFrame: (key) => frames.delete(key),
    setInterval: (callback) => schedule(intervals, callback),
    clearInterval: (key) => intervals.delete(key),
  };
  for (const [name, value] of Object.entries(overrides)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }

  const controller = new AbortController();
  const element = new EventTarget();
  element.closest = () => null;
  const travel = new ScrollTravel({
    element,
    signal: controller.signal,
    reducedMotion: true,
    length: 1000,
    onTargetChange: () => loop.wake(),
  });
  let ticks = 0;
  let lastDelta = 0;
  let soundUpdates = 0;
  const loop = createSceneFrameLoop(
    (delta) => {
      ticks++;
      lastDelta = delta;
      travel.update(delta);
      return !travel.restBeyond(0.96);
    },
    () => soundUpdates++,
    controller.signal,
  );
  const nextFrame = (now) => {
    assert.equal(frames.size, 1);
    const [[key, callback]] = frames;
    frames.delete(key);
    callback(now);
  };
  const input = (type, props) =>
    element.dispatchEvent(Object.assign(new Event(type), props));

  loop.setVisible(true);
  nextFrame(0);
  nextFrame(16);
  assert.equal(lastDelta, 0.016);
  travel.seek(1);
  nextFrame(32);
  assert.equal(frames.size, 0);
  assert.equal(intervals.size, 1);
  for (const callback of intervals.values()) callback();
  assert.equal(soundUpdates, 1);
  assert.equal(ticks, 3);

  loop.wake(); // The view was resized.
  nextFrame(7000);
  assert.equal(lastDelta, 0, "idle wall time must never advance physics");
  assert.equal(frames.size, 0);
  assert.equal(intervals.size, 1);

  input("touchstart", { touches: [{ clientY: 250 }] });
  input("touchmove", { touches: [{ clientY: 410 }] });
  assert.equal(frames.size, 0, "touch gestures leave the desktop scene idle");
  for (const move of [
    () => input("wheel", { deltaY: -300 }),
    () => input("keydown", { key: "Home" }),
    () => travel.seek(0), // Reorbit.
  ]) {
    move();
    assert.equal(intervals.size, 0);
    nextFrame(8000);
    assert.ok(travel.progress < 0.96);
    travel.seek(1);
    nextFrame(8020);
    assert.equal(frames.size, 0);
  }
  loop.setVisible(false);
  assert.equal(intervals.size, 0);
  travel.seek(0);
  assert.equal(frames.size, 0);
  loop.setVisible(true);
  nextFrame(12000);
  assert.equal(lastDelta, 0);
  controller.abort();
  assert.equal(frames.size, 0);
  loop.wake();
  assert.equal(frames.size, 0);
});
