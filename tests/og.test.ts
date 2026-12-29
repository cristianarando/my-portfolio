import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { ogUrl, type OGSection } from "../src/config/og.ts";
import { SITE } from "../src/config/site.ts";
import { features } from "../src/i18n/locales/es/features.ts";
import { locales, ui } from "../src/i18n/ui.ts";
import { articleCard, sectionCards } from "../src/utils/og-data.ts";
import { renderOGPng } from "../src/utils/og-template.ts";
import { fitLines, text } from "../src/utils/og-type.ts";
import { homeImageAlt, resolveSEOData } from "../src/utils/seo.ts";

test("social metadata routes indexes and detail pages to their own localized PNGs", () => {
  const routes: Record<Exclude<OGSection, "quiet-north">, string> = {
    home: "",
    blog: "blog",
    article: "blog/hello-world",
    projects: "projects",
    project: "projects/kerr-spacetime-workstation",
    uses: "uses",
    bookshelf: "bookshelf",
    library: "library",
    series: "series",
    search: "search",
  };
  for (const lang of locales) {
    for (const [section, route] of Object.entries(routes)) {
      for (const suffix of ["", "/"]) {
        const url = new URL(
          `/${lang}${route && "/" + route}${suffix}?ref=link`,
          SITE.url,
        );
        const seo = resolveSEOData(
          { title: "Cristian Arando", imageAlt: "Original artwork" },
          url,
          lang,
        );
        assert.equal(
          seo.imageUrl,
          ogUrl(`${lang}/${route || "home"}`, section as OGSection),
        );
        assert.notEqual(seo.fullImageAlt, "Original artwork");
      }
    }
  }
  const missing = resolveSEOData({}, new URL("/404/", SITE.url), "en");
  assert.equal(missing.canonicalUrl, SITE.url + "/404.html");
  assert.equal(missing.imageUrl, ogUrl("home", "home"));

  const custom = resolveSEOData(
    { image: "/cover.webp", imageAlt: "A different page" },
    new URL("/es/extra/", SITE.url),
    "es",
  );
  assert.equal(custom.imageUrl, SITE.url + "/cover.webp");
  assert.equal(custom.fullImageAlt, "A different page");
});

test("headings keep every word and Japanese punctuation within the title area", () => {
  for (const value of [
    "Los 7 Niveles del Pensamiento Lógico",
    "Microstore by Blueshift",
    "Über die Grenzen der Erkenntnis",
    "Записки из подполья",
    "物理学、論理学とソフトウェアの話。",
  ]) {
    const { lines, size, height } = fitLines(
      value,
      "display",
      550,
      132,
      3,
      268,
    );
    assert.ok(lines.length <= 3 && size > 0 && height <= 268.01, value);
    assert.equal(lines.join("").replaceAll(" ", ""), value.replaceAll(" ", ""));
    assert.ok(
      lines.every((line) => !/^(?:by$|[、。])/.test(line)),
      value,
    );
  }
  assert.equal(fitLines("", "sans", 520, 32, 2, 72).height, 0);
  const outlines = text("Книги & 物理 <title>", 0, 0, 24, "#fff");
  assert.match(outlines, /<path /);
  assert.doesNotMatch(outlines, /<title>|&/);
});

test("the homepage describes the author, profession and Kerr artwork", () => {
  for (const lang of locales) {
    const alt = homeImageAlt(lang);
    assert.ok(alt.includes(SITE.name));
    assert.ok(alt.includes(ui[lang]["home.subtitle"]));
    assert.ok(alt.includes(ui[lang]["og.kerrAlt"]));
    assert.ok(!alt.includes(ui[lang]["home.tagline"]));
    assert.ok(!alt.includes(ui[lang]["about.location"]));
  }
});

test("home keeps the original square portrait and sky and localizes the profession", async () => {
  const sky = await sharp("src/assets/images/og/kerr-sky.webp")
    .resize(516, 630)
    .raw()
    .toBuffer();
  const portrait = await sharp("src/assets/images/me.webp")
    .grayscale()
    .resize(95, 95)
    .raw()
    .toBuffer();
  const titles = new Set<string>();
  for (const lang of locales) {
    const png = await renderOGPng({ section: "home", lang });
    const art = await sharp(png)
      .extract({ left: 684, top: 0, width: 516, height: 630 })
      .raw()
      .toBuffer();
    assert.ok(art.equals(sky), lang);
    const author = await sharp(png)
      .extract({ left: 89, top: 149, width: 95, height: 95 })
      .grayscale()
      .raw()
      .toBuffer();
    assert.ok(author.equals(portrait), lang);
    const title = await sharp(png)
      .extract({ left: 80, top: 270, width: 600, height: 135 })
      .grayscale()
      .raw()
      .toBuffer();
    assert.ok(
      title.some((value) => value > 200),
      lang,
    );
    titles.add(title.toString("base64"));
  }
  assert.equal(titles.size, locales.length);
  const { lines } = fitLines(
    ui.es["home.subtitle"],
    "role",
    572,
    54.5,
    2,
    114,
    1.01,
    "normal",
  );
  assert.deepEqual(lines, ["Ingeniero de sistemas", "y software"]);
});

test("the selected index and article layouts use distinct artwork and captions", async () => {
  const article = articleCard({
    lang: "es",
    title:
      "Los 7 Niveles del Pensamiento Lógico: Una Arquitectura de la Cognición Humana",
    slug: "seven-levels-of-logical-thinking",
    tags: ["logic"],
    date: new Date("2026-10-22T00:00:00Z"),
  });
  assert.equal(article.title, "Los 7 Niveles del Pensamiento Lógico");
  assert.equal(article.subtitle, "Una Arquitectura de la Cognición Humana");
  const images: Buffer[] = [];
  for (const card of [...sectionCards("es", features), article]) {
    const png = await renderOGPng(card);
    const { width, height, format, hasAlpha } = await sharp(png).metadata();
    assert.deepEqual(
      [width, height, format, hasAlpha],
      [1200, 630, "png", false],
      card.section,
    );
    assert.ok(!images.some((previous) => png.equals(previous)), card.section);
    images.push(png);
  }
});

test("the game uses the shared cover without a locale-specific overlay", async () => {
  const png = await renderOGPng({ section: "quiet-north" });
  const expected = await sharp("src/games/quiet-north/assets/cover.webp")
    .resize(1200, 630)
    .removeAlpha()
    .raw()
    .toBuffer();
  assert.ok((await sharp(png).raw().toBuffer()).equals(expected));
});
