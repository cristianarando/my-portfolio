import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import ts from "typescript";
import { normalizeText } from "../src/utils/list.ts";
import { searchEntries } from "../src/utils/search-index.ts";

test("search distinguishes failure from empty results and retries the current query once", async () => {
  const dom = new JSDOM(
    `
    <form id="discovery-form"><input id="discovery-query"><input id="discovery-all" type="checkbox"></form>
    <p id="discovery-status" data-error="Offline" data-empty="Empty" data-loading="Loading"></p>
    <button id="discovery-retry"></button><div id="discovery-results" data-lang="es"></div>`,
    {
      url: "https://example.test/es/search/?q=Kerr&all=1",
      runScripts: "outside-only",
    },
  );
  const w = dom.window;
  let calls = 0;
  const pending = Promise.withResolvers();
  Object.assign(w, {
    normalizeText,
    searchEntries,
    onPageLoad: (start) => start(new w.AbortController().signal),
    loadSearchIndex: () =>
      ++calls === 1 ? Promise.reject(new Error("503")) : pending.promise,
  });
  const source = ts
    .transpileModule(readFileSync("src/scripts/search-page.ts", "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    })
    .outputText.replace(/^import[\s\S]*?from ["'][^"']+["'];\s*/gm, "")
    .replace("export function", "function");
  w.eval(source + "\ninitSearchPage();");
  const el = (name) => w.document.getElementById("discovery-" + name);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(el("retry").hidden, false);
  el("query").value = "InsideLink";
  el("query").dispatchEvent(new w.Event("input"));
  assert.equal(el("status").textContent, "Offline");
  el("retry").click();
  el("form").requestSubmit();
  assert.equal(calls, 2);
  assert.equal(el("status").textContent, "Loading");
  pending.resolve([
    {
      title: "InsideLink",
      text: "Directory",
      url: "/en/projects/inside-link/",
      lang: "en",
      kind: "projects",
    },
  ]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(el("results").textContent, /InsideLink/);
  assert.equal(el("retry").hidden, true);
  el("all").click();
  assert.equal(el("status").textContent, "Empty");
  dom.window.close();
});
