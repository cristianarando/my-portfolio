import assert from "node:assert/strict";
import test from "node:test";
import { localizedLocation } from "../src/utils/language-link.ts";

const url = (path: string) => new URL(path, "https://cristianarando.dev");

test("language changes preserve active search and list state on matching routes", () => {
  const target = url("/de/search/");
  assert.equal(
    localizedLocation(
      url("/es/search/?q=QhanaSoft&all=1&utm_source=ignore"),
      target,
      "",
    ),
    url("/de/search/?q=QhanaSoft&all=1").href,
  );
  assert.equal(
    localizedLocation(url("/es/search/"), target, ""),
    url("/de/search/").href,
  );
  assert.equal(
    localizedLocation(
      url("/ja/projects/?filter=scientific&sort=date-desc&page=2"),
      url("/en/projects/"),
      "",
    ),
    url("/en/projects/?filter=scientific&sort=date-desc&page=2").href,
  );
});

test("language links retain stable anchors, map translated headings and clear unrelated fragments", () => {
  assert.equal(
    localizedLocation(url("/en/#language-en"), url("/es/"), "language-en"),
    url("/es/#language-en").href,
  );
  const article = url("/en/blog/hello-world/#books");
  const destination = url("/es/blog/hello-world/");
  assert.equal(
    localizedLocation(article, destination, "books", ["books"], ["libros"]),
    destination.href + "#libros",
  );
  assert.equal(
    localizedLocation(article, destination, "books", ["books"], []),
    destination.href,
  );
  assert.equal(
    localizedLocation(article, url("/es/blog/"), "books"),
    url("/es/blog/").href,
  );
  assert.equal(
    localizedLocation(
      url("/ja/search/?q=test"),
      new URL("https://example.org/es/search/"),
      "",
    ),
    "https://example.org/es/search/",
  );
});
