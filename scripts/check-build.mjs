import { readdir, readFile, access } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const root = path.resolve(".vercel/output/static");
const origin = "https://cristianarando.dev";
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) =>
        entry.isDirectory()
          ? files(path.join(directory, entry.name))
          : path.join(directory, entry.name),
      ),
    )
  ).flat();
}
const allFiles = await files(root);
const pages = new Map();
for (const file of allFiles.filter((file) => file.endsWith(".html"))) {
  const relative = path.relative(root, file).replaceAll("\\", "/");
  const route = "/" + relative.replace(/index\.html$/, "");
  const document = new JSDOM(await readFile(file, "utf8"), {
    url: origin + route,
  }).window.document;
  pages.set(route, document);
  for (const script of document.querySelectorAll("script:not([src])")) {
    assert.equal(
      script.type,
      "application/ld+json",
      `${route}: executable inline script violates CSP`,
    );
  }
  for (const element of document.querySelectorAll("*")) {
    assert.ok(
      !element.getAttributeNames().some((name) => name.startsWith("on")),
      `${route}: inline event handler violates CSP`,
    );
  }
}
const isNoindexRoute = (route) =>
  route === "/404.html" || /^\/[a-z]{2}\/(search|library)\/$/.test(route);

for (const [route, document] of pages) {
  if (route === "/") continue; // Intentional static-host redirect fallback.
  const noindex = isNoindexRoute(route);
  assert.equal(document.querySelectorAll("h1").length, 1, `${route}: one h1`);
  assert.ok(
    document.querySelector("main#main-content"),
    `${route}: skip-link target`,
  );
  const descriptionContent = document.querySelector(
    'meta[name="description"]',
  )?.content;
  assert.ok(descriptionContent, `${route}: description`);
  assert.equal(
    document.querySelectorAll('link[rel="canonical"]').length,
    noindex ? 0 : 1,
    `${route}: canonical`,
  );
  if (!noindex)
    assert.equal(
      document.querySelector('link[rel="canonical"]').href,
      origin + route,
      `${route}: self canonical`,
    );
  const ids = [...document.querySelectorAll("[id]")].map(
    (element) => element.id,
  );
  assert.equal(new Set(ids).size, ids.length, `${route}: duplicate IDs`);
  const jsonLdObjects = [];
  for (const script of document.querySelectorAll(
    'script[type="application/ld+json"]',
  )) {
    jsonLdObjects.push(JSON.parse(script.textContent));
  }
  for (const image of document.querySelectorAll("img")) {
    assert.ok(image.hasAttribute("alt"), `${route}: image alt`);
    assert.ok(image.width && image.height, `${route}: image dimensions`);
  }
  for (const searchLink of document.querySelectorAll(
    'a[href*="/search/?q="]',
  )) {
    const rel = searchLink.getAttribute("rel") || "";
    assert.match(
      rel,
      /\bnofollow\b/,
      `${route}: parameterized search link must include rel="nofollow"`,
    );
  }
  if (noindex) {
    assert.match(
      document.querySelector('meta[name="robots"]').content,
      /noindex/,
      `${route}: noindex robots meta`,
    );
    assert.equal(
      document.querySelectorAll("link[hreflang]").length,
      0,
      `${route}: noindex route must omit link[hreflang]`,
    );
    if (route !== "/404.html") {
      assert.equal(document.documentElement.lang, route.split("/")[1]);
    }
  } else {
    assert.equal(document.documentElement.lang, route.split("/")[1]);
    assert.ok(
      descriptionContent.length >= 25,
      `${route}: indexable page description must be at least 25 chars (got "${descriptionContent}")`,
    );
    assert.equal(
      document.querySelector('meta[property="og:site_name"]')?.content,
      "Cristian Arando",
      `${route}: consistent og:site_name`,
    );
    const ogImageContent = document.querySelector(
      'meta[property="og:image"]',
    )?.content;
    assert.ok(ogImageContent, `${route}: og:image present`);
    const ogUrl = new URL(ogImageContent, origin);
    const ogFilePath = path.join(root, decodeURIComponent(ogUrl.pathname));
    const ogBuf = await readFile(ogFilePath).catch(() =>
      assert.fail(`${route}: missing og:image asset ${ogUrl.pathname}`),
    );
    if (ogFilePath.endsWith(".png")) {
      const pngWidth = ogBuf.readUInt32BE(16);
      const pngHeight = ogBuf.readUInt32BE(20);
      assert.equal(pngWidth, 1200, `${route}: og:image width must be 1200`);
      assert.equal(pngHeight, 630, `${route}: og:image height must be 630`);
    }
    const breadcrumb = jsonLdObjects.find(
      (obj) => obj["@type"] === "BreadcrumbList",
    );
    assert.ok(breadcrumb, `${route}: BreadcrumbList schema present`);
    const routeSegments = route.split("/").filter(Boolean);
    const expectedBreadcrumbCount = Math.min(routeSegments.length, 3);
    assert.equal(
      breadcrumb.itemListElement.length,
      expectedBreadcrumbCount,
      `${route}: BreadcrumbList depth matches route depth`,
    );
    if (/^\/[a-z]{2}\/$/.test(route)) {
      const website = jsonLdObjects.find((obj) => obj["@type"] === "WebSite");
      assert.ok(website, `${route}: WebSite schema present on home`);
      assert.equal(website.name, "Cristian Arando", `${route}: WebSite.name`);
      assert.equal(
        website.url,
        `${origin}/`,
        `${route}: WebSite.url canonical trailing slash`,
      );
      assert.ok(
        Array.isArray(website.alternateName) &&
          website.alternateName.includes("cristianarando.dev"),
        `${route}: WebSite.alternateName includes domain`,
      );
      assert.equal(
        website.publisher?.["@id"],
        `${origin}/#person`,
        `${route}: WebSite.publisher references Person @id`,
      );
    }
    const alternates = [...document.querySelectorAll("link[hreflang]")];
    for (const alternate of alternates) {
      const target = pages.get(new URL(alternate.href).pathname);
      assert.ok(target, `${route}: nonexistent alternate ${alternate.href}`);
      if (alternate.hreflang !== "x-default")
        assert.equal(target.documentElement.lang, alternate.hreflang);
    }
  }
  for (const element of document.querySelectorAll(
    "a[href], img[src], script[src], link[href]",
  )) {
    const value = element.getAttribute("href") || element.getAttribute("src");
    if (!value || value.startsWith("data:")) continue;
    const url = new URL(value, origin + route);
    if (url.origin !== origin) continue;
    const target = pages.get(url.pathname);
    if (target) {
      if (url.hash)
        assert.ok(
          target.getElementById(decodeURIComponent(url.hash.slice(1))),
          `${route}: missing anchor ${value}`,
        );
    } else {
      await access(path.join(root, decodeURIComponent(url.pathname))).catch(
        () => assert.fail(`${route}: missing asset/link ${value}`),
      );
    }
  }
}
let xmlCount = 0;
for (const file of allFiles.filter((file) => file.endsWith(".xml"))) {
  const xml = await readFile(file, "utf8");
  const document = new JSDOM(xml, { contentType: "application/xml" }).window
    .document;
  xmlCount++;
  if (file.endsWith("rss.xml")) {
    assert.equal(
      document.documentElement.localName,
      "rss",
      `${file}: RSS, not an HTML redirect`,
    );
    for (const item of document.querySelectorAll("item"))
      assert.ok(
        pages.has(new URL(item.querySelector("link").textContent).pathname),
      );
    assert.ok(
      !xml.includes("&amp;lt;a "),
      `${file}: raw HTML must render as a link`,
    );
  }
  if (
    document.documentElement.localName === "urlset" &&
    !file.includes("news-sitemap")
  ) {
    for (const loc of document.querySelectorAll("url > loc")) {
      const route = new URL(loc.textContent).pathname;
      assert.ok(
        route !== "/" && !isNoindexRoute(route),
        `sitemap excludes redirect/noindex pages: ${route}`,
      );
      assert.ok(pages.has(route), `sitemap route exists: ${route}`);
    }
  }
}
const searchEntries = JSON.parse(
  await readFile(path.join(root, "search-index.json"), "utf8"),
);
for (const entry of searchEntries) {
  assert.ok(
    entry.title && entry.text && entry.lang && entry.kind,
    "search result metadata",
  );
  const targetUrl = new URL(entry.url, origin);
  assert.ok(
    !targetUrl.pathname.endsWith("/search/"),
    `search index entry must point to content destination, not search loop: ${entry.url}`,
  );
  if (targetUrl.hash)
    assert.ok(
      pages.get(targetUrl.pathname)?.getElementById(targetUrl.hash.slice(1)),
      `search fragment exists: ${entry.url}`,
    );
  assert.ok(
    pages.has(new URL(entry.url, origin).pathname),
    `search target exists: ${entry.url}`,
  );
}
for (const lang of ["en", "es", "de", "ru", "ja"]) {
  for (const route of ["search", "library", "series", "bookshelf"])
    assert.ok(
      pages.has(`/${lang}/${route}/`),
      `${lang}: discovery page ${route}`,
    );
  for (const route of ["search", "library", "series", "bookshelf"]) {
    const nav = pages
      .get("/" + lang + "/" + route + "/")
      .querySelector("main nav");
    assert.equal(
      nav.querySelectorAll('[aria-current="page"]').length,
      1,
      "discovery navigation has one current page",
    );
    assert.equal(
      nav.querySelectorAll("a[data-astro-reload]").length,
      3,
      "discovery links use direct navigation",
    );
  }
  const article = pages.get(`/${lang}/blog/strategic-pessimism/`);
  for (const id of [
    "reader-tools",
    "reader-panel",
    "reader-save",
    "reader-toggle",
  ])
    assert.ok(article.getElementById(id), `${lang}: reader control ${id}`);
  assert.ok(
    article.querySelector(".request-lab"),
    `${lang}: interactive example`,
  );
  assert.ok(
    pages.get(`/${lang}/bookshelf/`).querySelectorAll(".book-card").length > 0,
    `${lang}: bookshelf parsed`,
  );
  assert.ok(
    searchEntries.some((e) => e.lang === lang && e.kind === "articles"),
    `${lang}: indexed articles`,
  );
}
console.log(
  `Verified ${pages.size} HTML pages and ${xmlCount} XML files: headings, skip links, metadata, JSON-LD, alternates, internal links, image dimensions and feeds.`,
);
