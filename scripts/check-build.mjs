import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import sharp from "sharp";
import { SITE } from "../src/config/site.ts";
import { featuredProjects } from "../src/data/projects.ts";
import { mixDefaults } from "../src/games/quiet-north/mix.js";
import { searchEntries as searchProfile } from "../src/utils/search-index.ts";
import { OG_LOCALES, ui } from "../src/i18n/ui.ts";
import {
  articlePassages,
  canonicalCorpus,
  ragLocales,
} from "../src/lib/portfolio-rag/corpus.ts";
import {
  buildArticleTitleMap,
  localizeEvidence,
} from "../src/lib/portfolio-rag/localize.ts";
import { isValidResult } from "../src/scripts/chat-state.ts";
import { loadBlogPostsFromDisk } from "./load-blog-posts.ts";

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
const brandIcons = [
  ["favicon-96.png", 96, false, false],
  ["apple-touch-icon.png", 180, true, false],
  ["icon-192.png", 192, false, false],
  ["icon-512.png", 512, false, false],
  ["icon-192-maskable.png", 192, true, true],
  ["icon-512-maskable.png", 512, true, true],
];
for (const [name, size, fullBleedOpaque, requireSafeZone] of brandIcons) {
  const icon = sharp(path.join(root, name));
  const metadata = await icon.metadata();
  assert.equal(metadata.format, "png", name);
  assert.deepEqual([metadata.width, metadata.height], [size, size], name);
  if (fullBleedOpaque) {
    assert.equal(metadata.hasAlpha, false, `${name}: must be opaque`);
    const { data, info } = await icon
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (const [x, y] of [
      [0, 0],
      [info.width - 1, 0],
      [0, info.height - 1],
      [info.width - 1, info.height - 1],
    ]) {
      const idx = (y * info.width + x) * 4;
      assert.deepEqual(
        [data[idx], data[idx + 1], data[idx + 2], data[idx + 3]],
        [17, 19, 25, 255],
        `${name}: corner (${x}, ${y}) must be #111319`,
      );
    }
    const cx = (info.width - 1) / 2;
    const cy = (info.height - 1) / 2;
    const radius = info.width / 2;
    let borderPixelsOutside80 = 0;
    let maxGlyphNorm = 0;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const idx = (y * info.width + x) * 4;
        const luma =
          0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        const normDist = Math.hypot(x - cx, y - cy) / radius;
        if (luma > 40 && luma < 140 && normDist > 0.8) {
          borderPixelsOutside80++;
        }
        if (luma > 150) {
          maxGlyphNorm = Math.max(maxGlyphNorm, normDist);
        }
      }
    }
    assert.equal(
      borderPixelsOutside80,
      0,
      `${name}: must not embed a rounded border stroke`,
    );
    if (requireSafeZone) {
      assert.ok(
        maxGlyphNorm <= 0.8,
        `${name}: glyph must fit inside 80% safe zone (got ${(maxGlyphNorm * 100).toFixed(1)}%)`,
      );
    }
  }
}
const manifest = JSON.parse(
  await readFile(path.join(root, "site.webmanifest"), "utf8"),
);
assert.equal(manifest.background_color, "#111319", "manifest background_color");
assert.equal(manifest.theme_color, "#111319", "manifest theme_color");
assert.deepEqual(
  manifest.icons.map(({ src, sizes, type, purpose }) => [
    src,
    sizes,
    type,
    purpose,
  ]),
  [
    ["/icon-192.png", "192x192", "image/png", "any"],
    ["/icon-512.png", "512x512", "image/png", "any"],
    ["/icon-192-maskable.png", "192x192", "image/png", "maskable"],
    ["/icon-512-maskable.png", "512x512", "image/png", "maskable"],
  ],
);
const ico = await readFile(path.join(root, "favicon.ico"));
assert.equal(ico.readUInt16LE(2), 1, "favicon ICO file type");
assert.equal(ico.readUInt16LE(4), 4, "favicon ICO frame count");
for (const [index, size] of [16, 32, 48, 96].entries()) {
  const entry = 6 + index * 16;
  const offset = ico.readUInt32LE(entry + 12);
  const length = ico.readUInt32LE(entry + 8);
  const metadata = await sharp(
    ico.subarray(offset, offset + length),
  ).metadata();
  assert.deepEqual(
    [ico[entry], ico[entry + 1], metadata.width, metadata.height],
    [size, size, size, size],
    "favicon ICO directory and frame dimensions",
  );
}
const iconLinks = [
  ['link[rel="icon"][sizes="32x32"]', "/favicon.ico"],
  ['link[rel="icon"][type="image/png"][sizes="96x96"]', "/favicon-96.png"],
  ['link[rel="icon"][type="image/svg+xml"]', "/favicon.svg"],
  ['link[rel="apple-touch-icon"][sizes="180x180"]', "/apple-touch-icon.png"],
  ['link[rel="manifest"]', "/site.webmanifest"],
];
const allFiles = await files(root);
// Reuse the build inventory for assets shared across pages.
const outputFiles = new Set(allFiles);
function hasAsset(pathname) {
  return outputFiles.has(path.join(root, decodeURIComponent(pathname)));
}

// Each localised page must share the same immutable media. Check one file at
// a time so a missing export or a second locale-specific copy
// is caught without keeping the whole game in memory.
const content = allFiles.filter((f) =>
  f.startsWith(path.join(root, "_astro") + path.sep),
);
const game = path.resolve("src/games/quiet-north");
const assetList = [
  "aftermath.m4a",
  "aurora.webp",
  "bark.webp",
  "books.webp",
  "boreal.webp",
  "bough.webp",
  "cast.bin",
  "cover.webp",
  "dread.m4a",
  "effects.m4a",
  "events.m4a",
  "first-snow.m4a",
  "fleece.webp",
  "foley.m4a",
  "frozen-palm.webp",
  "last-exposure.webp",
  "hand.bin",
  "last-plate.m4a",
  "massif.webp",
  "occlusion.bin",
  "powder.webp",
  "print.webp",
  "pursuit.m4a",
  "range.bin",
  "room.bin",
  "slate.webp",
  "valley.m4a",
  "voice-hotel.m4a",
  "voice-ridge.m4a",
  "voice-room.m4a",
  "voice-trail.m4a",
  "wet-palm.webp",
];
assert.deepEqual(
  (await files(path.join(game, "assets")))
    .map((file) => path.relative(path.join(game, "assets"), file))
    .sort(),
  assetList.sort(),
  "Unreviewed game asset or missing export",
);
const threeNotice = await readFile(
  path.join(game, "data/three-license.txt"),
  "utf8",
);
const plain = (s) => s.trim().replace(/\s+/g, " ");
for (const folder of ["assets", "films"]) {
  const source = path.resolve("src/games/quiet-north", folder);
  for (const file of await files(source)) {
    const { name, ext } = path.parse(file);
    const copies = content.filter(
      (f) => path.basename(f).startsWith(name + ".") && f.endsWith(ext),
    );
    assert.equal(
      copies.length,
      1,
      `Expected one shared output for ${name}${ext}`,
    );
    const bytes = await readFile(file);
    assert.ok(
      bytes.equals(await readFile(copies[0])),
      `Game asset changed during build: ${name}${ext}`,
    );
  }
}

// Each parse creates a separate document, without booting another window.
const dom = new JSDOM();
const parser = new dom.window.DOMParser();
const pages = new Map();
for (const file of allFiles.filter((file) => file.endsWith(".html"))) {
  const relative = path.relative(root, file).replaceAll("\\", "/");
  const route = "/" + relative.replace(/index\.html$/, "");
  dom.reconfigure({ url: origin + route });
  const document = parser.parseFromString(
    await readFile(file, "utf8"),
    "text/html",
  );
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
const isGameRoute = (route) => /^\/[a-z]{2}\/quiet-north\/$/.test(route);
const isNoindexRoute = (route) =>
  route === "/404.html" ||
  isGameRoute(route) ||
  /^\/[a-z]{2}\/(search|library)\/$/.test(route);

function checkQuasars(route, document) {
  assert.equal(document.querySelectorAll("[data-quasar-id]").length, 2, route);
  if (/^\/[a-z]{2}\/$/.test(route)) {
    assert.ok(document.querySelector("#quasar-desktop-template"), route);
    assert.ok(
      document.querySelector(
        'button[data-quasar-id="alpha"][data-quasar-trigger="alpha"][aria-label]',
      ),
      route,
    );
    const beta = document.querySelector(
      'a[data-quasar-id="beta"][data-astro-reload][data-astro-prefetch="false"][rel~="nofollow"]',
    );
    assert.equal(beta?.getAttribute("href"), route + "quiet-north/", route);
    assert.ok(pages.has(route + "quiet-north/"), route);
    assert.equal(document.querySelectorAll("#world, #reel").length, 0, route);
  } else {
    assert.equal(
      document.querySelector("#quasar-desktop-template, [data-quasar-trigger]"),
      null,
      route,
    );
    for (const id of ["alpha", "beta"]) {
      const decoration = document.querySelector(
        `span[data-quasar-id="${id}"][aria-hidden="true"]`,
      );
      assert.ok(decoration?.querySelector("svg"), route);
      assert.equal(decoration.tabIndex, -1, route);
      assert.equal(decoration.hasAttribute("href"), false, route);
    }
  }
}

function checkFooter(route, document) {
  const { lang } = document.documentElement;
  const copy = ui[lang];
  const home = `/${lang}/`;
  const isHome = route === home;
  const local = (...paths) => paths.map((path) => home + path);
  const { github, linkedin } = SITE.social;
  const groups = [
    [
      "profile",
      local(
        "",
        "#about",
        "#education",
        "#experience",
        "projects/",
        "#skills",
        "uses/",
      ),
    ],
    [
      "reading",
      [...local("blog/", "series/", "bookshelf/", "library/"), "/llms.txt"],
    ],
    ["contact", [github, linkedin, SITE.links, `mailto:${SITE.email}`]],
  ];
  const headings = document.querySelectorAll("footer .footer-title");
  assert.equal(headings.length, groups.length, `${route}: footer groups`);
  groups.forEach(([key, hrefs], i) => {
    const heading = headings[i];
    assert.equal(heading.textContent.trim(), copy[`footer.${key}`], route);
    const links = heading.parentElement.querySelectorAll("a[href]");
    assert.deepEqual(
      Array.from(links, (link) => link.getAttribute("href")),
      hrefs,
      `${route}: footer ${key} destinations`,
    );
  });

  assert.equal(
    document.querySelector("footer .footer-tagline")?.textContent.trim(),
    copy["home.tagline"],
    `${route}: footer repeats the localized hero tagline`,
  );
  const videos = document.querySelectorAll("footer video");
  assert.equal(videos.length, 1, `${route}: one shared black hole`);
  assert.equal(
    document.querySelectorAll("footer #copy-email-btn").length,
    isHome ? 1 : 0,
    `${route}: invitation only on home`,
  );
  assert.ok(
    !videos[0].hasAttribute("src") && !videos[0].querySelector("source[src]"),
    `${route}: defer video until the footer is visible`,
  );
  if (!isHome) return;
  const contact = document.querySelector('#home a[href^="mailto:"]');
  assert.ok(contact, `${route}: hero email action`);
  assert.equal(
    document.querySelector("footer h2")?.textContent.trim(),
    contact.textContent.trim(),
    `${route}: matching contact title`,
  );
  assert.equal(
    document.querySelector("footer .footer-invitation > p")?.textContent.trim(),
    copy["footer.contactText"],
    `${route}: contact invitation`,
  );
}

function checkProfile(route, document) {
  const { lang } = document.documentElement;
  const copy = ui[lang];
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const schemas = all('script[type="application/ld+json"]').map((el) =>
    JSON.parse(el.textContent),
  );
  const person = schemas.find(
    (item) => item["@type"] === "ProfilePage",
  ).mainEntity;
  assert.equal(person.name, "Cristian Arando");
  assert.doesNotMatch(
    document.querySelector("#about").textContent,
    /CrowdSafe/i,
  );
  assert.ok(person.alternateName.includes("Cristian Arando Quecaña"));
  assert.ok(person.alternateName.includes("cristianarando"));
  assert.equal(person.jobTitle, copy["home.subtitle"]);
  assert.deepEqual(person.knowsLanguage, ["es", "en"]);
  assert.doesNotMatch(document.title, /Quecaña/);
  assert.equal(
    all('meta[name="description"]')[0].content,
    copy["site.description"],
  );
  for (const node of all("body *:not(script,style)")) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3)
        assert.doesNotMatch(child.textContent, /Quecaña/);
    }
  }
  assert.deepEqual(
    schemas.find((item) => item["@type"] === "WebSite").inLanguage.sort(),
    Object.keys(ui).sort(),
  );
  assert.equal(
    document.querySelector('#home a[href^="/cv/"]')?.getAttribute("href"),
    SITE.cv[lang],
  );
  assert.equal(
    document.querySelector("#cmd-palette-modal")?.dataset.cv,
    SITE.cv[lang],
  );
  assert.deepEqual(
    all("#about p").map((p) => p.textContent.trim()),
    [copy["about.p1"], copy["about.p2"], copy["about.p3"]],
  );
  assert.deepEqual(
    all("#about .stat-value").map((el) => el.textContent.trim()),
    ["11+", "100%", "S+"],
  );
  assert.deepEqual(
    all("#about .stat-counter").map((el) => el.dataset.target),
    ["11", "100"],
  );
  assert.deepEqual(
    all("#about .stat-title").map((el) => el.textContent.trim()),
    [
      copy["about.expTitle"],
      copy["about.passionTitle"],
      copy["about.stratTitle"],
    ],
  );
  assert.equal(all("#experience-dtic-fullstack-intern a").length, 0);
  assert.deepEqual(
    all("#experience-qhanasoft .badge").map((el) => el.textContent.trim()),
    ["Next.js", "React", "PostgreSQL", "SQLite", "Bootstrap", "MUI"],
  );
  const currentMarker = `${new Date().getFullYear()}+`;
  assert.equal(
    document.querySelector("[data-exp-year-reticle]").textContent.trim(),
    currentMarker,
  );
  assert.deepEqual(
    all("[data-exp-item]").map((el) => [el.id, el.dataset.expYear]),
    [
      ["experience-independent-systems-engineer", currentMarker],
      ["experience-qhanasoft", "2026"],
      ["experience-dtic-fullstack-intern", "2024"],
    ],
  );
  assert.deepEqual(
    all("#education [id^=academic-]").map((el) => el.id),
    ["academic-cambridge", "academic-umss-dip", "academic-umss-lic"],
  );
  assert.equal(all("#academic-cambridge a").length, 0);
  assert.match(
    document.querySelector("#academic-cambridge").textContent,
    /2025/,
  );
  assert.doesNotMatch(
    document.querySelector("#academic-cambridge").textContent,
    /EF\s*SET|Completed/i,
  );
  assert.match(document.querySelector("#language-en").textContent, /B2/);
  assert.doesNotMatch(
    document.querySelector("#language-en").textContent,
    /EF\s*SET/i,
  );
  assert.equal(all("#featured-carousel .carousel-item").length, 3);
  assert.equal(
    all('#featured-carousel a[href*="my-most-notable-reads"]').length,
    0,
  );
  assert.ok(
    document
      .querySelector("#academic-umss-dip")
      .textContent.includes(copy["education.gpa"] + " · 90/100"),
  );
  assert.ok(
    document.querySelector("#skills-ai").textContent.includes("AI SDLC"),
  );
  assert.ok(
    document.querySelector(
      `#featured-slide-0 a[href="${route}blog/strategic-pessimism/"]`,
    ),
  );
  checkProjectGallery(route, document);
}

function checkProjectGallery(route, document) {
  const { lang } = document.documentElement;
  const archiveUrl = `${route}projects/`;
  const archive = pages.get(archiveUrl);
  assert.equal(archive?.documentElement.lang, lang, archiveUrl);
  assert.equal(
    document
      .querySelector("#projects a[data-project-archive][data-magnetic]")
      ?.getAttribute("href"),
    archiveUrl,
  );
  const rows = document.querySelectorAll("#projects ol > li");
  const shots = document.querySelectorAll(
    "#projects button[type='button'][data-project-shot]",
  );
  assert.equal(featuredProjects.length, 4);
  assert.equal(rows.length, featuredProjects.length, `${route}: gallery rows`);
  assert.equal(shots.length, rows.length, `${route}: gallery screenshots`);
  featuredProjects.forEach(({ id, image, tech, github, live }, i) => {
    const url = `${archiveUrl}${id}/`;
    const detail = pages.get(url);
    assert.equal(detail?.documentElement.lang, lang, url);
    const row = rows[i];
    const name = row.querySelector("h3 a[data-project-name]");
    const actions = row.querySelector("[data-project-actions]");
    assert.ok(
      actions?.hasAttribute("inert"),
      `${url}: inactive preview actions`,
    );
    assert.equal(name?.getAttribute("href"), url);
    assert.ok(name.textContent.trim(), `${url}: gallery name`);
    assert.equal(shots[i].getAttribute("aria-expanded"), "false");
    assert.equal(
      shots[i].getAttribute("aria-controls"),
      actions.id,
      `${url}: screenshot controls its own actions`,
    );
    const screenshot = shots[i].querySelector("img");
    assert.equal(
      screenshot?.alt,
      detail.querySelector("h1").textContent.trim(),
      url,
    );
    assert.ok(screenshot.srcset.includes(`/${path.parse(image).name}.`), url);
    const card = archive.querySelector(`.project-card[data-id="${id}"]`);
    assert.ok(card, `${url}: archive card`);
    const summary = row.querySelector("p.project-desc")?.textContent.trim();
    assert.ok(summary, `${url}: gallery summary`);
    assert.equal(
      summary,
      card.querySelector(".project-desc").textContent.trim(),
      url,
    );
    for (const item of [row, card]) {
      assert.deepEqual(
        Array.from(item.querySelectorAll(".project-tech span"), (el) =>
          el.textContent.trim(),
        ),
        tech,
        url,
      );
    }
    for (const links of [actions, card.querySelector(".project-footer")]) {
      const buttons = Array.from(links.querySelectorAll("a"));
      assert.deepEqual(
        buttons.map((link) => link.getAttribute("href")),
        [url, github, live].filter(Boolean),
        `${url}: available project actions`,
      );
      for (const button of buttons) {
        assert.equal(
          button.hasAttribute("data-magnetic"),
          links === actions,
          url,
        );
      }
    }
  });
}

function checkLagrange(route, document) {
  const charts = document.querySelectorAll("#home svg[data-lagrange-svg]");
  assert.equal(charts.length, 1, `${route}: one shared Lagrange chart`);
  const nodes = charts[0].querySelectorAll(".lagrange-node");
  const labels = charts[0].querySelectorAll("[data-lagrange-label]");
  assert.equal(nodes.length, 5, `${route}: five Lagrange points`);
  assert.equal(labels.length, 5, `${route}: five Lagrange labels`);
  const copy = ui[document.documentElement.lang];
  for (let i = 1; i <= 5; i++) {
    const id = `L${i}`;
    const label = charts[0].querySelector(`[data-lagrange-label="${id}"] text`);
    const point = charts[0].querySelector(`[data-id="${id}"]`);
    const name = `${id} ${copy[`lagrange.v${i}.label`]}`;
    assert.equal(label?.textContent.trim(), name, `${route}: ${id} label`);
    assert.equal(
      point?.getAttribute("aria-label"),
      name,
      `${route}: ${id} matches its visible label`,
    );
  }
}

// Check every exported HTML page, including redirects and noindex routes.
// Derive the expected path from the HTML file, independently of the generator.
const linkedCards = new Set();
function checkSocialMetadata(route, document) {
  function meta(key) {
    const attribute = key.startsWith("og:") ? "property" : "name";
    const tags = document.head.querySelectorAll(`meta[${attribute}="${key}"]`);
    assert.equal(tags.length, 1, `${route}: one ${key} tag`);
    const value = tags[0].content.trim();
    assert.ok(value, `${route}: empty ${key}`);
    return value;
  }

  const lang = document.documentElement.lang;
  const home = route === "/" || /^\/[a-z]{2}\/$/.test(route);
  const game = isGameRoute(route);
  const detail = /^\/[a-z]{2}\/(blog|projects)\/[^/]+\/$/.test(route);
  const target = origin + (route === "/" ? "/en/" : route);
  const description = home ? ui[lang]["og.home"] : meta("description");
  const image = meta("og:image");
  const alt = meta("og:image:alt");
  let page = route.slice(1, -1);
  if (route === "/" || route === "/404.html") page = "home";
  else if (home) page += "/home";
  else if (game) page = "quiet-north";
  const url = new URL(image);
  assert.equal(url.origin, origin, `${route}: absolute social image`);
  assert.equal(
    url.pathname,
    `/og/${page}.png`,
    `${route}: localized social image`,
  );
  assert.ok(url.searchParams.get("v"), `${route}: versioned image`);
  assert.ok(hasAsset(url.pathname), `${route}: missing ${url.pathname}`);
  linkedCards.add(path.join(root, url.pathname));

  if (home) {
    const copy = ui[lang];
    assert.ok(alt.includes(copy["home.subtitle"]), route);
    assert.ok(alt.includes(copy["og.kerrAlt"]), route);
    assert.ok(!alt.includes(copy["about.location"]), route);
    assert.ok(!alt.includes(copy["home.tagline"]), route);
  }
  const expected = {
    "og:type": detail ? "article" : "website",
    "og:site_name": SITE.name,
    "og:locale": game ? "en_GB" : OG_LOCALES[lang],
    "og:url": target,
    "og:title": document.title,
    "og:description": description,
    "og:image:type": "image/png",
    "og:image:width": "1200",
    "og:image:height": "630",
    "twitter:card": "summary_large_image",
    "twitter:site": SITE.social.twitter,
    "twitter:creator": SITE.social.twitter,
    "twitter:url": target,
    "twitter:title": document.title,
    "twitter:description": description,
    "twitter:image": image,
    "twitter:image:alt": alt,
  };
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(meta(key), value, `${route}: ${key}`);
  }
  return image;
}

for (const [route, document] of pages) {
  for (const [selector, href] of iconLinks) {
    const links = document.querySelectorAll(selector);
    assert.equal(links.length, 1, `${route}: one ${href} declaration`);
    assert.equal(links[0].getAttribute("href"), href, route);
  }
  const relIcons = [...document.querySelectorAll('link[rel="icon"]')];
  assert.equal(
    relIcons.at(-1)?.getAttribute("href"),
    "/favicon.svg",
    `${route}: SVG favicon must be declared last among rel="icon" links`,
  );
  const ogImage = checkSocialMetadata(route, document);
  if (route === "/") continue; // Intentional static-host redirect fallback.
  if (route !== "/404.html" && !isGameRoute(route)) {
    const chat = document.querySelector("[data-portfolio-chat]");
    assert.equal(chat?.dataset.locale, document.documentElement.lang, route);
    const launcher = chat.querySelector("[data-chat-open]");
    const dialog = chat.querySelector("dialog[data-chat-dialog]");
    assert.ok(
      dialog?.id && launcher?.getAttribute("aria-controls") === dialog.id,
      `${route}: Digital Twin launcher must target its dialog`,
    );
  }
  assert.equal(
    document.querySelectorAll('img[src="/favicon.svg"]').length,
    0,
    `${route}: favicon mark must not be embedded in page UI chrome`,
  );
  if (isGameRoute(route)) {
    const locale = JSON.parse(
      await readFile("src/games/quiet-north/locales/en.json", "utf8"),
    );
    assert.equal(document.documentElement.lang, "en", route);
    assert.equal(
      document.querySelectorAll("template#game-copy").length,
      1,
      route,
    );
    assert.deepEqual(
      JSON.parse(document.querySelector("#game-copy").content.textContent),
      locale,
      `${route}: the game must receive its canonical British English dictionary`,
    );
    assert.equal(
      document.querySelector("#enter")?.textContent.trim(),
      locale.words.enter,
      route,
    );
    const sliders = document.querySelectorAll('#settings input[type="range"]');
    assert.deepEqual(
      Object.fromEntries(
        Array.from(sliders, (el) => [el.name, el.valueAsNumber]),
      ),
      { sensitivity: 1, ...mixDefaults },
      `${route}: the menu must start with the game defaults`,
    );
    assert.equal(
      document.querySelectorAll("select, [hreflang], [data-language-switcher]")
        .length,
      0,
      route,
    );
    assert.equal(
      document.querySelectorAll(
        'script[src*="/player."],link[href*="/player."], [src$=".mp4"],[src$=".m4a"]',
      ).length,
      0,
      route,
    );
    assert.match(
      document.querySelector('meta[name="robots"]')?.content ?? "",
      /noindex/,
      route,
    );
    assert.equal(
      document.querySelector("#home")?.getAttribute("href"),
      `/${route.split("/")[1]}/`,
      route,
    );
    assert.ok(document.querySelector("canvas#world"), route);
    assert.ok(
      document.querySelector('video#reel[preload="none"]:not([src])'),
      route,
    );
    assert.ok(document.querySelector("#enter[disabled]"), route);
    assert.equal(
      document.querySelector("#cast, #open-credits, #pause-credits"),
      null,
      route,
    );
    const notice = document
      .querySelector('link[rel="license"][type="text/plain"]')
      ?.getAttribute("href");
    assert.ok(notice?.startsWith("/_astro/") && hasAsset(notice), route);
    assert.equal(
      plain(await readFile(path.join(root, notice), "utf8")),
      plain(threeNotice),
      route,
    );
    assert.equal(
      document.querySelectorAll("a[download], #lang, iframe").length,
      0,
      route,
    );
  } else {
    if (route !== "/404.html") checkFooter(route, document);
    checkQuasars(route, document);
  }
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
    if (route !== "/404.html" && !isGameRoute(route)) {
      assert.equal(document.documentElement.lang, route.split("/")[1]);
    }
  } else {
    assert.equal(document.documentElement.lang, route.split("/")[1]);
    assert.ok(
      descriptionContent.length >= 25,
      `${route}: indexable page description must be at least 25 chars (got "${descriptionContent}")`,
    );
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
      checkLagrange(route, document);
      checkProfile(route, document);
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
      const profilePage = jsonLdObjects.find(
        (obj) => obj["@type"] === "ProfilePage",
      );
      assert.ok(profilePage, `${route}: ProfilePage schema present on home`);
      assert.equal(
        profilePage.mainEntity?.["@id"],
        `${origin}/#person`,
        `${route}: ProfilePage.mainEntity references Person @id`,
      );
      const sameAs = profilePage.mainEntity?.sameAs;
      for (const expectedSameAs of [
        "https://github.com/cristianarando",
        "https://linkedin.com/in/cristianarando",
        "https://links.cristianarando.dev",
      ]) {
        assert.ok(
          Array.isArray(sameAs) && sameAs.includes(expectedSameAs),
          `${route}: Person.sameAs includes ${expectedSameAs}`,
        );
      }
      assert.ok(
        document.querySelector(
          'footer a[href="https://links.cristianarando.dev"][target="_blank"][rel="noopener noreferrer me"]',
        ),
        `${route}: Footer must include rel="noopener noreferrer me" link to links.cristianarando.dev`,
      );
      for (const container of ["#home", "footer"]) {
        for (const profileUrl of [
          "https://github.com/cristianarando",
          "https://linkedin.com/in/cristianarando",
        ]) {
          const profileLinks = [
            ...document.querySelectorAll(
              `${container} a[href="${profileUrl}"]`,
            ),
          ];
          assert.ok(
            profileLinks.length > 0,
            `${route}: ${container} must include link to ${profileUrl}`,
          );
          for (const link of profileLinks) {
            assert.equal(
              link.getAttribute("rel"),
              "noopener noreferrer me",
              `${route}: ${container} link to ${profileUrl} must have rel="noopener noreferrer me"`,
            );
          }
        }
      }
    }
    const blogPosting = jsonLdObjects.find(
      (obj) => obj["@type"] === "BlogPosting",
    );
    if (/^\/[a-z]{2}\/(blog|projects)\/[^/]+\/$/.test(route)) {
      assert.equal(
        blogPosting?.image,
        ogImage,
        `${route}: JSON-LD uses the social image`,
      );
    }
    if (blogPosting?.author?.["@id"] === `${origin}/#person`) {
      for (const expectedSameAs of [
        "https://github.com/cristianarando",
        "https://linkedin.com/in/cristianarando",
        "https://links.cristianarando.dev",
      ]) {
        assert.ok(
          Array.isArray(blogPosting.author.sameAs) &&
            blogPosting.author.sameAs.includes(expectedSameAs),
          `${route}: BlogPosting.author.sameAs includes ${expectedSameAs}`,
        );
      }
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
      assert.ok(
        hasAsset(url.pathname),
        `${route}: missing asset/link ${value}`,
      );
    }
  }
}
// Missing references and stale files both fail, even for a newly added page.
const generatedCards = allFiles.filter((file) =>
  file.startsWith(path.join(root, "og") + path.sep),
);
assert.deepEqual(
  new Set(generatedCards),
  linkedCards,
  "unreferenced Open Graph files",
);
for (const file of linkedCards) {
  const card = sharp(file);
  const { format, width, height, hasAlpha } = await card.metadata();
  assert.deepEqual(
    [format, width, height, hasAlpha],
    ["png", 1200, 630, false],
    `${file}: opaque social image`,
  );
  const thumbnail = await card.resize(120, 63).greyscale().raw().toBuffer();
  assert.ok(
    Math.max(...thumbnail) - Math.min(...thumbnail) > 30,
    `${file}: blank social image`,
  );
}
console.log(
  `Verified ${linkedCards.size} Open Graph images across ${pages.size} HTML pages.`,
);

let xmlCount = 0;
for (const file of allFiles.filter((file) => file.endsWith(".xml"))) {
  const xml = await readFile(file, "utf8");
  const document = parser.parseFromString(xml, "application/xml");
  assert.notEqual(
    document.documentElement.localName,
    "parsererror",
    `${file}: invalid XML`,
  );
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
// Chat citations are created at request time and are absent from static links.
const posts = loadBlogPostsFromDisk();
const articleTitles = buildArticleTitleMap(posts);
const passages = [
  ...canonicalCorpus(
    await readFile("src/data/digital-twin-profile.md", "utf8"),
  ),
  ...articlePassages(posts),
];
const destinations = new Set();
for (const locale of ragLocales) {
  for (const passage of passages) {
    const source = localizeEvidence(
      { ...passage, quote: passage.text },
      locale,
      articleTitles,
    );
    assert.ok(
      isValidResult({
        mode: "evidence",
        status: "matches",
        corpus: "build",
        claims: [],
        sources: [source],
      }),
      `${locale}: rejected chat source ${passage.id}`,
    );
    if (passage.links?.cv) assert.equal(source.links?.cv, SITE.cv[locale]);
    if (!passage.href) continue;
    const href = source.href;
    assert.ok(href?.startsWith(`/${locale}/`), `${locale}: ${passage.id}`);
    if (destinations.has(href)) continue;
    const [route, id] = href.split("#");
    const page = pages.get(route);
    assert.ok(
      page && (!id || page.getElementById(id)),
      `Missing chat destination: ${href}`,
    );
    destinations.add(href);
  }
}
console.log(
  `Verified ${destinations.size} Digital Twin destinations across ${ragLocales.length} locales.`,
);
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
  for (const [query, id] of [
    ["QhanaSoft", "qhanasoft"],
    ["MERCOSUR", "dtic-fullstack-intern"],
    [lang === "es" ? "pymes" : "Freelance", "independent-systems-engineer"],
  ]) {
    const { matches } = searchProfile(searchEntries, query, { lang });
    assert.equal(matches[0]?.url, `/${lang}/#experience-${id}`, query);
  }
  for (const route of ["search", "library", "series", "bookshelf"]) {
    const page = pages.get(`/${lang}/${route}/`);
    assert.ok(page, `${lang}: discovery page ${route}`);
    const nav = page.querySelector("main nav");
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
for (const staticArtifact of [
  "llms.txt",
  "llms-full.txt",
  "portfolio.json",
  ".well-known/security.txt",
]) {
  assert.ok(
    hasAsset(staticArtifact),
    `Missing static machine-readable artifact: ${staticArtifact}`,
  );
}
const secretLeakPattern =
  /monolith|quasar alpha|quasar beta|quiet-north|quiet north|1:4:9|\b2001\b/i;
for (const textFile of ["llms.txt", "llms-full.txt", "portfolio.json"]) {
  const raw = await readFile(path.join(root, textFile), "utf8");
  assert.doesNotMatch(raw, /Quecaña|dtic\.umss\.edu\.bo|I completed B2 First/i);
  if (textFile === "llms-full.txt") assert.ok(raw.includes(ui.en["about.p3"]));
  assert.equal(
    secretLeakPattern.test(raw),
    false,
    `${textFile}: must not leak hidden easter-egg identifiers`,
  );
}
const portfolioSnapshot = JSON.parse(
  await readFile(path.join(root, "portfolio.json"), "utf8"),
);
assert.equal(
  portfolioSnapshot.projects.length,
  11,
  "portfolio.json must include all 11 projects",
);
assert.ok(
  portfolioSnapshot.articles.length >= 8,
  "portfolio.json must include published English articles",
);
assert.deepEqual(portfolioSnapshot.author.bio, [
  ui.en["about.p1"],
  ui.en["about.p2"],
  ui.en["about.p3"],
]);
assert.deepEqual(
  portfolioSnapshot.languages.map(({ id, fluency }) => [id, fluency]),
  [
    ["es", "native"],
    ["en", "B2"],
  ],
);
assert.equal(portfolioSnapshot.experience.length, 3);
assert.equal(portfolioSnapshot.experience[0].location, undefined);
assert.equal(portfolioSnapshot.experience[1].company, "QhanaSoft");
assert.equal(
  portfolioSnapshot.site.deployedSystemsCount,
  portfolioSnapshot.projects.length,
);
assert.equal(portfolioSnapshot.experience[0].title, "Software Engineer");
assert.equal(portfolioSnapshot.education[0].id, "cambridge");
assert.equal(portfolioSnapshot.experience[2].companyUrl, undefined);
for (const [lang, cv] of Object.entries(SITE.cv)) {
  assert.equal(portfolioSnapshot.author.cv[lang], origin + cv);
  assert.deepEqual(
    await readFile(path.join(root, cv)),
    await readFile(path.join("public", cv)),
  );
}
// Compare the rendered author portrait on non-home OG cards.
const portraitSource = await sharp(path.resolve("src/assets/images/me.webp"))
  .resize(56, 56, { fit: "cover" })
  .png()
  .toBuffer();
const portraitInner = { top: 16, left: 16, width: 24, height: 24 };
const portraitPixels = await sharp(portraitSource)
  .extract(portraitInner)
  .removeAlpha()
  .raw()
  .toBuffer();
for (const [file, left] of [
  ["og/ru/blog/strategic-pessimism.png", 88],
  ["og/en/projects/kerr-spacetime-workstation.png", 88],
  ["og/es/library.png", 88],
  ["og/ja/search.png", 625],
]) {
  const cardPixels = await sharp(path.join(root, file))
    .extract({
      ...portraitInner,
      top: 422 + portraitInner.top,
      left: left + portraitInner.left,
    })
    .removeAlpha()
    .raw()
    .toBuffer();
  assert.equal(cardPixels.length, portraitPixels.length, file);
  const meanDifference =
    cardPixels.reduce(
      (sum, value, index) => sum + Math.abs(value - portraitPixels[index]),
      0,
    ) / cardPixels.length;
  assert.ok(
    meanDifference < 20,
    `${file}: rendered author portrait (mean channel delta: ${meanDifference})`,
  );
}
console.log(
  `Verified ${pages.size} HTML pages and ${xmlCount} XML files: headings, skip links, metadata, JSON-LD, alternates, internal links, image dimensions and feeds.`,
);
