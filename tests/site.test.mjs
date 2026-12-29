import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { withDomGlobals } from "./scroll-dom.mjs";
import { setupStatCounters } from "../src/scripts/stat-counters.ts";
import { setupCodeCopy } from "../src/scripts/code-copy.ts";
import { cycleTheme, setupPreferences } from "../src/scripts/preferences.ts";
import { THEMES, THEME_OPTIONS } from "../src/config/themes.ts";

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

const themeSource = readFileSync(
  new URL("../src/scripts/theme.js", import.meta.url),
  "utf8",
);
function withThemes({ dark = false, stored, blocked = false }, run) {
  const dom = new JSDOM(
    '<meta name="theme-color" data-scheme="light"><meta name="theme-color" data-scheme="dark">' +
      THEME_OPTIONS.map(
        ({ key }) => `<button data-set-theme="${key}"><svg></svg></button>`,
      ).join(""),
    {
      url: blocked ? "about:blank" : "https://example.test/",
      runScripts: "dangerously",
    },
  );
  const media = new dom.window.EventTarget();
  media.matches = dark;
  return withDomGlobals(
    dom,
    () => media,
    () => {
      if (stored) window.localStorage.setItem("theme", stored);
      const script = document.createElement("script");
      script.dataset.themes = THEMES.map(({ key }) => key).join(" ");
      script.textContent = themeSource;
      document.head.append(script);
      const controller = new window.AbortController();
      setupPreferences(controller.signal);
      const button = (key) =>
        document.querySelector(`[data-set-theme="${key}"]`);
      const check = (choice, effective) => {
        assert.equal(document.documentElement.dataset.theme, effective);
        assert.equal(document.documentElement.dataset.themePreference, choice);
        for (const tag of document.querySelectorAll(
          'meta[name="theme-color"]',
        )) {
          const scheme = effective === "light" ? "light" : "dark";
          assert.equal(
            tag.media,
            tag.dataset.scheme === scheme ? "all" : "not all",
          );
        }
        for (const { key } of THEME_OPTIONS) {
          assert.equal(
            button(key).getAttribute("aria-pressed"),
            String(key === choice),
          );
          assert.equal(
            button(key).querySelector("svg").classList.contains("invisible"),
            key !== choice,
          );
        }
      };
      const change = (matches) => {
        media.matches = matches;
        media.dispatchEvent(new window.Event("change"));
      };
      try {
        run({ check, change, button });
      } finally {
        controller.abort();
      }
    },
  );
}

test("first visit follows the browser and a manual override lasts until System is selected", () =>
  withThemes({ dark: true }, ({ check, change, button }) => {
    check("system", "business");
    change(false);
    check("system", "light");
    assert.equal(window.localStorage.getItem("theme"), null);
    button("light").click();
    change(true);
    check("light", "light");
    assert.equal(window.localStorage.getItem("theme"), "light");
    button("system").click();
    check("system", "business");
    assert.equal(window.localStorage.getItem("theme"), null);
    change(false);
    check("system", "light");
  }));

test("palette theme cycling keeps the header checkmark and pressed state in sync", () =>
  withThemes({ stored: "light", dark: true }, ({ check }) => {
    check("light", "light");
    for (const key of [
      "business",
      "sunset",
      "aurora",
      "cyberslate",
      "system",
    ]) {
      assert.equal(cycleTheme(), key);
      check(key, key === "system" ? "business" : key);
    }
  }));

test("invalid settings fall back to System and changes in other tabs are reflected", () =>
  withThemes({ stored: "unknown" }, ({ check, change }) => {
    check("system", "light");
    window.dispatchEvent(
      new window.StorageEvent("storage", { key: "theme", newValue: "aurora" }),
    );
    change(true);
    check("aurora", "aurora");
    window.dispatchEvent(new window.StorageEvent("storage", { key: "theme" }));
    check("system", "business");
  }));

test("theme selection survives Astro swaps even with blocked storage", () =>
  withThemes({ blocked: true, dark: true }, ({ check, change, button }) => {
    check("system", "business");
    button("sunset").click();
    delete document.documentElement.dataset.theme;
    delete document.documentElement.dataset.themePreference;
    document.dispatchEvent(new window.Event("astro:after-swap"));
    change(false);
    check("sunset", "sunset");
    button("system").click();
    check("system", "light");
  }));
