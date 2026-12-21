import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { withDomGlobals } from "./scroll-dom.mjs";
import { setupStatCounters } from "../src/scripts/stat-counters.ts";
import { setupCodeCopy } from "../src/scripts/code-copy.ts";
import { cycleTheme, setupPreferences } from "../src/scripts/preferences.ts";

function withPage(html, run) {
  const dom = new JSDOM(html);
  return withDomGlobals(
    dom,
    () => ({ matches: false }),
    () => run(new dom.window.AbortController()),
  );
}

test("counters preserve localized text and only cancel frames still in flight", () =>
  withPage(
    '<span class="stat-counter" data-target="100" data-suffix="%">100 %</span>',
    (controller) => {
      const original = Object.getOwnPropertyDescriptor(
        globalThis,
        "IntersectionObserver",
      );
      try {
        let reveal;
        let disconnected = false;
        globalThis.IntersectionObserver = window.IntersectionObserver = class {
          constructor(cb) {
            reveal = (target) => cb([{ target, isIntersecting: true }]);
          }
          observe() {}
          unobserve() {}
          disconnect() {
            disconnected = true;
          }
        };
        const frames = [];
        const cancelled = [];
        globalThis.requestAnimationFrame = (cb) => frames.push(cb) - 1;
        globalThis.cancelAnimationFrame = (id) => cancelled.push(id);
        const counter = document.querySelector(".stat-counter");
        setupStatCounters(controller.signal);
        reveal(counter);
        frames[0](0);
        assert.equal(counter.textContent, "0%");
        frames[1](performance.now() + 1500);
        assert.equal(counter.textContent, "100 %");
        controller.abort();
        assert.ok(disconnected);
        assert.deepEqual(cancelled, []);
      } finally {
        if (original)
          Object.defineProperty(globalThis, "IntersectionObserver", original);
        else delete globalThis.IntersectionObserver;
      }
    },
  ));

test("page swaps remove injected copy controls before a new setup", () =>
  withPage("<pre><code>text</code></pre>", (controller) => {
    setupCodeCopy(controller.signal);
    assert.equal(document.querySelectorAll(".copy-code-btn").length, 1);
    controller.abort();
    assert.equal(document.querySelectorAll(".copy-code-btn").length, 0);
    const next = new window.AbortController();
    setupCodeCopy(next.signal);
    assert.equal(document.querySelectorAll(".copy-code-btn").length, 1);
    next.abort();
  }));

test("palette theme cycling keeps the header checkmark and pressed state in sync", () =>
  withPage(
    '<button data-set-theme="light"><svg></svg></button><button data-set-theme="business"><svg></svg></button>',
    (controller) => {
      document.documentElement.dataset.theme = "light";
      setupPreferences(controller.signal);
      assert.equal(cycleTheme(), "business");
      const [light, dark] = document.querySelectorAll("button");
      assert.equal(light.getAttribute("aria-pressed"), "false");
      assert.ok(light.querySelector("svg").classList.contains("invisible"));
      assert.equal(dark.getAttribute("aria-pressed"), "true");
      assert.ok(!dark.querySelector("svg").classList.contains("invisible"));
      controller.abort();
    },
  ));
