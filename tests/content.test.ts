import { test } from "node:test";
import sharp from "sharp";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import {
  matchesDateRange,
  parseFilterValues,
  normalizeText,
  scoreItem,
  filterItems,
  sortItems,
  paginateItems,
  isInvertedDateRange,
  getListViewClasses,
} from "../src/utils/list.ts";
import { validateSearchEntries } from "../src/utils/search-index.ts";
import { serializeJsonLd } from "../src/utils/serialize.ts";
import {
  resolveSEOData,
  resolveArticleSection,
  getAlternateUrls,
} from "../src/utils/seo.ts";
import { SITE } from "../src/config/site.ts";
import { ogDesignBySection } from "../src/config/og.ts";
import { ui, locales } from "../src/i18n/ui.ts";

test("manifest and preview assets match the current homepage cover and profile", async () => {
  const manifest = JSON.parse(readFileSync("public/site.webmanifest", "utf8"));
  assert.equal(manifest.name, SITE.title);
  assert.equal(manifest.description, SITE.description);
  const cover = readFileSync("src/assets/images/projects/my-portfolio.webp");
  const { width, height } = await sharp(cover).metadata();
  const preview = manifest.screenshots.find(
    (item: { src: string }) => item.src === "/screenshot.webp",
  );
  assert.equal(preview?.sizes, `${width}x${height}`);
  assert.ok(
    cover.equals(readFileSync("public/screenshot.webp")),
    "Run pnpm generate-assets to refresh the PWA screenshot",
  );
});

test("vercel.json CSP enforces strict portfolio-only script-src without unsafe-inline or inside-link proxy rewrites", () => {
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
  const baseRule = vercel.headers.find(
    (h: { source: string }) => h.source === "/(.*)",
  );
  assert.ok(baseRule, "Baseline /(.*) header rule must exist");
  const cspHeader = baseRule.headers.find(
    (h: { key: string; value: string }) => h.key === "Content-Security-Policy",
  );
  assert.ok(cspHeader, "Baseline CSP header must exist");
  const scriptSrc = cspHeader.value
    .split(";")
    .map((s: string) => s.trim())
    .find((s: string) => s.startsWith("script-src "));
  assert.ok(scriptSrc, "Baseline script-src directive must exist");
  assert.ok(
    !scriptSrc.includes("'unsafe-inline'"),
    "Portfolio baseline script-src must not allow unsafe-inline",
  );
  assert.ok(
    !JSON.stringify(vercel).includes("inside-link.vercel.app"),
    "vercel.json must not reference inside-link.vercel.app",
  );
  assert.equal(
    vercel.rewrites,
    undefined,
    "vercel.json must not define reverse-proxy rewrites",
  );
  const cvRule = vercel.headers.find(
    (h: { source: string }) => h.source === "/cv/(.*)",
  );
  assert.ok(cvRule, "CV /cv/(.*) header rule must exist");
  const robotsHeader = cvRule.headers.find(
    (h: { key: string; value: string }) => h.key === "X-Robots-Tag",
  );
  assert.ok(robotsHeader, "CV X-Robots-Tag header must exist");
  assert.equal(robotsHeader.value, "noindex, nofollow");

  assert.ok(
    Array.isArray(vercel.redirects),
    "vercel.json redirects must exist",
  );
  for (const locale of ["es", "de", "ja", "ru"]) {
    const rule = vercel.redirects.find(
      (r: {
        source: string;
        destination: string;
        permanent: boolean;
        has?: Array<{ type: string; key: string; value: string }>;
      }) =>
        r.source === "/" &&
        r.destination === `/${locale}/` &&
        r.permanent === false &&
        r.has?.some(
          (h) =>
            h.type === "header" &&
            h.key === "accept-language" &&
            new RegExp(h.value).test(`${locale}-XX,en;q=0.8`),
        ),
    );
    assert.ok(rule, `Edge accept-language redirect for /${locale}/ must exist`);
  }
  const fallbackRedirect = vercel.redirects.at(-1);
  assert.deepEqual(fallbackRedirect, {
    source: "/",
    destination: "/en/",
    permanent: false,
  });
});

test("getReadingPaths localizes all reading paths across all supported locales", async () => {
  const { getReadingPaths } = await import("../src/data/series.ts");
  const enPaths = getReadingPaths("en");
  assert.equal(enPaths.length, 3);
  for (const locale of locales) {
    const localizedPaths = getReadingPaths(locale);
    assert.equal(localizedPaths.length, enPaths.length);
    for (let i = 0; i < enPaths.length; i++) {
      assert.equal(localizedPaths[i].id, enPaths[i].id);
      assert.ok(localizedPaths[i].title.length > 0);
      assert.ok(localizedPaths[i].description.length > 20);
      assert.ok(localizedPaths[i].prerequisites.length > 10);
      if (locale !== "en") {
        assert.notEqual(
          localizedPaths[i].title,
          enPaths[i].title,
          `${locale}: reading path "${enPaths[i].id}" title must be translated`,
        );
      }
    }
  }
});

test("multiword tags survive serialization without partial matches", () => {
  const tags = parseFilterValues(
    JSON.stringify(["Penetration Testing", "Web"]),
  );
  assert.ok(tags.includes("penetration testing"));
  assert.ok(!tags.includes("testing"));
  assert.deepEqual(parseFilterValues("frontend"), ["frontend"]);
});

test("yesterday excludes today and uses calendar boundaries", () => {
  const now = new Date("2026-10-21T15:30:00Z");
  assert.ok(matchesDateRange("2026-10-20", "yesterday", "", "", now));
  assert.ok(!matchesDateRange("2026-10-21", "yesterday", "", "", now));
  assert.ok(!matchesDateRange("2026-10-19", "yesterday", "", "", now));
  assert.ok(!matchesDateRange("2026-10-22", "week", "", "", now));
});

test("custom dates include the whole end day and reject reversed ranges", () => {
  assert.ok(
    matchesDateRange(
      "2026-10-21T23:59:59.999Z",
      "custom",
      "2026-10-20",
      "2026-10-21",
    ),
  );
  assert.ok(
    !matchesDateRange("2026-10-22", "custom", "2026-10-20", "2026-10-21"),
  );
  assert.ok(
    !matchesDateRange("2026-10-21", "custom", "2026-10-22", "2026-10-20"),
  );
});

test("JSON-LD cannot terminate its script element", () => {
  const value = { title: "</script><script>alert(1)</script>" };
  const encoded = serializeJsonLd(value);
  assert.ok(!encoded.includes("<"));
  assert.deepEqual(JSON.parse(encoded), value);
});

test("isPublished excludes drafts and respects calendar day boundaries", async () => {
  const { isPublished } = await import("../src/utils/blog.ts");
  const now = new Date("2026-10-22T14:00:00Z");

  // Drafts are always excluded
  assert.ok(!isPublished({ draft: true, date: new Date("2026-10-20") }, now));

  // Past dates are published
  assert.ok(isPublished({ draft: false, date: new Date("2026-10-21") }, now));

  // Later today (timezone differences within same day) is published
  assert.ok(
    isPublished({ draft: false, date: new Date("2026-10-22T22:00:00Z") }, now),
  );

  // Future dates (tomorrow or beyond) are withheld
  assert.ok(
    !isPublished({ draft: false, date: new Date("2026-10-24T00:00:00Z") }, now),
  );
});

test("resolveSEOData deduplicates redundant author suffix and resolves localized articleSection", () => {
  assert.equal(SITE.jobTitle, "Software and Systems Engineer");
  for (const locale of locales) {
    assert.equal(
      SITE.cv[locale],
      `/cv/cv_${locale}.pdf`,
      `CV URL must exist for locale ${locale}`,
    );
    assert.ok(
      !ui[locale]["home.subtitle"].includes("Full Stack"),
      `Locale ${locale} subtitle must not use legacy Full Stack title`,
    );
  }

  const seoArticle = resolveSEOData(
    {
      title:
        "My Final Project: Penetration Testing with OWASP - Cristian Arando",
      type: "article",
      tags: ["Cybersecurity", "OWASP"],
    },
    new URL("https://cristianarando.dev/en/blog/my-final-project/"),
    "en",
  );
  assert.equal(
    seoArticle.title,
    "My Final Project: Penetration Testing with OWASP | Blog | Cristian Arando",
  );
  assert.equal(seoArticle.articleSection, "Cybersecurity");
  assert.equal(
    seoArticle.imageUrl,
    `https://cristianarando.dev/og/en/blog/my-final-project.png?v=2-${ogDesignBySection.article}`,
  );

  assert.equal(
    resolveArticleSection(undefined, ["Literature", "Dostoevsky"], "es"),
    "Literatura",
  );
  assert.equal(
    resolveArticleSection(undefined, ["Philosophy", "Logic"], "de"),
    "Philosophie",
  );
  assert.equal(
    resolveArticleSection(undefined, ["Web Development"], "ja"),
    "テクノロジー",
  );

  const alts = getAlternateUrls(
    "/en/blog/strategic-pessimism/",
    ["en", "es"],
    "https://cristianarando.dev",
  );
  assert.deepEqual(alts, [
    {
      lang: "en",
      url: "https://cristianarando.dev/en/blog/strategic-pessimism/",
    },
    {
      lang: "es",
      url: "https://cristianarando.dev/es/blog/strategic-pessimism/",
    },
  ]);
});

test("normalizeText and scoreItem support diacritic-insensitive multi-token search and relevance ranking", () => {
  assert.equal(
    normalizeText("Pruebas de Penetración y Lógica"),
    "pruebas de penetracion y logica",
  );

  const titleMatch = scoreItem(
    {
      name: "Pruebas de Penetración con OWASP",
      description: "Evaluación de seguridad",
      tags: "ciberseguridad owasp",
    },
    "penetracion owasp",
  );
  const descMatch = scoreItem(
    {
      name: "Otro artículo general",
      description: "Menciona pruebas de penetracion y owasp en el texto",
      tags: "general",
    },
    "penetracion owasp",
  );
  const nonMatch = scoreItem(
    {
      name: "Pruebas de Penetración",
      description: "Sin el segundo token",
      tags: "ciberseguridad",
    },
    "penetracion kubernetes",
  );

  assert.ok(
    titleMatch > descMatch,
    "Title/tag match must outrank description match",
  );
  assert.ok(descMatch > 0, "Description match must have positive score");
  assert.equal(nonMatch, 0, "Missing token must score 0");
});

test("validateSearchEntries filters malformed entries and enforces same-origin relative paths", () => {
  assert.throws(() => validateSearchEntries({ not: "an array" }));
  const validated = validateSearchEntries([
    {
      title: "Valid Entry",
      text: "Some body text",
      url: "/en/blog/my-final-project/",
      lang: "en",
      kind: "articles",
    },
    {
      title: "Protocol-relative attack",
      text: "Bad url",
      url: "//evil.example/xss",
      lang: "en",
      kind: "articles",
    },
    {
      title: "Missing fields",
      url: "/en/",
    },
  ]);
  assert.equal(validated.length, 1);
  assert.equal(validated[0].title, "Valid Entry");
});

test("getReadTime calibrates reading speed for Japanese vs alphabetic scripts", async () => {
  const { getReadTime } = await import("../src/utils/blog.ts");
  const jaText = "これは日本語のテスト文章です。".repeat(45);
  const enText = "word ".repeat(300);
  assert.equal(getReadTime(jaText, "ja"), 1);
  assert.equal(getReadTime(enText, "en"), 2);
});

test("README.md and CONTRIBUTING.md local links and documented pnpm scripts exist", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const scripts = new Set(Object.keys(pkg.scripts || {}));
  for (const docFile of ["README.md", "CONTRIBUTING.md"]) {
    const content = readFileSync(docFile, "utf8");
    const linkRegex = /\[[^\]]+\]\(([^)]+)\)/g;
    for (const match of content.matchAll(linkRegex)) {
      const target = match[1].split("#")[0].trim();
      if (
        !target ||
        target.startsWith("http://") ||
        target.startsWith("https://") ||
        target.startsWith("mailto:")
      ) {
        continue;
      }
      assert.ok(
        existsSync(target),
        `${docFile}: linked path "${target}" must exist on disk`,
      );
    }
    const cmdRegex = /`pnpm ([a-z0-9:-]+)`/g;
    for (const match of content.matchAll(cmdRegex)) {
      const cmd = match[1];
      if (["install", "astro", "run", "audit"].includes(cmd)) continue;
      assert.ok(
        scripts.has(cmd),
        `${docFile}: documented command "pnpm ${cmd}" must exist in package.json scripts`,
      );
    }
  }
});

test("skills keep Languages strictly to programming languages, categorize HTML/CSS under Frontend, and match the exact backend inventory", async () => {
  for (const locale of locales) {
    const mod = (await import(`../src/i18n/locales/${locale}/skills.ts`)) as {
      skills: Array<{ id: string; items: string[] }>;
    };
    const languages = mod.skills.find((c) => c.id === "languages");
    const frontend = mod.skills.find((c) => c.id === "frontend");
    const backend = mod.skills.find((c) => c.id === "backend");
    assert.ok(languages, `${locale}: languages category exists`);
    assert.ok(frontend, `${locale}: frontend category exists`);
    assert.ok(backend, `${locale}: backend category exists`);
    for (const forbidden of ["HTML", "CSS", "SQL", "Bash"]) {
      assert.ok(
        !languages.items.includes(forbidden),
        `${locale}: "${forbidden}" must not be listed under languages`,
      );
    }
    assert.ok(
      frontend.items.includes("HTML") && frontend.items.includes("CSS"),
      `${locale}: HTML/CSS must be listed under frontend`,
    );
    assert.ok(
      !frontend.items.includes("Redux"),
      `${locale}: Redux must not be listed under frontend`,
    );
    assert.ok(
      !backend.items.includes("Flask"),
      `${locale}: Flask must not be listed under backend`,
    );
    assert.deepEqual(backend.items, ["NestJS", "FastAPI", "Express"], locale);
    assert.deepEqual(
      mod.skills.find((c) => c.id === "databases")?.items,
      ["PostgreSQL", "Redis", "MongoDB", "SQLite"],
      locale,
    );
    assert.deepEqual(
      mod.skills.find((c) => c.id === "security")?.items,
      ["OWASP", "OWASP API"],
      locale,
    );
  }

  const { projectCatalog } = await import("../src/data/projects.ts");
  const categories = new Map(projectCatalog.map((p) => [p.id, p.category]));
  assert.equal(categories.get("crowdsafe-physics"), "scientific");
  assert.equal(categories.get("kerr-spacetime-workstation"), "scientific");
  assert.equal(categories.get("fluenttube"), "ai");
  for (const locale of locales) {
    assert.ok(ui[locale]["projects.scientific"]);
    assert.ok(ui[locale]["projects.ai"]);
  }
});

test("all blog posts declare valid editorial category frontmatter across all locales", () => {
  const validCategories = new Set([
    "technology",
    "security",
    "philosophy",
    "literature",
  ]);
  for (const locale of locales) {
    const dir = path.join("src/content/blog", locale);
    const files = readdirSync(dir).filter((f) => f.endsWith(".mdx"));
    assert.equal(files.length, 8, `${locale}: expected 8 blog posts`);
    for (const file of files) {
      const content = readFileSync(path.join(dir, file), "utf8");
      const match = content.match(/^category:\s*([a-z]+)/m);
      assert.ok(match, `${locale}/${file}: missing category frontmatter`);
      assert.ok(
        validCategories.has(match[1]),
        `${locale}/${file}: invalid category "${match[1]}"`,
      );
    }
  }
});

test("pure list helpers filter, sort, paginate, and flag inverted custom date ranges", () => {
  assert.ok(isInvertedDateRange("custom", "2026-10-25", "2026-10-20"));
  assert.ok(!isInvertedDateRange("custom", "2026-10-20", "2026-10-25"));
  assert.ok(!isInvertedDateRange("all", "2026-10-25", "2026-10-20"));

  const records = [
    {
      item: "desc-only",
      name: "general essay",
      description: "discusses owasp security controls",
      tech: "",
      tags: "[]",
      filterValues: ["systems"],
      featured: false,
      date: "2025-01-01",
    },
    {
      item: "title-match",
      name: "owasp penetration testing",
      description: "guide",
      tech: "",
      tags: '["owasp"]',
      filterValues: ["owasp"],
      featured: false,
      date: "2024-09-20",
    },
  ];

  const filtered = filterItems(records, {
    query: "owasp",
    filter: "all",
    dateRange: "all",
    startDate: "",
    endDate: "",
    hasFeatured: true,
  });
  const sorted = sortItems(filtered, "relevance", true, "en");
  assert.equal(sorted[0].item, "title-match");

  const page1 = paginateItems(sorted, 1, 1);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.currentPage, 1);
  assert.equal(page1.pageItems.length, 1);

  const overflow = paginateItems(sorted, 99, 1);
  assert.equal(overflow.currentPage, 2);

  const blogClasses = getListViewClasses("blog");
  assert.ok(blogClasses.gridCardClass.includes("blog-card"));
  const projectClasses = getListViewClasses("project");
  assert.ok(projectClasses.gridCardClass.includes("project-card"));
  assert.match(blogClasses.gridContainerClass, /\bmd:grid-cols-2\b/);
  assert.doesNotMatch(projectClasses.gridContainerClass, /\bmd:grid-cols-2\b/);
  assert.match(projectClasses.gridContainerClass, /\bcatalog:grid-cols-3\b/);
});

test("InsideLink remains decoupled while SITE.links, footer translations, and project catalog stay aligned", async () => {
  assert.equal(SITE.links, "https://links.cristianarando.dev");
  assert.equal(SITE.social.linkedin, "https://linkedin.com/in/cristianarando");
  assert.equal(SITE.social.github, "https://github.com/cristianarando");
  assert.ok(
    !existsSync("public/links-manifest.json"),
    "portfolio must not generate or store public/links-manifest.json",
  );
  for (const locale of locales) {
    assert.ok(
      ui[locale]["footer.links"].trim().length > 0,
      `${locale}: footer.links translation must be non-empty`,
    );
  }
  const { projectCatalog } = await import("../src/data/projects.ts");
  const insideLink = projectCatalog.find((p) => p.id === "inside-link");
  assert.ok(insideLink, "inside-link entry must exist in projectCatalog");
  assert.equal(insideLink.live, SITE.links);
});

test("localized case studies each offer a concrete flow and a distinct next check", async () => {
  const { projectCatalog } = await import("../src/data/projects.ts");
  const { getCaseStudy } = await import("../src/data/case-studies.ts");
  const { fluenttubeByLang } = await import("../src/i18n/fluenttube.ts");
  const { getArchitectureFlow } =
    await import("../src/data/architecture-flows.ts");
  for (const lang of ["es", "en", "de", "ja", "ru"] as const) {
    const checks = new Set<string>();
    for (const { id } of projectCatalog) {
      const study = getCaseStudy(id, lang);
      const extra = id === "fluenttube" ? fluenttubeByLang[lang] : undefined;
      const check = extra?.validateNext ?? study.validateNext;
      assert.ok(check?.trim(), `${lang}/${id} needs a verification step`);
      assert.ok(
        extra?.requestFlow ||
          study.requestFlow ||
          getArchitectureFlow(id, lang),
        `${lang}/${id} needs a flow`,
      );
      checks.add(check!);
    }
    assert.equal(checks.size, projectCatalog.length);
  }
});
