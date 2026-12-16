import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  isUiSoundEnabled,
  playUiTick,
  scrambleElement,
  setUiSoundEnabled,
  toggleUiSound,
} from "../src/scripts/ui-effects.ts";

test("scrambleElement assigns finalText synchronously, honors reduced motion, and cleans up on abort", () => {
  const dom = new JSDOM(
    `<!doctype html><html><body><span></span></body></html>`,
    {
      url: "https://example.test/en/",
    },
  );
  const el = dom.window.document.querySelector("span");
  const originalGlobals = new Map();

  for (const key of ["window", "document", "matchMedia"]) {
    originalGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value:
        key === "matchMedia" ? () => ({ matches: false }) : dom.window[key],
    });
  }

  const controller = new dom.window.AbortController();
  try {
    scrambleElement(el, "RK4 · L2_OUTER", controller.signal);
    assert.equal(
      el.textContent,
      "RK4 · L2_OUTER",
      "finalText must be synchronously visible immediately",
    );

    // A compact selection can arrive while the previous desktop readout
    // is still decoding. Its timer must never restore the old selection.
    scrambleElement(el, "RK4 · L4_TROJAN", controller.signal, false);
    controller.abort();
    assert.equal(el.textContent, "RK4 · L4_TROJAN");

    Object.defineProperty(globalThis, "matchMedia", {
      configurable: true,
      value: () => ({ matches: true }),
    });
    scrambleElement(el, "Sub-ms Lookup");
    assert.equal(el.textContent, "Sub-ms Lookup");
  } finally {
    controller.abort();
    dom.window.close();
    for (const [key, descriptor] of originalGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

test("toggleUiSound defaults to on (Deep Space Sonar) and survives throwing storage cleanly", () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const map = new Map();
  const mockStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
  };

  try {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: mockStorage,
        matchMedia: () => ({ matches: false }),
      },
    });
    assert.equal(isUiSoundEnabled(), true);
    assert.equal(toggleUiSound(), false);
    assert.equal(isUiSoundEnabled(), false);
    assert.equal(toggleUiSound(), true);
    assert.equal(isUiSoundEnabled(), true);
    setUiSoundEnabled(false);
    assert.equal(isUiSoundEnabled(), false);
    setUiSoundEnabled(true);
    assert.equal(isUiSoundEnabled(), true);

    // Throwing storage must never crash callers or playUiTick
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        get localStorage() {
          throw new Error("Blocked storage");
        },
        matchMedia: () => ({ matches: false }),
      },
    });
    assert.equal(isUiSoundEnabled(), true);
    assert.equal(toggleUiSound(), false);
    assert.equal(toggleUiSound(), true);
    assert.doesNotThrow(() => playUiTick("tick"));
    assert.doesNotThrow(() => playUiTick("toggle-off", { force: true }));
    assert.doesNotThrow(() => playUiTick("receive", { onlyIfUnlocked: true }));
  } finally {
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      delete globalThis.window;
    }
  }
});
