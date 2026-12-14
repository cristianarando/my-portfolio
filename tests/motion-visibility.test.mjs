import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { observeMotion } from "../src/scripts/motion-visibility.ts";

test("motion requires a visible page and element, and stops on teardown", (t) => {
  const { window } = new JSDOM("<video></video>", { pretendToBeVisual: true });
  t.after(() => window.close());
  const { document, Event } = window;
  const reduced = Object.assign(new window.EventTarget(), { matches: false });
  window.matchMedia = () => reduced;
  const controller = new window.AbortController();
  const video = document.querySelector("video");
  let intersect;
  let disconnected = false;
  window.IntersectionObserver = class {
    constructor(callback) {
      intersect = (visible) =>
        callback([
          {
            isIntersecting: visible,
            intersectionRatio: Number(visible),
          },
        ]);
    }
    observe(target) {
      assert.equal(target, video);
    }
    disconnect() {
      disconnected = true;
    }
  };

  const states = [];
  observeMotion(video, controller.signal, (active) => states.push(active));
  assert.deepEqual(states, [false]);
  intersect(true);
  intersect(true);
  intersect(false);
  reduced.matches = true;
  reduced.dispatchEvent(new Event("change"));
  intersect(true);
  assert.deepEqual(states, [false, true, false]);
  reduced.matches = false;
  reduced.dispatchEvent(new Event("change"));
  window.dispatchEvent(new Event("pagehide"));
  window.dispatchEvent(new Event("pageshow"));
  controller.abort();
  window.dispatchEvent(new Event("pageshow"));
  assert.deepEqual(states, [false, true, false, true, false, true, false]);
  assert.ok(disconnected);
});
