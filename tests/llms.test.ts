import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  assertNoSecretLeak,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildPortfolioJson,
  type LlmsArticle,
} from "../src/utils/llms.ts";
import { projectCatalog } from "../src/data/projects.ts";
import { home } from "../src/i18n/locales/en/home.ts";

const samplePosts: LlmsArticle[] = [
  {
    slug: "strategic-pessimism",
    title: "Strategic Pessimism in Engineering",
    description:
      "Designing resilient distributed systems by bounding worst-case failure modes first.",
    date: new Date("2026-06-15"),
    tags: ["Architecture", "Reliability"],
    category: "technology",
  },
];

test("assertNoSecretLeak rejects forbidden easter-egg tokens", () => {
  assert.doesNotThrow(() =>
    assertNoSecretLeak("Clean Astro SSG and Hybrid RAG documentation."),
  );
  for (const forbidden of [
    "secret monolith portal",
    "Quasar Alpha signal",
    "ratio 1:4:9",
    "year 2001 homage",
  ]) {
    assert.throws(() => assertNoSecretLeak(forbidden));
  }
});

test("the public introduction points to personal projects and keeps the SEO alias in JSON-LD", () => {
  const text = buildLlmsTxt(samplePosts).split("## Profile and references")[0];
  assert.ok(
    text.includes("Cristian Arando is a Software and Systems Engineer"),
  );
  assert.ok(text.includes("Cochabamba, Bolivia"));
  assert.ok(text.includes(`> ${home["about.p3"]}`));
  assert.match(
    text,
    /intellectual curiosity, albeit with the occasional suspicion/,
  );
  for (const path of [
    "projects/crowdsafe-physics",
    "projects/fluenttube",
    "projects/kerr-spacetime-workstation",
    "blog/strategic-pessimism",
    "blog/my-bookshelf",
  ]) {
    assert.ok(text.includes(`https://cristianarando.dev/en/${path}/`), path);
  }
  assert.doesNotMatch(text, /Quecaña|remote opportunities|hiring/i);
});

test("buildLlmsTxt, buildLlmsFullTxt, and buildPortfolioJson include all 11 projects and leak zero secrets", () => {
  const profileMarkdown = readFileSync(
    "src/data/digital-twin-profile.md",
    "utf8",
  );
  const adrMarkdown = readFileSync("docs/adr/001-portfolio-rag.md", "utf8");

  const llmsTxt = buildLlmsTxt(samplePosts);
  assert.match(llmsTxt, /^# Cristian Arando/m);
  assert.match(llmsTxt, /https:\/\/cristianarando\.dev\/llms-full\.txt/);
  assert.match(llmsTxt, /https:\/\/cristianarando\.dev\/portfolio\.json/);
  assert.match(llmsTxt, /my-portfolio/);
  assert.equal(/monolith|quasar alpha|1:4:9|\b2001\b/i.test(llmsTxt), false);

  const llmsFullTxt = buildLlmsFullTxt(
    samplePosts,
    profileMarkdown,
    adrMarkdown,
  );
  assert.match(llmsFullTxt, /## Engineering Case Studies \(11\)/);
  assert.match(llmsFullTxt, /## Workstation Blueprint/);
  assert.match(llmsFullTxt, /ADR 001/);
  assert.equal(/<!--/.test(llmsFullTxt), false);
  assert.equal(
    /monolith|quasar alpha|1:4:9|\b2001\b/i.test(llmsFullTxt),
    false,
  );

  const snapshot = buildPortfolioJson(samplePosts);
  assert.equal(snapshot.schemaVersion, "1.0");
  assert.equal(snapshot.projects.length, projectCatalog.length);
  assert.equal(snapshot.projects.length, 11);
  assert.equal(snapshot.articles.length, 1);
  assert.ok(snapshot.projects.some((p) => p.id === "my-portfolio"));
});
