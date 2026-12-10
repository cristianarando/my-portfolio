import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { setupProjectComparator } from "../src/scripts/project-comparator.ts";
import { projectCatalog } from "../src/data/projects.ts";
import { projectCopy as enProjectCopy } from "../src/i18n/locales/en/projects.ts";
import { getAllProjectTelemetry } from "../src/data/project-telemetry.ts";

function buildComparatorFixture() {
  const telemetryMap = getAllProjectTelemetry("en");
  const entries = projectCatalog.map((project) => ({
    id: project.id,
    title: enProjectCopy[project.id].title,
    categoryLabel: project.category,
    href: `/en/projects/${project.id}/`,
    axes: telemetryMap[project.id].axes,
  }));
  const defaultA = entries.find((e) => e.id === "onelink-saas") ?? entries[0];
  const defaultB =
    entries.find((e) => e.id === "reservation-microsystem") ?? entries[1];

  const html = `<!doctype html><html lang="en"><body>
    <section data-project-comparator>
      <button type="button" data-compare-toggle aria-expanded="false" aria-controls="project-comparator-panel">Compare</button>
      <div id="project-comparator-panel" data-compare-panel hidden>
        <button type="button" data-compare-preset="kerr-spacetime-workstation,crowdsafe-physics" aria-pressed="false">Physics Preset</button>
        <button type="button" data-compare-swap>Swap</button>
        <select data-compare-select="a">
          ${entries.map((e) => `<option value="${e.id}" ${e.id === defaultA.id ? "selected" : ""}>${e.title}</option>`).join("")}
        </select>
        <select data-compare-select="b">
          ${entries.map((e) => `<option value="${e.id}" ${e.id === defaultB.id ? "selected" : ""}>${e.title}</option>`).join("")}
        </select>
        <span data-compare-category="a"></span>
        <p data-compare-title="a"></p>
        <a data-compare-link="a" href="#">Case Study</a>
        <span data-compare-category="b"></span>
        <p data-compare-title="b"></p>
        <a data-compare-link="b" href="#">Case Study</a>
        <div data-compare-cell="a:persistence"></div>
        <span data-compare-mobile-label="a"></span>
        <div data-compare-cell="b:persistence"></div>
        <span data-compare-mobile-label="b"></span>
        <div data-compare-cell="a:concurrency"></div>
        <div data-compare-cell="b:concurrency"></div>
        <div data-compare-cell="a:realtime"></div>
        <div data-compare-cell="b:realtime"></div>
        <div data-compare-cell="a:security"></div>
        <div data-compare-cell="b:security"></div>
        <div data-compare-cell="a:footprint"></div>
        <div data-compare-cell="b:footprint"></div>
        <div data-compare-cell="a:coreTradeoff"></div>
        <div data-compare-cell="b:coreTradeoff"></div>
      </div>
    </section>
  </body></html>`;

  const dom = new JSDOM(html, { url: "https://example.test/en/projects/" });
  const root = dom.window.document.querySelector("[data-project-comparator]");
  root.dataset.comparatorData = JSON.stringify(entries);
  return { dom, root, telemetryMap };
}

test("projectComparator starts collapsed, toggles panel, updates 6 axes on selection, and swaps systems cleanly", () => {
  const { dom, root, telemetryMap } = buildComparatorFixture();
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
  const $ = (selector) => root.querySelector(selector);

  try {
    setupProjectComparator(root, controller.signal);

    const toggle = $("[data-compare-toggle]");
    const panel = $("[data-compare-panel]");
    const selectA = $('[data-compare-select="a"]');
    const selectB = $('[data-compare-select="b"]');

    assert.equal(panel.hidden, true);
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
    assert.equal(
      $('[data-compare-cell="a:persistence"]').textContent,
      telemetryMap["onelink-saas"].axes.persistence,
    );
    assert.equal(
      $('[data-compare-cell="b:concurrency"]').textContent,
      telemetryMap["reservation-microsystem"].axes.concurrency,
    );

    // Expand panel
    toggle.click();
    assert.equal(panel.hidden, false);
    assert.equal(toggle.getAttribute("aria-expanded"), "true");

    // Select my-portfolio vs kerr-spacetime-workstation
    selectA.value = "my-portfolio";
    selectA.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    selectB.value = "kerr-spacetime-workstation";
    selectB.dispatchEvent(new dom.window.Event("change", { bubbles: true }));

    assert.equal(
      $('[data-compare-link="a"]').getAttribute("href"),
      "/en/projects/my-portfolio/",
    );
    assert.equal(
      $('[data-compare-cell="a:security"]').textContent,
      telemetryMap["my-portfolio"].axes.security,
    );
    assert.equal(
      $('[data-compare-cell="b:realtime"]').textContent,
      telemetryMap["kerr-spacetime-workstation"].axes.realtime,
    );

    // Swap button exchanges A and B cleanly (including mobile badges)
    $("[data-compare-swap]").click();
    assert.equal(selectA.value, "kerr-spacetime-workstation");
    assert.equal(selectB.value, "my-portfolio");
    assert.equal(
      $('[data-compare-mobile-label="a"]').textContent,
      enProjectCopy["kerr-spacetime-workstation"].title.split(" - ")[0].trim(),
    );
    assert.equal(
      $('[data-compare-link="a"]').getAttribute("href"),
      "/en/projects/kerr-spacetime-workstation/",
    );
    assert.equal(
      $('[data-compare-cell="b:footprint"]').textContent,
      telemetryMap["my-portfolio"].axes.footprint,
    );

    // Preset button switches both selectors at once
    $("[data-compare-preset]").click();
    assert.equal(selectA.value, "kerr-spacetime-workstation");
    assert.equal(selectB.value, "crowdsafe-physics");
    assert.equal(
      $("[data-compare-preset]").getAttribute("aria-pressed"),
      "true",
    );

    // Collapse panel
    toggle.click();
    assert.equal(panel.hidden, true);
    assert.equal(toggle.getAttribute("aria-expanded"), "false");
  } finally {
    controller.abort();
    dom.window.close();
    for (const [key, descriptor] of originalGlobals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
