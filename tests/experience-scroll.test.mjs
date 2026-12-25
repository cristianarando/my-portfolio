import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import {
  extractExperienceYear,
  experienceYear,
  setupExperienceScroll,
} from "../src/scripts/experience-scroll.ts";

import { withDomGlobals } from "./scroll-dom.mjs";

const currentMarker = `${new Date().getFullYear()}+`;
const previousMarker = `${new Date().getFullYear() - 1}+`;

function buildExperienceDom(url = "https://example.test/en/") {
  return new JSDOM(
    `<!doctype html><html lang="en"><body>
      <section id="experience" data-experience-root>
        <div data-exp-timeline>
          <div data-exp-spine>
            <div data-exp-beam style="height: 12%"></div>
          </div>
          <div data-exp-year-reticle style="transform: translate3d(-50%, 30px, 0)">${previousMarker}</div>
          <ol>
            <li id="experience-independent-systems-engineer" data-exp-item="true" data-exp-side="left" data-exp-year="${previousMarker}">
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

test("experience markers show the latest year in each locale", () => {
  assert.equal(extractExperienceYear("February 2025 – Present"), currentMarker);
  assert.equal(extractExperienceYear("Febrero 2025 – Presente"), currentMarker);
  assert.equal(
    extractExperienceYear("Februar 2025 – Gegenwart"),
    currentMarker,
  );
  assert.equal(
    extractExperienceYear("Февраль 2025 – настоящее время"),
    currentMarker,
  );
  assert.equal(extractExperienceYear("2025年2月 – 現在"), currentMarker);
  assert.equal(extractExperienceYear("August 2024 – December 2024"), "2024");
  assert.equal(extractExperienceYear("2024年8月 – 2024年12月"), "2024");
  assert.equal(extractExperienceYear("March 2023 – January 2025"), "2025");
  assert.equal(extractExperienceYear("1999 – 2002"), "2002");
  assert.equal(extractExperienceYear("Mid-2025"), "2025");
  assert.equal(extractExperienceYear("No year"), "");
});

test("setupExperienceScroll tracks active role, spine beam, and year reticle without fading or blurring text", () => {
  const dom = buildExperienceDom();
  let desktopMatches = true;
  const matchMediaFn = (query) => {
    if (query === "(prefers-reduced-motion: reduce)") return { matches: false };
    if (query === "(min-width: 768px)") return { matches: desktopMatches };
    if (query === "(pointer: fine)") return { matches: true };
    return { matches: false };
  };

  return withDomGlobals(dom, matchMediaFn, () => {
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

    // Card 0 sits near vpCenter (432px) -> active = 0, sharp focus, current year
    assert.equal(items[0].dataset.active, "true");
    assert.equal(items[1].dataset.active, "false");
    assert.equal(items[1].dataset.passed, "false");
    assert.equal(nodes[0].getAttribute("aria-current"), "step");
    assert.equal(nodes[1].getAttribute("aria-current"), "false");
    assert.equal(items[0].dataset.expYear, currentMarker);
    assert.equal(reticle.textContent, currentMarker);
    const assertStableText = () => {
      for (const card of cards) {
        assert.equal(card.style.filter, "");
        assert.equal(card.style.opacity, "");
        assert.equal(card.style.transform, "");
      }
    };
    assertStableText();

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
    assertStableText();

    desktopMatches = false;
    dom.window.dispatchEvent(new dom.window.Event("resize"));
    assertStableText();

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

  return withDomGlobals(dom, matchMediaFn, () => {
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
    assert.equal(reticle.textContent, currentMarker);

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

test("each localised timeline agrees with the structured employment dates", async () => {
  for (const lang of ["en", "es", "de", "ja", "ru"]) {
    const { experience } = await import(
      `../src/i18n/locales/${lang}/experience.ts`
    );
    const expected = [currentMarker, "2026", "2024"];
    assert.deepEqual(
      experience.map((item) => experienceYear(item.id)),
      expected,
      lang,
    );
    assert.deepEqual(
      experience.map((item) => extractExperienceYear(item.date)),
      expected,
      lang,
    );
    assert.equal(experience[0].id, "independent-systems-engineer");
    assert.match(experience[0].date, /2025/);
    assert.equal(experience[0].location, undefined);
    assert.equal(experience[1].id, "qhanasoft");
    assert.ok(experience[1].location);
  }
});
