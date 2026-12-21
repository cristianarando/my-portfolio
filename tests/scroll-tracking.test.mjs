import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { withDomGlobals } from "./scroll-dom.mjs";
import { trackViewport } from "../src/scripts/scroll-tracking.ts";
import { fragmentId } from "../src/scripts/page-lifecycle.ts";

test("scroll and resize share one pending frame, including frame zero, and abort cancels the next", () =>
  withDomGlobals(
    new JSDOM(),
    () => ({ matches: false }),
    () => {
      const controller = new window.AbortController();
      const frames = [];
      const cancelled = [];
      globalThis.requestAnimationFrame = (cb) => frames.push(cb) - 1;
      globalThis.cancelAnimationFrame = (id) => cancelled.push(id);
      let count = 0;
      trackViewport(controller.signal, () => count++);
      const fire = (type) => window.dispatchEvent(new window.Event(type));
      fire("scroll");
      fire("resize");
      assert.equal(frames.length, 1);
      frames[0]();
      fire("scroll");
      controller.abort();
      fire("resize");
      assert.equal(frames.length, 2);
      assert.deepEqual(cancelled, [1]);
      frames[1]();
      assert.equal(count, 1);
    },
  ));

test("fragment IDs accept encoded text and malformed escapes without crashing", () => {
  assert.equal(fragmentId("#%E6%98%9F"), "星");
  assert.equal(fragmentId("#bad%"), "bad%");
  assert.equal(fragmentId(""), "");
});
