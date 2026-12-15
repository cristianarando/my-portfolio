import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  extractExperienceYear,
  setupExperienceScroll,
} from "../src/scripts/experience-scroll.ts";

function withDomGlobals(dom, matchMediaFn, fn) {
  const originalGlobals = new Map();
  for (const key of [
    "window",
    "document",
    "location",
    "matchMedia",
    "requestAnimationFrame",
    "cancelAnimationFrame",
  ]) {
    originalGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  }

  Object.defineProperty(dom.window, "matchMedia", {
    configurable: true,
    value: matchMediaFn,
  });

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: dom.window,
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: dom.window.document,
  });
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: dom.window.location,
  });
  Object.defineProperty(globalThis, "matchMedia", {
    configurable: true,
    value: matchMediaFn,
  });
  Object.defineProperty(globalThis, "requestAnimationFrame", {
    configurable: true,
    value: (cb) => {
      cb(0);
      return 1;
    },
  });
  Object.defineProperty(globalThis, "cancelAnimationFrame", {
    configurable: true,
    value: () => {},
  });

  try {
    return fn();
  } finally {
    dom.window.close();
    for (const [key, descriptor] of originalGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

function buildExperienceDom(url = "https://example.test/en/") {
  return new JSDOM(
    `<!doctype html><html lang="en"><body>
      <section id="experience" data-experience-root>
        <div data-exp-timeline>
          <div data-exp-spine>
            <div data-exp-beam style="height: 12%"></div>
          </div>
          <div data-exp-year-reticle style="transform: translate3d(-50%, 30px, 0)">2025+</div>
          <ol>
            <li id="experience-independent-systems-engineer" data-exp-item="true" data-exp-side="left" data-exp-year="2025+">
              <div data-exp-card="true">Card 1</div>
              <button type="button" data-exp-node aria-current="step">1</button>
            </li>
            <li id="experience-dtic-fullstack-intern" data-exp-item="true" data-exp-side="right" data-exp-year="2024">
              <div data-exp-card="true">Card 2</div>
              <button type="button" data-exp-node aria-current="false">2</button>
            </li>
          </ol>
        </div>
      </section>
    </body></html>`,
    { url },
  );
}

test("extractExperienceYear formats compact locale-independent year ranges across all formats", () => {
  assert.equal(extractExperienceYear("February 2025 – Present"), "2025+");
  assert.equal(extractExperienceYear("Febrero 2025 – Presente"), "2025+");
  assert.equal(extractExperienceYear("Februar 2025 – Gegenwart"), "2025+");
  assert.equal(
    extractExperienceYear("Февраль 2025 – настоящее время"),
    "2025+",
  );
  assert.equal(extractExperienceYear("2025年2月 – 現在"), "2025+");
  assert.equal(extractExperienceYear("August 2024 – December 2024"), "2024");
  assert.equal(extractExperienceYear("2024年8月 – 2024年12月"), "2024");
  assert.equal(extractExperienceYear("March 2023 – January 2025"), "2023–25");
  assert.equal(extractExperienceYear("1999 – 2002"), "1999–2002");
  assert.equal(extractExperienceYear("Mid-2025"), "2025");
  assert.equal(extractExperienceYear("No year"), "");
});

test("setupExperienceScroll tracks active role, spine beam, year reticle, focus lens blur, and mobile reset", () => {
  const dom = buildExperienceDom();
  let desktopMatches = true;
  const matchMediaFn = (query) => {
    if (query === "(prefers-reduced-motion: reduce)") return { matches: false };
    if (query === "(min-width: 768px)") return { matches: desktopMatches };
    if (query === "(pointer: fine)") return { matches: true };
    return { matches: false };
  };

  withDomGlobals(dom, matchMediaFn, () => {
    Object.defineProperty(dom.window, "innerHeight", {
      configurable: true,
      value: 900,
    });

    const doc = dom.window.document;
    const root = doc.querySelector("[data-experience-root]");
    const timeline = doc.querySelector("[data-exp-timeline]");
    const spine = doc.querySelector("[data-exp-spine]");
    const beam = doc.querySelector("[data-exp-beam]");
    const reticle = doc.querySelector("[data-exp-year-reticle]");
    const items = [...doc.querySelectorAll("[data-exp-item]")];
    const cards = items.map((el) => el.querySelector("[data-exp-card]"));
    const nodes = items.map((el) => el.querySelector("[data-exp-node]"));

    let scrollOffset = 0;
    const rectFor = (top, height) => ({
      top,
      bottom: top + height,
      left: 0,
      right: 300,
      width: 300,
      height,
    });

    timeline.getBoundingClientRect = () => rectFor(100 - scrollOffset, 800);
    spine.getBoundingClientRect = () => rectFor(140 - scrollOffset, 680);
    cards[0].getBoundingClientRect = () => rectFor(180 - scrollOffset, 380);
    cards[1].getBoundingClientRect = () => rectFor(720 - scrollOffset, 380);
    nodes[0].getBoundingClientRect = () => rectFor(200 - scrollOffset, 32);
    nodes[1].getBoundingClientRect = () => rectFor(740 - scrollOffset, 32);

    const controller = new dom.window.AbortController();
    const cleanup = setupExperienceScroll(root, controller.signal);

    // Card 0 sits near vpCenter (432px) -> active = 0, sharp focus, year 2025+
    assert.equal(items[0].dataset.active, "true");
    assert.equal(items[1].dataset.active, "false");
    assert.equal(items[1].dataset.passed, "false");
    assert.equal(nodes[0].getAttribute("aria-current"), "step");
    assert.equal(nodes[1].getAttribute("aria-current"), "false");
    assert.equal(reticle.textContent, "2025+");
    assert.equal(cards[0].style.filter, "none");
    assert.match(cards[1].style.filter, /^blur\(/);
    assert.ok(Number(cards[1].style.opacity) >= 0.94);

    // Scroll down so Card 1 moves into center focus (~480px offset)
    scrollOffset = 480;
    dom.window.dispatchEvent(new dom.window.Event("scroll"));

    assert.equal(items[0].dataset.active, "false");
    assert.equal(items[0].dataset.passed, "true");
    assert.equal(items[1].dataset.active, "true");
    assert.equal(items[1].dataset.passed, "true");
    assert.equal(nodes[1].getAttribute("aria-current"), "step");
    assert.equal(reticle.textContent, "2024");
    assert.match(reticle.style.transform, /translate3d\(-50%, /);
    assert.ok(parseFloat(beam.style.height) > 50);
    assert.equal(cards[1].style.filter, "none");
    assert.match(cards[0].style.filter, /^blur\(/);

    // Switching to mobile viewport clears inline transform/opacity/filter
    desktopMatches = false;
    dom.window.dispatchEvent(new dom.window.Event("resize"));
    assert.equal(cards[0].style.transform, "");
    assert.equal(cards[0].style.filter, "");
    assert.equal(cards[1].style.opacity, "");

    cleanup();
    controller.abort();
  });
});

test("setupExperienceScroll respects prefers-reduced-motion, hash jumps, node clicks, and abort cleanup", () => {
  const dom = buildExperienceDom(
    "https://example.test/en/#experience-dtic-fullstack-intern",
  );
  const matchMediaFn = (query) => {
    if (query === "(prefers-reduced-motion: reduce)") return { matches: true };
    return { matches: true };
  };

  withDomGlobals(dom, matchMediaFn, () => {
    const doc = dom.window.document;
    const root = doc.querySelector("[data-experience-root]");
    const beam = doc.querySelector("[data-exp-beam]");
    const reticle = doc.querySelector("[data-exp-year-reticle]");
    const items = [...doc.querySelectorAll("[data-exp-item]")];
    const cards = items.map((el) => el.querySelector("[data-exp-card]"));
    const nodes = items.map((el) => el.querySelector("[data-exp-node]"));

    let scrolledTargets = [];
    for (const item of items) {
      item.scrollIntoView = (opts) => {
        scrolledTargets.push({ id: item.id, opts });
      };
    }

    const controller = new dom.window.AbortController();
    const cleanup = setupExperienceScroll(root, controller.signal);

    assert.equal(beam.style.height, "100%");
    assert.equal(items[1].dataset.active, "true");
    assert.equal(reticle.textContent, "2024");
    assert.equal(cards[0].style.filter, "");

    nodes[0].click();
    assert.equal(scrolledTargets.length, 1);
    assert.equal(
      scrolledTargets[0].id,
      "experience-independent-systems-engineer",
    );
    assert.equal(scrolledTargets[0].opts.behavior, "instant");

    dom.window.location.hash = "#experience-independent-systems-engineer";
    dom.window.dispatchEvent(new dom.window.Event("hashchange"));
    assert.equal(items[0].dataset.active, "true");
    assert.equal(reticle.textContent, "2025+");

    controller.abort();
    nodes[1].click();
    assert.equal(
      scrolledTargets.length,
      1,
      "aborted signal must detach node click listener",
    );
    cleanup();
  });
});
