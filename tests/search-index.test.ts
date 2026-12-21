import { test } from "node:test";
import assert from "node:assert/strict";
import {
  loadSearchIndex,
  searchEntries,
  validateSearchEntries,
} from "../src/utils/search-index.ts";
const entry = {
  title: "Árbol de datos",
  text: "Python",
  kind: "projects",
  lang: "es",
  url: "/es/projects/",
};
const skill = { ...entry, title: "Python", kind: "skills", url: "/es/#skills" };
const article = {
  ...entry,
  title: "Data",
  text: "Python",
  kind: "articles",
  lang: "en",
  url: "/en/blog/",
};
const entries = [article, entry, skill];

test("ranking respects locale, accents, all terms and stable ties without reordering the index", () => {
  assert.deepEqual(searchEntries(entries, " PYTHON ").matches, [
    skill,
    article,
    entry,
  ]);
  assert.deepEqual(
    searchEntries(entries, "arbol python", { lang: "es" }).matches,
    [entry],
  );
  assert.deepEqual(searchEntries(entries, "python", { lang: "en" }).matches, [
    article,
  ]);
  assert.deepEqual(searchEntries(entries, "  ").matches, []);
  assert.deepEqual(searchEntries(entries, "python unknown").matches, []);
  assert.deepEqual(entries, [article, entry, skill]);
});

test("evidence prioritizes exact examples, then partial examples before skill labels", () => {
  const options = { lang: "es", evidence: true };
  assert.deepEqual(searchEntries(entries, "python", options).matches, [entry]);
  assert.deepEqual(
    searchEntries(entries, "python notebooks", options).matches,
    [entry, skill],
  );
  assert.deepEqual(searchEntries(entries, "unknown", options).matches, []);
});

test("reject browser-normalized separators in search destinations", () => {
  const invalid = ["/\\example.org", "/\t/example.org", "/\r\n/example.org"];
  assert.deepEqual(
    validateSearchEntries([
      ...invalid.map((url) => ({ ...entry, url })),
      skill,
    ]),
    [skill],
  );
});

test("the two search consumers share one load and can retry a failed index", async (t) => {
  let requests = 0;
  t.mock.method(globalThis, "fetch", async () =>
    ++requests === 1
      ? new Response(null, { status: 503 })
      : Response.json(entries),
  );
  await assert.rejects(loadSearchIndex(), /503/);
  const [a, b] = await Promise.all([loadSearchIndex(), loadSearchIndex()]);
  assert.deepEqual(a, entries);
  assert.equal(a, b);
  assert.equal(requests, 2);
});
