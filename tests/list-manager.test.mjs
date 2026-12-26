import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { initListManager } from "../src/scripts/list-manager.ts";

test("filters, views, pagination, DOM order and cleanup work together", async () => {
  const dom = new JSDOM(
    `<!doctype html><html lang="en"><body>
    <input id="search"><select id="sort"><option value="date-desc">Newest</option><option value="date-asc">Oldest</option></select>
    <button class="filter" data-tag="all">All</button><button class="filter" data-tag="penetration testing">Penetration testing</button>
    <button id="grid">Grid</button><button id="list">List</button>
    <select id="date-range"><option value="all">All</option><option value="custom">Custom</option></select>
    <div id="custom-dates" class="hidden"><input id="start-date" type="date"><input id="end-date" type="date"></div>
    <p id="date-error" class="hidden">Invalid date range</p>
    <div id="cards" class="custom-container-class">
      <article class="card custom-card-class" data-name="oldest" data-date="2025-01-01" data-tags='["penetration testing"]'></article>
      <article class="card" data-name="middle" data-date="2025-02-01" data-tags='["web"]'></article>
      <article class="card" data-name="newest" data-date="2025-03-01" data-tags='["penetration testing"]'></article>
    </div><div id="empty" class="hidden">No results</div><nav id="pages"></nav><p id="list-status"></p>
  </body></html>`,
    { url: "https://example.test/en/blog/?q=oldest" },
  );
  const { window } = dom;
  const original = new Map();
  for (const key of [
    "window",
    "document",
    "location",
    "history",
    "matchMedia",
  ]) {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: key === "matchMedia" ? () => ({ matches: true }) : window[key],
    });
  }
  window.HTMLElement.prototype.scrollIntoView = () => {};
  const controller = new window.AbortController();
  const config = {
    containerId: "cards",
    cardSelector: ".card",
    searchInputId: "search",
    sortSelectId: "sort",
    filterBtnSelector: ".filter",
    filterAttr: "data-tags",
    gridBtnId: "grid",
    listBtnId: "list",
    noResultsId: "empty",
    paginationId: "pages",
    itemsPerPage: 1,
    figureSelector: "figure",
    bodySelector: ".body",
    footerSelector: "footer",
    dateRangeSelectId: "date-range",
    customDateContainerId: "custom-dates",
    startDateInputId: "start-date",
    endDateInputId: "end-date",
    dateErrorId: "date-error",
  };
  for (const view of ["grid", "list"])
    for (const part of ["Container", "Card", "Figure", "Body", "Footer"])
      config[`${view}${part}Class`] = part === "Card" ? `card ${view}` : view;
  const $ = (selector) => window.document.querySelector(selector);
  const visible = () =>
    [...window.document.querySelectorAll(".card")]
      .filter((card) => !card.hidden)
      .map((card) => card.dataset.name);
  try {
    initListManager(config, controller.signal);
    assert.equal($("#search").value, "oldest", "URL query initializes search");
    assert.deepEqual(visible(), ["oldest"]);
    $("#list").click();
    assert.ok(
      $("#cards").classList.contains("custom-container-class"),
      "view toggle preserves custom container classes",
    );
    assert.ok(
      $(".card[data-name='oldest']").classList.contains("custom-card-class"),
      "view toggle preserves custom card classes",
    );
    assert.deepEqual(
      visible(),
      ["oldest"],
      "changing view preserves visibility",
    );
    $("#search").value = "";
    $("#search").dispatchEvent(new window.Event("input"));
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.equal(window.location.search, "");
    assert.deepEqual(visible(), ["newest"]);
    assert.ok($("#pages button").disabled);
    $("[data-tag='penetration testing']").click();
    assert.deepEqual(visible(), ["newest"]);
    assert.equal(
      $("[data-tag='penetration testing']").getAttribute("aria-pressed"),
      "true",
    );
    $("#pages [aria-label='Page 2']").focus();
    $("#pages [aria-label='Page 2']").click();
    assert.deepEqual(visible(), ["oldest"]);
    assert.equal(
      window.document.activeElement.getAttribute("aria-current"),
      "page",
    );
    $("#grid").click();
    assert.deepEqual(
      visible(),
      ["oldest"],
      "page selection survives layout changes",
    );
    $("#sort").value = "date-asc";
    $("#sort").dispatchEvent(new window.Event("change"));
    assert.deepEqual(visible(), ["oldest"]);
    assert.equal(
      $("#cards").querySelector(".card:not([hidden])").dataset.name,
      "oldest",
    );
    assert.ok(
      window.location.search.includes("sort=date-asc") &&
        window.location.search.includes("filter=penetration+testing"),
      "filter and sort state persist in URL search params",
    );
    $("#date-range").value = "custom";
    $("#date-range").dispatchEvent(new window.Event("change"));
    $("#start-date").value = "2026-10-25";
    $("#start-date").dispatchEvent(new window.Event("input"));
    $("#end-date").value = "2026-10-31";
    $("#end-date").dispatchEvent(new window.Event("input"));
    assert.match(
      window.location.search,
      /range=custom&from=2026-10-25&to=2026-10-31/,
    );
    $("#end-date").value = "2026-10-20";
    $("#end-date").dispatchEvent(new window.Event("input"));
    assert.equal(
      $("#start-date").getAttribute("aria-invalid"),
      "true",
      "inverted custom date range marks inputs aria-invalid",
    );
    assert.ok(
      !$("#date-error").classList.contains("hidden"),
      "inverted custom date range displays error message",
    );
    $("#date-range").value = "all";
    $("#date-range").dispatchEvent(new window.Event("change"));
    assert.doesNotMatch(window.location.search, /range=|from=|to=/);
    $("#search").value = "missing";
    $("#search").dispatchEvent(new window.Event("input"));
    controller.abort();
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.deepEqual(
      visible(),
      ["oldest"],
      "navigation cancels pending search",
    );
    window.history.replaceState(
      null,
      "",
      "?range=custom&from=2025-02-01&to=2025-02-28",
    );
    const restored = new window.AbortController();
    initListManager(config, restored.signal);
    assert.deepEqual(visible(), ["middle"]);
    assert.equal($("#date-range").value, "custom");
    assert.ok($("#custom-dates").classList.contains("flex"));
    restored.abort();
    window.history.replaceState(
      null,
      "",
      "?range=custom&from=2025-02-30&to=invalid",
    );
    const invalid = new window.AbortController();
    initListManager(config, invalid.signal);
    assert.equal($("#start-date").value, "");
    assert.equal($("#end-date").value, "");
    invalid.abort();
  } finally {
    controller.abort();
    dom.window.close();
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});

test("list manager triggers FLIP Web Animations on visible cards when motion is enabled", () => {
  const dom = new JSDOM(
    `<!doctype html><html lang="en"><body>
    <input id="search"><select id="sort"><option value="date-desc">Newest</option><option value="date-asc">Oldest</option></select>
    <button class="filter" data-tag="all">All</button><button class="filter" data-tag="ai">AI</button>
    <button id="grid">Grid</button><button id="list">List</button>
    <div id="cards" class="grid">
      <article class="card" data-name="alpha" data-date="2025-01-01" data-tags='["ai"]'></article>
      <article class="card" data-name="beta" data-date="2025-02-01" data-tags='["web"]'></article>
    </div><div id="empty" class="hidden">No results</div><nav id="pages"></nav><p id="list-status"></p>
  </body></html>`,
    { url: "https://example.test/en/blog/" },
  );
  const { window } = dom;
  const original = new Map();
  for (const key of [
    "window",
    "document",
    "location",
    "history",
    "matchMedia",
  ]) {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: key === "matchMedia" ? () => ({ matches: false }) : window[key],
    });
  }
  const controller = new window.AbortController();
  let animateCalls = 0;
  let rectStep = 0;
  for (const card of window.document.querySelectorAll(".card")) {
    card.animate = () => {
      animateCalls++;
      return {};
    };
    card.getBoundingClientRect = () => ({
      left: rectStep++ * 120,
      top: 40,
      width: 300,
      height: 200,
      right: 300,
      bottom: 240,
      x: 0,
      y: 40,
      toJSON() {},
    });
  }
  const config = {
    containerId: "cards",
    cardSelector: ".card",
    searchInputId: "search",
    sortSelectId: "sort",
    filterBtnSelector: ".filter",
    filterAttr: "data-tags",
    gridBtnId: "grid",
    listBtnId: "list",
    noResultsId: "empty",
    paginationId: "pages",
    itemsPerPage: 10,
    figureSelector: "figure",
    bodySelector: ".body",
    footerSelector: "footer",
  };
  for (const view of ["grid", "list"])
    for (const part of ["Container", "Card", "Figure", "Body", "Footer"])
      config[`${view}${part}Class`] = part === "Card" ? `card ${view}` : view;
  try {
    initListManager(config, controller.signal);
    assert.equal(
      animateCalls,
      0,
      "initial render must not animate synchronously before user interaction",
    );
    window.document.querySelector("[data-tag='ai']").click();
    assert.ok(
      animateCalls > 0,
      "filtering with non-zero rects and motion enabled triggers FLIP animation",
    );
  } finally {
    controller.abort();
    dom.window.close();
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
