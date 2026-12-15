import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { setupSkillsScroll } from "../src/scripts/skills-scroll.ts";

async function withDomGlobals(dom, matchMediaFn, fn) {
  const originalGlobals = new Map();
  for (const key of [
    "window",
    "document",
    "location",
    "matchMedia",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "MutationObserver",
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
  Object.defineProperty(globalThis, "MutationObserver", {
    configurable: true,
    value: dom.window.MutationObserver,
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
    return await fn();
  } finally {
    dom.window.close();
    for (const [key, descriptor] of originalGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

function buildSkillsDom(url = "https://example.test/en/") {
  return new JSDOM(
    `<!doctype html><html lang="en"><body>
      <section id="skills">
        <div id="skills-grid-panel" data-skills-panel="grid">
          <aside data-skills-rail-aside>
            <svg data-skills-radar-svg="languages" data-active="true"></svg>
            <svg data-skills-radar-svg="backend" data-active="false"></svg>
            <svg data-skills-radar-svg="databases" data-active="false"></svg>
            <span data-skills-radar-latin>✦ CYGNUS</span>
            <span data-skills-radar-alpha>★ Deneb</span>
            <nav data-skills-rail>
              <div data-skills-rail-beam style="height: 33%"></div>
              <button type="button" data-skills-rail-btn="languages" data-active="true" data-passed="true" aria-current="step">Languages</button>
              <button type="button" data-skills-rail-btn="backend" data-active="false" data-passed="false" aria-current="false">Backend</button>
              <button type="button" data-skills-rail-btn="databases" data-active="false" data-passed="false" aria-current="false">Databases</button>
            </nav>
          </aside>

          <div>
            <section id="skills-languages" data-skills-sector="languages" data-skills-latin="CYGNUS" data-skills-alpha="Deneb" data-active="true">Languages</section>
            <section id="skills-backend" data-skills-sector="backend" data-skills-latin="URSA MAJOR" data-skills-alpha="Dubhe &amp; Merak" data-active="false">Backend</section>
            <section id="skills-databases" data-skills-sector="databases" data-skills-latin="CASSIOPEIA" data-skills-alpha="Schedar" data-active="false">Databases</section>
          </div>
        </div>
      </section>
    </body></html>`,
    { url },
  );
}

test("setupSkillsScroll tracks the radar, rail, responsive blur and panel visibility", async () => {
  const dom = buildSkillsDom();
  let wideLayout = true;
  let shortTouchScreen = false;
  let reducedMotion = false;
  let desktopWidthMatches = true;
  let finePointerMatches = true;
  const matchMediaFn = (query) => {
    if (query === "(prefers-reduced-motion: reduce)")
      return { matches: reducedMotion };
    if (query === "(min-width: 560px)") return { matches: wideLayout };
    if (query === "(pointer: coarse) and (max-height: 520px)")
      return { matches: shortTouchScreen };
    if (query === "(min-width: 1024px)")
      return { matches: desktopWidthMatches };
    if (query === "(hover: hover) and (pointer: fine)")
      return { matches: finePointerMatches };
    return { matches: false };
  };

  await withDomGlobals(dom, matchMediaFn, async () => {
    Object.defineProperty(dom.window, "innerHeight", {
      configurable: true,
      value: 900,
    });

    const doc = dom.window.document;
    const panel = doc.querySelector("[data-skills-panel='grid']");
    const sectors = [...doc.querySelectorAll("[data-skills-sector]")];
    const railBtns = [...doc.querySelectorAll("[data-skills-rail-btn]")];
    const svgs = [...doc.querySelectorAll("[data-skills-radar-svg]")];
    const beam = doc.querySelector("[data-skills-rail-beam]");
    const latin = doc.querySelector("[data-skills-radar-latin]");
    const alpha = doc.querySelector("[data-skills-radar-alpha]");

    let scrollOffset = 0;
    const rectFor = (top, height) => ({
      top,
      bottom: top + height,
      left: 0,
      right: 400,
      width: 400,
      height,
    });

    sectors[0].getBoundingClientRect = () => rectFor(350 - scrollOffset, 120);
    sectors[1].getBoundingClientRect = () => rectFor(760 - scrollOffset, 120);
    sectors[2].getBoundingClientRect = () => rectFor(1120 - scrollOffset, 120);

    const controller = new dom.window.AbortController();
    const cleanup = setupSkillsScroll(panel, controller.signal);

    // 1. Initial focus on 'languages' near vpCenter (432px)
    assert.equal(sectors[0].dataset.active, "true");
    assert.equal(sectors[1].dataset.active, "false");
    assert.equal(railBtns[0].getAttribute("aria-current"), "step");
    assert.equal(svgs[0].getAttribute("data-active"), "true");
    assert.equal(svgs[1].getAttribute("data-active"), "false");
    assert.equal(latin.textContent, "✦ CYGNUS");
    assert.equal(alpha.textContent, "★ Deneb");
    assert.equal(sectors[0].style.filter, "none");
    assert.match(sectors[2].style.filter, /^blur\(/);
    assert.ok(Number(sectors[2].style.opacity) >= 0.9);

    // Selecting a category marks it immediately, then scrolls to its focal point.
    Object.defineProperty(doc, "onscrollend", {
      configurable: true,
      value: null,
    });
    const scrollCalls = [];
    Object.defineProperty(dom.window, "scrollY", {
      configurable: true,
      value: 1000,
    });
    Object.defineProperty(dom.window, "scrollTo", {
      configurable: true,
      value: (opts) => scrollCalls.push(opts),
    });
    railBtns[1].click();
    assert.equal(scrollCalls.length, 1);
    assert.equal(scrollCalls[0].top, 1000 + (760 + 60 - 900 * 0.48));

    assert.equal(railBtns[1].getAttribute("aria-current"), "step");
    dom.window.dispatchEvent(new dom.window.Event("scroll"));
    assert.equal(svgs[1].getAttribute("data-active"), "true");

    // 2. Scroll down so 'backend' enters focal band
    scrollOffset = 410;
    dom.window.dispatchEvent(new dom.window.Event("scroll"));
    doc.dispatchEvent(new dom.window.Event("scrollend"));

    assert.equal(sectors[0].dataset.active, "false");
    assert.equal(railBtns[0].dataset.passed, "true");
    assert.equal(sectors[1].dataset.active, "true");
    assert.equal(railBtns[1].getAttribute("aria-current"), "step");
    assert.equal(svgs[0].getAttribute("data-active"), "false");
    assert.equal(svgs[1].getAttribute("data-active"), "true");
    assert.equal(latin.textContent, "✦ URSA MAJOR");
    assert.equal(alpha.textContent, "★ Dubhe & Merak");
    assert.ok(parseFloat(beam.style.height) > 60);
    assert.equal(sectors[1].style.filter, "none");
    assert.match(sectors[0].style.filter, /^blur\(/);

    // 3. Switching to Topology (panel.hidden = true) pauses scroll updates
    panel.hidden = true;
    scrollOffset = 770;
    dom.window.dispatchEvent(new dom.window.Event("scroll"));
    assert.equal(
      sectors[1].dataset.active,
      "true",
      "scroll while panel is hidden must not change active sector",
    );

    // 4. Switching back to Grid (panel.hidden = false) refreshes via MutationObserver
    panel.hidden = false;
    await Promise.resolve();
    assert.equal(sectors[2].dataset.active, "true");
    assert.equal(svgs[2].getAttribute("data-active"), "true");
    assert.equal(latin.textContent, "✦ CASSIOPEIA");
    assert.equal(alpha.textContent, "★ Schedar");

    // 5. Resizing to tablet (560px–1023px / touch) uses gentler blur & high legibility
    desktopWidthMatches = false;
    finePointerMatches = false;
    dom.window.dispatchEvent(new dom.window.Event("resize"));
    const tabletBlur = parseFloat(
      sectors[0].style.filter.replace(/[^0-9.]/g, "") || "0",
    );
    assert.ok(
      tabletBlur > 0 && tabletBlur <= 0.65,
      `expected tablet blur <= 0.65px, got ${tabletBlur}`,
    );
    assert.ok(
      Number(sectors[0].style.opacity) >= 0.94,
      "tablet focus keeps the constellation label legible",
    );

    // 6. Phones blur the edges without fading or scaling the text.
    wideLayout = false;
    dom.window.dispatchEvent(new dom.window.Event("resize"));
    assert.equal(sectors[0].style.transform, "");
    assert.equal(sectors[0].style.opacity, "");
    assert.equal(parseFloat(sectors[0].style.filter.slice(5)), 1.5);
    assert.equal(sectors[2].style.filter, "none");

    // Rotating the phone and scrolling should move the sharp region.
    wideLayout = true;
    shortTouchScreen = true;
    scrollOffset = 410;
    dom.window.dispatchEvent(new dom.window.Event("resize"));
    assert.equal(sectors[1].style.filter, "none");
    assert.match(sectors[2].style.filter, /^blur\(/);
    assert.equal(sectors[2].style.transform, "");
    railBtns[0].click();
    dom.window.dispatchEvent(new dom.window.Event("scroll"));
    assert.equal(sectors[0].style.filter, "none");

    reducedMotion = true;
    dom.window.dispatchEvent(new dom.window.Event("scroll"));
    assert.ok(sectors.every((sector) => sector.style.filter === ""));

    cleanup();
    controller.abort();
  });
});

test("reduced motion keeps the radar and rail in sync after taps, manual scroll and hash jumps", async () => {
  const dom = buildSkillsDom("https://example.test/en/#skills-databases");
  const matchMediaFn = (query) => {
    if (query === "(prefers-reduced-motion: reduce)") return { matches: true };
    return { matches: true };
  };

  await withDomGlobals(dom, matchMediaFn, async () => {
    const doc = dom.window.document;
    const panel = doc.querySelector("[data-skills-panel='grid']");
    const sectors = [...doc.querySelectorAll("[data-skills-sector]")];
    const railBtns = [...doc.querySelectorAll("[data-skills-rail-btn]")];
    const svgs = [...doc.querySelectorAll("[data-skills-radar-svg]")];
    const beam = doc.querySelector("[data-skills-rail-beam]");
    const latin = doc.querySelector("[data-skills-radar-latin]");
    const alpha = doc.querySelector("[data-skills-radar-alpha]");

    const scrolledTargets = [];
    for (const sector of sectors) {
      sector.scrollIntoView = (opts) => {
        scrolledTargets.push({ id: sector.id, opts });
      };
    }

    const controller = new dom.window.AbortController();
    const cleanup = setupSkillsScroll(panel, controller.signal);

    assert.equal(beam.style.height, "100%");
    assert.equal(sectors[2].dataset.active, "true");
    assert.equal(svgs[2].getAttribute("data-active"), "true");
    assert.equal(svgs[0].getAttribute("data-active"), "false");
    assert.equal(latin.textContent, "✦ CASSIOPEIA");
    assert.equal(alpha.textContent, "★ Schedar");
    assert.equal(sectors[0].style.filter, "");

    railBtns[0].click();
    assert.equal(railBtns[0].getAttribute("aria-current"), "step");
    assert.equal(svgs[0].getAttribute("data-active"), "true");
    assert.equal(latin.textContent, "✦ CYGNUS");
    assert.equal(beam.style.height, "33.3%");
    railBtns[1].click();
    assert.equal(railBtns[1].getAttribute("aria-current"), "step");
    assert.equal(alpha.textContent, "★ Dubhe & Merak");
    assert.equal(scrolledTargets.length, 2);
    assert.equal(scrolledTargets[0].id, "skills-languages");
    assert.equal(scrolledTargets[0].opts.behavior, "instant");
    assert.equal(scrolledTargets[1].id, "skills-backend");

    sectors[2].getBoundingClientRect = () => ({
      top: dom.window.innerHeight * 0.48 - 20,
      height: 40,
    });
    dom.window.dispatchEvent(new dom.window.Event("scroll"));
    assert.equal(railBtns[2].getAttribute("aria-current"), "step");
    assert.equal(latin.textContent, "✦ CASSIOPEIA");
    assert.equal(sectors[2].style.filter, "");

    dom.window.location.hash = "#skills-backend";
    dom.window.dispatchEvent(new dom.window.Event("hashchange"));
    assert.equal(sectors[1].dataset.active, "true");
    assert.equal(latin.textContent, "✦ URSA MAJOR");

    controller.abort();
    railBtns[2].click();
    assert.equal(
      scrolledTargets.length,
      2,
      "aborted signal must detach click listener",
    );
    cleanup();
  });
});
