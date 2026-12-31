import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { withDomGlobals } from "./scroll-dom.mjs";
import { trackViewport } from "../src/scripts/scroll-tracking.ts";
import { fragmentId } from "../src/scripts/page-lifecycle.ts";
import { initHeroCosmic } from "../src/scripts/hero-cosmic.ts";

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

test("the hero lantern stays under a stationary pointer until the hero scrolls past it", () =>
  withDomGlobals(
    new JSDOM('<section id="home"></section>'),
    () => ({ matches: true }),
    () => {
      const hero = document.getElementById("home");
      let top = 80;
      hero.getBoundingClientRect = () => new window.DOMRect(0, top, 1280, 700);
      const scrollTo = (offset) => {
        top = 80 - offset;
        window.dispatchEvent(new window.Event("scroll"));
      };
      initHeroCosmic();
      document.dispatchEvent(new window.Event("astro:page-load"));
      hero.dispatchEvent(
        new window.MouseEvent("mousemove", { clientX: 300, clientY: 500 }),
      );
      assert.equal(hero.style.getPropertyValue("--mouse-y"), "420px");
      scrollTo(180);
      assert.ok(hero.hasAttribute("data-lantern"));
      assert.equal(hero.style.getPropertyValue("--mouse-y"), "600px");
      scrollTo(300);
      assert.ok(!hero.hasAttribute("data-lantern"));
      scrollTo(0);
      assert.ok(!hero.hasAttribute("data-lantern"));
      document.dispatchEvent(new window.Event("astro:before-swap"));
    },
  ));

test("fragment IDs accept encoded text and malformed escapes without crashing", () => {
  assert.equal(fragmentId("#%E6%98%9F"), "星");
  assert.equal(fragmentId("#bad%"), "bad%");
  assert.equal(fragmentId(""), "");
});
