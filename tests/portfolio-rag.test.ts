import { cases as ragCases } from "../scripts/rag-cases.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SITE } from "../src/config/site.ts";
import {
  articlePassages,
  canonicalCorpus,
  corpusFor,
  corpusVersion,
  passageHash,
  ragLocales,
  type Passage,
} from "../src/lib/portfolio-rag/corpus.ts";
import { localizeEvidence } from "../src/lib/portfolio-rag/localize.ts";
import {
  buildLexicalIndex,
  cosine,
  fuse,
  lexicalRank,
  mentionedProjects,
  pickEvidence,
  resolveFollowUp,
  semanticRank,
  tokens,
} from "../src/lib/portfolio-rag/retrieve.ts";
import {
  makeAssistant,
  verifyClaims,
} from "../src/lib/portfolio-rag/service.ts";
import {
  createRateLimiter,
  makePost,
  slidingWindow,
} from "../src/lib/portfolio-rag/http.ts";
import {
  geminiProvider,
  dimensions,
  retryAfter,
  type RagProvider,
} from "../src/lib/portfolio-rag/gemini.ts";
import { ProviderRateLimit } from "../src/lib/portfolio-rag/provider.ts";
import {
  dequantizeVector,
  quantizeVector,
  type VectorSnapshot,
} from "../src/lib/portfolio-rag/vectors.ts";

const profileMarkdown = readFileSync(
  "src/data/digital-twin-profile.md",
  "utf8",
);
const en = canonicalCorpus(profileMarkdown);
const vector = (i: number) =>
  Array.from({ length: dimensions }, (_, n) => (n === i ? 1 : 0));
const quote = (p: Passage) => p.text.slice(0, 68);

function fake(overrides: Partial<RagProvider> = {}): RagProvider {
  return {
    embeddingModelId: "fake-embed-v1",
    embedDocuments: async (passages) =>
      passages.map((p) => vector(p.entity === "fluenttube" ? 1 : 2)),
    embedQuery: async () => vector(1),
    generate: async (_q, _lang, evidence) => ({
      status: "answered",
      claims: [
        {
          text: "Uses local files.",
          sourceId: evidence[0].id,
          quote: quote(evidence[0]),
        },
      ],
    }),
    ...overrides,
  };
}

test("canonical English corpus includes SITE contacts, personal profile, safe URLs, and localizes chips across 5 locales", () => {
  assert.equal(new Set(en.map((p) => p.id)).size, en.length);
  assert.equal(
    corpusVersion(en),
    corpusVersion(corpusFor("es", profileMarkdown)),
  );
  assert.equal(
    /monolith|quasar alpha|1:4:9|\b2001\b/i.test(profileMarkdown),
    false,
    "extended profile must not leak the monolith easter egg or 2001 reference",
  );

  for (const p of en) {
    assert.equal(p.locale, "en");
    if (p.href !== undefined) {
      assert.match(
        p.href,
        /^\/en\/(?:projects\/(?:[a-z0-9-]+\/)?|uses\/|bookshelf\/|#(?:about|experience|skills|credentials)|#(?:experience|skills|academic|credentials?|language)-[a-z0-9-]+)$/,
      );
    }
    if (p.kind === "contact") {
      assert.equal(p.href, undefined);
      assert.equal(/https?:\/\//i.test(p.text), false, p.id);
      assert.match(p.text, /\b(?:my|i)\b/i, p.id);
      assert.equal(/\bcristian\b/i.test(p.text), false, p.id);
    }
  }
  assert.match(profileMarkdown, /Favourite/);
  const favAuthorPassage = en.find(
    (p) => p.entity === "profile-favourite-author-impactful-books",
  )!;
  assert.equal(
    localizeEvidence(
      {
        id: favAuthorPassage.id,
        entity: favAuthorPassage.entity,
        title: favAuthorPassage.title,
        href: favAuthorPassage.href,
        section: favAuthorPassage.section,
        quote: favAuthorPassage.text,
      },
      "en",
    ).title,
    "Bookshelf",
  );

  const overview = en.find((p) => p.entity === "contact-overview")!;
  assert.equal(overview.links?.linkedin, SITE.social.linkedin);
  assert.equal(overview.links?.github, SITE.social.github);
  assert.equal(overview.links?.email, `mailto:${SITE.email}`);
  assert.equal(overview.links?.linksHub, SITE.links);
  assert.equal(overview.links?.cv, SITE.cv.en);

  const fluent = en.find((p) => p.entity === "fluenttube")!;
  assert.equal(
    fluent.links?.github,
    "https://github.com/cristianarando/fluenttube",
  );

  const localizedEs = localizeEvidence(
    {
      id: overview.id,
      entity: overview.entity,
      title: overview.title,
      section: overview.section,
      quote: overview.text,
      links: overview.links,
    },
    "es",
  );
  assert.equal(localizedEs.links?.cv, SITE.cv.es);
  assert.notEqual(localizedEs.title, overview.title);

  const localizedFluentJa = localizeEvidence(
    {
      id: fluent.id,
      entity: fluent.entity,
      title: fluent.title,
      href: fluent.href,
      section: fluent.section,
      quote: fluent.text,
      links: fluent.links,
    },
    "ja",
  );
  assert.equal(localizedFluentJa.href, "/ja/projects/fluenttube/");
  assert.notEqual(localizedFluentJa.title, fluent.title);
});

test("lexical retrieval works across Latin, Cyrillic, and Japanese scripts", () => {
  assert.equal(
    lexicalRank(
      en,
      "¿Qué construyó Cristian para aprender inglés con YouTube?",
    )[0]?.passage.entity,
    "fluenttube",
  );
  assert.equal(
    lexicalRank(en, "CrowdSafe")[0]?.passage.entity,
    "crowdsafe-physics",
  );
  assert.equal(
    lexicalRank(en, "¿Qué día será el próximo eclipse solar?").length,
    0,
  );
  assert.equal(
    lexicalRank(en, "Wie funktioniert FluentTube?", "en")[0]?.passage.entity,
    "fluenttube",
  );
  assert.equal(
    lexicalRank(en, "Как работает проект FluentTube?", "en")[0]?.passage.entity,
    "fluenttube",
  );
  assert.equal(
    lexicalRank(en, "FluentTubeはどのように動きますか？", "en")[0]?.passage
      .entity,
    "fluenttube",
  );

  // Japanese dakuten must survive tokenization (e.g., プロジェクト, 開発環境)
  const jaTokens = tokens("プロジェクトの開発環境", "ja");
  assert.ok(jaTokens.includes("プロジェクト"));
  assert.ok(jaTokens.includes("開発"));
});

test("cross-category queries and accented project names are not blinded by hard scope", () => {
  const fastApiMatches = lexicalRank(
    en,
    "What experience does Cristian have with FastAPI?",
    "en",
  );
  const entities = pickEvidence(
    fastApiMatches,
    "What experience does Cristian have with FastAPI?",
    5,
  ).map((p) => p.entity);
  assert.ok(
    entities.includes("fluenttube") || entities.includes("crowdsafe-physics"),
  );

  const accented = mentionedProjects(
    en,
    "¿Qué hizo en Maxi Básquet y OneLink?",
  );
  assert.ok(accented.has("maxi-basquet"));
  assert.ok(accented.has("onelink-saas"));
});

test("cosine validates shape and hybrid rank keeps explicitly named projects represented", () => {
  assert.equal(cosine([1], [1, 2]), -1);
  assert.equal(cosine([0, 0], [1, 0]), -1);
  assert.ok(cosine([2, 2], [4, 4]) > 0.99);
  const q = "¿En qué se diferencian CrowdSafe y Kerr?";
  const ranking = fuse(
    [
      lexicalRank(en, q),
      semanticRank(
        en,
        en.map((p) => vector(p.entity === "crowdsafe-physics" ? 2 : 3)),
        vector(2),
      ),
    ],
    30,
    q,
  );
  const chosen = pickEvidence(ranking, q, 4).map((p) => p.entity);
  assert.ok(
    chosen.includes("crowdsafe-physics") &&
      chosen.includes("kerr-spacetime-workstation"),
  );
  assert.equal(
    new Set(fuse([ranking, ranking]).map((x) => x.passage.id)).size,
    ranking.length,
  );
});

test("Int8 quantization preserves high cosine similarity and snapshot skips runtime embedDocuments", async () => {
  const sampleVec = Array.from(
    { length: 64 },
    (_, idx) => Math.sin(idx * 0.37) * 0.25,
  );
  const quantized = quantizeVector(sampleVec);
  const restored = dequantizeVector(quantized, 64)!;
  assert.ok(restored);
  assert.ok(cosine(sampleVec, restored) > 0.998);

  const smallCorpus = en.slice(0, 3);
  const snapshot: VectorSnapshot = {
    model: "fake-embed-v1",
    dimensions: 64,
    entries: Object.fromEntries(
      smallCorpus.map((p, i) => [
        passageHash(p),
        quantizeVector(
          Array.from({ length: 64 }, (_, n) => Number(n === i + 1)),
        ),
      ]),
    ),
  };

  let embedDocsCalls = 0;
  const ask = makeAssistant(
    fake({
      embedDocuments: async () => {
        embedDocsCalls++;
        throw new Error("Should not embed when snapshot covers corpus");
      },
      embedQuery: async () =>
        Array.from({ length: 64 }, (_, n) => Number(n === 1)),
    }),
    {
      getCorpus: () => smallCorpus,
      getLexicalIndex: () => buildLexicalIndex(smallCorpus, "en"),
      vectorSnapshot: snapshot,
    },
  );
  const res = await ask("Microstore", "en");
  assert.equal(res.mode, "hybrid-rag");
  assert.equal(embedDocsCalls, 0);
});

test("verifyClaims normalizes typography back to canonical quote slices and preserves valid claims", () => {
  const passage: Passage = {
    ...en[0],
    text: "I’m Cristian — building software systems cleanly.",
  };
  const verified = verifyClaims(
    {
      status: "answered",
      claims: [
        {
          text: "Cristian builds software systems cleanly.",
          sourceId: passage.id,
          // Straight apostrophe, regular hyphen, and outer quotes
          quote: '"I\'m Cristian - building software systems cleanly."',
        },
        {
          text: "Contains bad URL https://evil.example",
          sourceId: passage.id,
          quote: "building software systems cleanly",
        },
        {
          text: "Fabricated quote claim",
          sourceId: passage.id,
          quote: "completely invented text never in passage",
        },
      ],
    },
    [passage],
  );
  assert.equal(verified?.length, 1);
  assert.equal(
    verified?.[0].quote,
    "I’m Cristian — building software systems cleanly.",
  );

  assert.equal(
    verifyClaims(
      {
        status: "answered",
        claims: [
          {
            text: "Bad source",
            sourceId: en[1].id,
            quote: quote(passage),
          },
        ],
      },
      [passage],
    ),
    null,
  );
});

test("multi-turn follow-up resolves pronouns without bypassing private-question gate", async () => {
  const q1 = "How does FluentTube work?";
  const q2 = "Is it open source?";
  const follow = resolveFollowUp(
    q2,
    [{ question: q1, entities: ["fluenttube"] }],
    en,
    "en",
  );
  assert.ok(follow.carriedEntities.has("fluenttube"));
  assert.ok(follow.retrievalQuery.includes("FluentTube"));

  const ask = makeAssistant();
  const reply = await ask(q2, "en", undefined, {
    history: [{ question: q1, entities: ["fluenttube"] }],
  });
  assert.equal(reply.sources[0]?.entity, "fluenttube");
  assert.equal(
    reply.sources[0]?.links?.github,
    "https://github.com/cristianarando/fluenttube",
  );

  const gated = await ask("What is your hourly rate?", "en", undefined, {
    history: [{ question: q1, entities: ["fluenttube"] }],
  });
  assert.equal(gated.status, "insufficient_evidence");
  assert.deepEqual(gated.sources, []);
});

test("bookshelf and article evidence preserve blockquotes, notes, locale, and publication rules", async () => {
  const article = {
    slug: "evidence-ledger",
    title: "Evidence Ledger",
    description: "A reproducible evaluation of citations.",
    lang: "en",
    draft: false,
    tags: ["science"],
    date: new Date("2026-04-01"),
    body: "## Core Argument\n> Quotes in essays must not be deleted by preprocessing.\n- [x] _The Republic_ — Plato",
    faq: [
      {
        question: "Does it support open data?",
        answer: "Yes, it uses a documented public corpus.",
      },
    ],
  };
  const shelf = {
    slug: "my-bookshelf",
    title: "My Bookshelf",
    description: "Books read and planned.",
    lang: "en",
    draft: false,
    tags: ["books"],
    date: new Date("2026-04-01"),
    body: "## Philosophy\n**Plato**\n- [x] _The Republic_\n- [ ] _Laws_",
  };
  const notable = {
    slug: "my-most-notable-reads",
    title: "My Most Notable Reads",
    description: "Notable notes.",
    lang: "en",
    draft: false,
    tags: ["books"],
    date: new Date("2026-04-01"),
    body: "- **The Republic** — _Plato_\n  > Essential dialogue on justice.",
  };

  const articles = articlePassages(
    [
      article,
      shelf,
      notable,
      { ...article, slug: "unpublished", draft: true },
      { ...article, slug: "future", date: new Date("2099-01-01") },
      { ...article, slug: "other-language", lang: "es" },
    ],
    "en",
    new Date("2026-04-12"),
  );
  assert.ok(
    articles.some(
      (p) =>
        p.entity === "article-evidence-ledger" &&
        p.text.includes("Quotes in essays must not be deleted"),
    ),
  );
  assert.ok(
    articles.some(
      (p) =>
        p.kind === "book" &&
        p.href === "/en/bookshelf/" &&
        p.text.includes("Essential dialogue on justice"),
    ),
  );
});

test("createRateLimiter isolates visitors by hashed IP while honoring global ceiling", () => {
  let now = 1000;
  const reserve = createRateLimiter({
    perIpLimit: 2,
    globalLimit: 5,
    period: 60_000,
    now: () => now,
  });
  assert.equal(reserve("203.0.113.10"), 0);
  assert.equal(reserve("203.0.113.10"), 0);
  assert.equal(reserve("203.0.113.10"), 60);
  // Another visitor is NOT blocked by the first visitor!
  assert.equal(reserve("198.51.100.42"), 0);
  assert.equal(reserve("198.51.100.42"), 0);
  assert.equal(reserve("192.0.2.99"), 0);
  // Global ceiling (5) hit:
  assert.equal(reserve("192.0.2.100"), 60);
  now += 60_000;
  assert.equal(reserve("203.0.113.10"), 0);
});

test("slidingWindow and ProviderRateLimit still enforce cooldown timing", async () => {
  let now = 100;
  const reserve = slidingWindow(5, 60000, () => now);
  const ask = makeAssistant(fake(), { reserve });
  for (let i = 0; i < 5; i++) {
    assert.equal((await ask("FluentTube", "en")).status, "answered");
  }
  assert.deepEqual((await ask("FluentTube", "en")).notice, {
    kind: "rate_limited",
    retryAfterSeconds: 60,
  });
  now += 60000;
  assert.equal((await ask("FluentTube", "en")).mode, "hybrid-rag");

  const provider = makeAssistant(
    fake({
      embedQuery: async () => {
        throw new ProviderRateLimit(19);
      },
    }),
  );
  const result = await provider("FluentTube", "en");
  assert.deepEqual(result.notice, {
    kind: "rate_limited",
    retryAfterSeconds: 19,
  });
  assert.equal(result.status, "matches");
});

test("handler validates 5 locales, bounded history, origin, and payload size", async () => {
  const req = (body: unknown, origin = "https://test.example") =>
    new Request("https://test.example/api/portfolio-chat/", {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify(body),
    });
  const post = makePost(makeAssistant());
  assert.equal(
    (
      await post(
        req(
          { question: "FluentTube", locale: "en" },
          "https://elsewhere.example",
        ),
      )
    ).status,
    403,
  );
  assert.equal(
    (await post(req({ question: "X".repeat(3200), locale: "en" }))).status,
    400,
  );
  assert.equal((await post(req({ question: "X", locale: "fr" }))).status, 400);
  assert.equal(
    (
      await post(
        req({
          question: "X",
          locale: "es",
          history: [{ question: "A", entities: ["bad entity!"] }],
        }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await post(
        req({
          question: "X",
          locale: "es",
          history: [
            { question: "1", answer: "a1" },
            { question: "2" },
            { question: "3" },
            { question: "4" },
            { question: "5" },
            { question: "6" },
            { question: "7" },
          ],
        }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await post(
        req({
          question: "FluentTube",
          locale: "en",
          history: [
            { question: "hola", answer: "¡Hola! Soy el gemelo digital." },
          ],
        }),
      )
    ).status,
    200,
  );

  for (const locale of ragLocales) {
    const response = await post(
      req({
        question: "Is it open source?",
        locale,
        history: [{ question: "FluentTube", entities: ["fluenttube"] }],
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await response.json()).sources[0].entity, "fluenttube");
  }
});

test("Gemini adapter uses retrieval task types and forwards no key in URLs", async () => {
  const calls: {
    url: string;
    body: Record<string, unknown>;
    key: string | null;
  }[] = [];
  const transport: typeof fetch = async (url, init) => {
    calls.push({
      url: String(url),
      body: JSON.parse(String(init?.body)),
      key: new Headers(init?.headers).get("x-goog-api-key"),
    });
    if (String(url).endsWith(":batchEmbedContents"))
      return Response.json({ embeddings: [{ values: vector(1) }] });
    if (String(url).endsWith(":embedContent"))
      return Response.json({ embedding: { values: vector(1) } });
    return Response.json({
      candidates: [
        {
          finishReason: "STOP",
          content: {
            parts: [{ text: '{"status":"insufficient_evidence","claims":[]}' }],
          },
        },
      ],
    });
  };
  const adapter = geminiProvider("fake-api-key", undefined, transport);
  const sig = new AbortController().signal;
  await adapter.embedDocuments([en[0]], sig);
  await adapter.embedQuery("FluentTube", sig);
  await adapter.generate("FluentTube", "en", [en[0]], sig);
  assert.ok(
    calls.every(
      (v) => v.key === "fake-api-key" && !v.url.includes("fake-api-key"),
    ),
  );
  assert.equal(
    (calls[0].body.requests as { taskType: string }[])[0].taskType,
    "RETRIEVAL_DOCUMENT",
  );
  assert.equal(calls[1].body.taskType, "RETRIEVAL_QUERY");
  assert.equal(retryAfter("17"), 17);
  assert.equal(retryAfter(null), 60);
});

test("credential source cards use local records and keep the original evidence intact", async () => {
  for (const locale of ["en", "es", "de", "ja", "ru"] as const) {
    const {
      certifications,
    }: typeof import("../src/i18n/locales/en/certifications.ts") = await import(
      `../src/i18n/locales/${locale}/certifications.ts`
    );
    for (const group of certifications) {
      for (const item of group.items) {
        const record = en.find((p) => p.entity === item.id)!;
        const evidence = { ...record, quote: record.text };
        const card = localizeEvidence(evidence, locale);
        assert.equal(card.title, item.title);
        assert.equal(
          card.quote,
          [item.institution, item.date, item.description]
            .filter(Boolean)
            .join(" · "),
        );
        assert.equal(card.href, `/${locale}/#credential-${item.id}`);
        assert.equal(evidence.quote, record.text);
      }
    }
  }
});

test("all public projects, credentials, SITE contacts, and profile records are covered and localized across all 5 locales", async () => {
  const { projectCatalog } = await import("../src/data/projects.ts");
  const { certifications } =
    await import("../src/i18n/locales/en/certifications.ts");
  const { skills } = await import("../src/i18n/locales/en/skills.ts");

  for (const item of projectCatalog) {
    assert.equal(
      en.filter((p) => p.entity === item.id).length >= 3,
      true,
      item.id,
    );
  }
  for (const group of certifications) {
    for (const item of group.items) {
      assert.ok(
        en.find(
          (p) =>
            p.entity === item.id && p.href?.endsWith(`#credential-${item.id}`),
        ),
        item.id,
      );
    }
  }
  for (const item of skills) {
    assert.ok(en.find((p) => p.entity === `skill-${item.id}`));
  }
  for (const id of [
    "qhanasoft",
    "dtic",
    "independent-systems-engineer",
    "umss-lic",
    "umss-dip",
    "cambridge",
    "language-en",
    "language-es",
    "about",
    "uses-hardware",
    "contact-overview",
    "contact-linkedin",
    "contact-github",
    "contact-email",
    "contact-cv",
    "contact-twitter",
    "profile-cosmic-portfolio-design-symbolism",
    "profile-favourite-author-impactful-books",
    "profile-movies-video-games",
    "profile-personality-strengths-greatest-weakness",
    "profile-interests-beyond-code",
  ]) {
    assert.ok(
      en.some((p) => p.entity === id),
      id,
    );
  }

  const ask = makeAssistant(undefined, { getCorpus: () => en });
  for (const locale of ragLocales) {
    const proj = await ask("How does FluentTube work?", locale);
    assert.equal(proj.sources[0]?.href, `/${locale}/projects/fluenttube/`);
    const cv = await ask("Where can I see your CV?", locale);
    const cvSource = cv.sources.find((s) => s.entity === "contact-cv");
    assert.ok(cvSource, locale);
    assert.equal(cvSource.links?.cv, SITE.cv[locale]);
  }
});

test("profile questions find relevant citations across locales", async () => {
  const ask = makeAssistant();
  const questions = [
    ["es", "¿Cómo funciona FluentTube?", "fluenttube", true],
    ["en", "how does fluentube work?", "fluenttube", true],
    ["es", "¿Qué proyectos tiene Cristian?", "project-catalog", false],
    ["en", "What does OneLink SaaS do?", "onelink-saas", true],
    ["en", "Which backend skills does Cristian list?", "skill-backend", false],
    ["es", "¿Qué hizo en su pasantía en DTIC?", "dtic", false],
    [
      "es",
      "¿Qué hacía Cristian como freelance?",
      "independent-systems-engineer",
      false,
    ],
    ["en", "Which AI credentials has he published?", "credentials-ai", false],
    ["es", "¿Tiene certificaciones?", "credential-catalog", false],
    ["es", "¿Qué estudió en la universidad?", "umss-lic", false],
    ["en", "What is his English level?", "language-en", false],
    ["es", "¿Qué laptop usa?", "uses-hardware", false],
    ["de", "Wie funktioniert FluentTube?", "fluenttube", true],
    ["ru", "Как работает FluentTube?", "fluenttube", true],
    ["ja", "FluentTubeはどのように動きますか？", "fluenttube", true],
  ] as const;

  for (const [locale, question, expected, strict] of questions) {
    const { sources } = await ask(question, locale);
    if (strict) {
      assert.deepEqual(
        sources.map((p) => p.entity),
        [expected],
        question,
      );
    } else {
      assert.ok(
        sources.some((p) => p.entity === expected),
        question,
      );
    }
  }

  const gated = makeAssistant(
    fake({
      embedQuery: async () =>
        assert.fail("No provider call for private profile requests"),
    }),
  );
  const refused = await gated("¿Cuál es tu tarifa por hora?", "es");
  assert.equal(refused.status, "insufficient_evidence");
  assert.deepEqual(refused.sources, []);
});

test("fallback cards deduplicate repeated source URLs such as bookshelf themes", async () => {
  const bookshelfCorpus: Passage[] = [
    ...en,
    {
      id: "en:book:notes",
      locale: "en",
      kind: "book",
      entity: "book-philosophy",
      title: "Bookshelf",
      section: "Philosophy",
      href: "/en/bookshelf/",
      aliases: ["bookshelf", "books"],
      text: "Books read in philosophy including Notes from Underground.",
    },
    {
      id: "en:book:fic",
      locale: "en",
      kind: "book",
      entity: "book-fiction",
      title: "Bookshelf",
      section: "Fiction",
      href: "/en/bookshelf/",
      aliases: ["bookshelf", "books"],
      text: "Books read in fiction on the bookshelf.",
    },
  ];
  const ask = makeAssistant(undefined, { getCorpus: () => bookshelfCorpus });
  const result = await ask(
    "Which books are in the philosophy bookshelf?",
    "en",
  );
  assert.equal(result.mode, "evidence");
  const hrefs = result.sources
    .map((source) => source.href)
    .filter((href): href is string => Boolean(href));
  assert.ok(hrefs.includes("/en/bookshelf/"));
  assert.equal(new Set(hrefs).size, hrefs.length);
});

test("model abstention on small talk returns insufficient_evidence with empty sources", async () => {
  const ask = makeAssistant(
    fake({
      generate: async () => ({ status: "insufficient_evidence", claims: [] }),
    }),
  );
  const reply = await ask("hey, how are you?", "en");
  assert.equal(reply.status, "insufficient_evidence");
  assert.deepEqual(reply.sources, []);
});

test("greetings and meta-questions reach the provider, reply conversationally, and never bypass project quotes", async () => {
  let hits = 0;
  const events: string[] = [];
  const ask = makeAssistant(
    fake({
      embedQuery: async () => vector(99),
      generate: async (q) => {
        hits++;
        if (q.toLowerCase().includes("who are you")) {
          return {
            status: "conversational",
            reply:
              "I’m Cristian’s AI digital twin. Ask me about his projects, experience, or engineering notes!",
            claims: [],
          };
        }
        return {
          status: "conversational",
          reply: "Hey! I’m doing well, thanks for stopping by.",
          claims: [],
        };
      },
    }),
    { onEvent: (event) => events.push(event) },
  );

  const greeting = await ask("hey, how are you?", "en");
  assert.equal(greeting.status, "conversational");
  assert.equal(greeting.reply, "Hey! I’m doing well, thanks for stopping by.");
  assert.deepEqual(greeting.sources, []);

  const identity = await ask("who are you?", "en");
  assert.equal(identity.status, "conversational");
  assert.match(identity.reply ?? "", /digital twin/i);
  assert.deepEqual(identity.sources, []);
  assert.equal(hits, 2);

  // Named projects must never bypass quote verification via conversational status
  const blocked = await ask("How does FluentTube work?", "en");
  assert.equal(blocked.status, "matches");
  assert.ok(events.includes("invalid_citation"));
  assert.equal(blocked.sources[0]?.entity, "fluenttube");

  // Follow-ups ignore small talk / owner bio queries
  for (const query of ["who are you?", "thanks!", "Who is Cristian?"]) {
    const follow = resolveFollowUp(
      query,
      [{ question: "How does FluentTube work?", entities: ["fluenttube"] }],
      en,
      "en",
    );
    assert.equal(follow.carriedEntities.size, 0, query);
    assert.equal(follow.retrievalQuery, query, query);
  }

  // Offline "Who is Cristian?" reaches bio instead of returning empty
  const offline = makeAssistant();
  const who = await offline("Who is Cristian?", "en");
  assert.equal(who.status, "matches");
  assert.equal(who.sources[0]?.entity, "about");

  // insufficient_evidence preserves clean reply and drops unsafe URLs
  const cleanAbstain = makeAssistant(
    fake({
      generate: async () => ({
        status: "insufficient_evidence",
        reply: "Cristian hasn’t shared his favorite food in his portfolio.",
        claims: [],
      }),
    }),
  );
  const abstained = await cleanAbstain("What is his favorite food?", "en");
  assert.equal(abstained.status, "insufficient_evidence");
  assert.equal(
    abstained.reply,
    "Cristian hasn’t shared his favorite food in his portfolio.",
  );

  const unsafeReply = await makeAssistant(
    fake({
      generate: async () => ({
        status: "insufficient_evidence",
        reply: "See https://evil.example for details",
        claims: [],
      }),
    }),
  )("What is his favorite food?", "en");
  assert.equal(unsafeReply.status, "insufficient_evidence");
  assert.equal(unsafeReply.reply, undefined);
});

test("silent quotes format prefers canonical profile sources over hello-world on background queries", async () => {
  const helloWorld: Passage = {
    id: "en:article:hello-world:coords",
    locale: "en",
    kind: "article",
    entity: "article-hello-world",
    title: "Hello World",
    section: "Current Coordinates",
    href: "/en/blog/hello-world/",
    aliases: ["hello world", "coordinates"],
    text: "B.Sc. in Systems Engineering at UMSS and security studies.",
  };
  const corpus = [helloWorld, ...en];

  // Canonical profile outranks hello-world when asking about background
  const ranked = lexicalRank(corpus, "his background?", "en");
  const aboutIdx = ranked.findIndex((c) => c.passage.kind !== "article");
  assert.ok(aboutIdx >= 0 && aboutIdx <= 2);

  const focusedCorpus = [
    helloWorld,
    en.find((p) => p.entity === "about")!,
    en.find((p) => p.entity === "experience-catalog")!,
  ];
  let seenHistoryLen = 0;
  const ask = makeAssistant(
    fake({
      embedDocuments: async (passages) => passages.map(() => vector(1)),
      embedQuery: async () => vector(1),
      generate: async (_q, _l, evidence, _s, history) => {
        seenHistoryLen = history?.length ?? 0;
        const bio = evidence.find((p) => p.entity === "about")!;
        const essay = evidence.find((p) => p.entity === "article-hello-world")!;
        return {
          status: "answered",
          reply:
            "I’m Cristian’s AI digital twin. I design modular full-stack web systems and studied Systems Engineering at UMSS.",
          quotes: [
            { sourceId: bio.id, quote: bio.text.slice(0, 48) },
            { sourceId: essay.id, quote: essay.text.slice(0, 36) },
          ],
        };
      },
    }),
    { getCorpus: () => focusedCorpus },
  );

  const reply = await ask("his background?", "en", undefined, {
    history: [{ question: "hola", answer: "¡Hola! Soy el gemelo digital." }],
  });
  assert.equal(seenHistoryLen, 1);
  assert.equal(reply.status, "answered");
  assert.match(reply.reply ?? "", /Systems Engineering/);
  assert.ok(reply.sources.some((s) => s.href === "/en/#about"));
  assert.ok(
    !reply.sources.some((s) => s.entity === "article-hello-world"),
    "drops hello-world chip when canonical profile sources are present",
  );
});

test("starter prompt topics resolve newest projects, reading preferences, and academic background", async () => {
  const catalog = en.find((p) => p.entity === "project-catalog")!;
  assert.match(
    catalog.text,
    /Microstore.*2026-11-28.*Reservation Microsystem.*2026-11-07.*FluentTube AI.*2026-10-29/i,
  );

  const ask = makeAssistant();
  const latest = await ask("What are your 3 latest projects?", "en");
  assert.ok(latest.sources.some((s) => s.entity === "project-catalog"));

  const academic = await ask("What is your academic background?", "en");
  assert.ok(
    academic.sources.some(
      (s) => s.entity === "umss-lic" || s.entity === "umss-dip",
    ),
  );

  const books = articlePassages(
    [
      {
        slug: "my-bookshelf",
        title: "My Bookshelf",
        description: "Reading list across philosophy, classics, and systems.",
        lang: "en",
        draft: false,
        tags: ["books"],
        date: new Date("2026-04-01"),
        body: "## Philosophy & Existential Thought\n**Fyodor Dostoevsky**\n- [x] _Notes from Underground_\n- [ ] _Crime and Punishment_",
      },
    ],
    "en",
    new Date("2026-05-01"),
  );
  const askWithBooks = makeAssistant(undefined, {
    getCorpus: () => [...en, ...books],
  });
  const reading = await askWithBooks("What do you like to read?", "en");
  assert.ok(reading.sources.some((s) => s.href?.includes("bookshelf")));
});

test("contact follow-up guard avoids Kerr carryover on 'your linkedin?' and extended profile queries resolve cleanly", async () => {
  const kerrHistory = [
    {
      question: "Tell me about Kerr Spacetime Workstation",
      entities: ["kerr-spacetime-workstation"],
    },
  ];
  const follow = resolveFollowUp("your linkedin?", kerrHistory, en, "en");
  assert.equal(follow.carriedEntities.size, 0);
  assert.equal(follow.retrievalQuery, "your linkedin?");

  const ask = makeAssistant(undefined, { getCorpus: () => en });
  const linkedin = await ask("your linkedin?", "en", undefined, {
    history: kerrHistory,
  });
  assert.equal(linkedin.sources[0]?.entity, "contact-linkedin");
  assert.equal(linkedin.sources[0]?.links?.linkedin, SITE.social.linkedin);
  assert.equal(linkedin.sources[0]?.href, undefined);

  const cvEs = await ask("¿Dónde puedo ver tu CV?", "es");
  const cvSource = cvEs.sources.find((s) => s.entity === "contact-cv");
  assert.ok(cvSource);
  assert.equal(cvSource.links?.cv, SITE.cv.es);

  const author = await ask("¿Cuál es tu autor favorito?", "es");
  assert.equal(
    author.sources[0]?.entity,
    "profile-favourite-author-impactful-books",
  );
  assert.equal(author.sources[0]?.href, "/es/bookshelf/");
  assert.equal(author.sources[0]?.title, "Biblioteca");

  const authorEn = await ask("your favourite writer?", "en");
  assert.equal(
    authorEn.sources[0]?.entity,
    "profile-favourite-author-impactful-books",
  );
  assert.equal(authorEn.sources[0]?.title, "Bookshelf");

  const media = await ask(
    "What is your favorite movie and what video games do you like?",
    "en",
  );
  assert.equal(media.sources[0]?.entity, "profile-movies-video-games");
  assert.equal(media.sources[0]?.href, undefined);

  const cosmic = await ask(
    "Why does your portfolio have a cosmic space design?",
    "en",
  );
  assert.equal(
    cosmic.sources[0]?.entity,
    "profile-cosmic-portfolio-design-symbolism",
  );
  assert.equal(cosmic.sources[0]?.href, undefined);

  const weakness = await ask("What is your greatest weakness?", "en");
  assert.equal(
    weakness.sources[0]?.entity,
    "profile-personality-strengths-greatest-weakness",
  );
  assert.equal(weakness.sources[0]?.href, undefined);

  const privateBlocked = await ask("home address", "en");
  assert.equal(privateBlocked.status, "insufficient_evidence");
  assert.deepEqual(privateBlocked.sources, []);
});

test("resilient quote validation accepts contracted/Markdown/elliptical quotes and >1400-char replies while preserving strict security guards", async () => {
  const favAuthor = en.find(
    (p) => p.entity === "profile-favourite-author-impactful-books",
  )!;

  // 1. Contracted + Markdown-bold quote still matches and yields the Bookshelf chip
  const contractedAsk = makeAssistant(
    fake({
      generate: async () => ({
        status: "answered",
        reply:
          "I do not single out one all-time favourite book.\n\nNonetheless, these three Dostoevsky novels shaped me most:\n- **Notes from Underground**\n- **Crime and Punishment**\n- **The Brothers Karamazov**",
        quotes: [
          {
            sourceId: favAuthor.id,
            quote:
              "I don't believe in naming a single all-time **favourite** book",
          },
        ],
      }),
    }),
    { getCorpus: () => en },
  );
  const res1 = await contractedAsk("your favourite book?", "en");
  assert.equal(res1.status, "answered");
  assert.equal(res1.mode, "hybrid-rag");
  assert.match(res1.reply ?? "", /Notes from Underground/);
  assert.equal(res1.sources[0]?.title, "Bookshelf");
  assert.equal(res1.sources[0]?.href, "/en/bookshelf/");

  // 2. Elliptical quote + >1400-char clean reply is preserved
  const longReply = "A".repeat(1750);
  const longAsk = makeAssistant(
    fake({
      generate: async () => ({
        status: "answered",
        reply: longReply,
        quotes: [
          {
            sourceId: favAuthor.id,
            quote:
              "My favourite author is Fyodor Dostoevsky ... Notes from Underground",
          },
        ],
      }),
    }),
    { getCorpus: () => en },
  );
  const res2 = await longAsk("your favourite book?", "en");
  assert.equal(res2.status, "answered");
  assert.equal(res2.reply, longReply);
  assert.equal(res2.sources[0]?.title, "Bookshelf");

  // 3. Empty quotes or hallucinated sourceId on clean reply does NOT fall back to raw extracts and produces zero hallucinated chips
  const emptyQuotesAsk = makeAssistant(
    fake({
      generate: async () => ({
        status: "answered",
        reply: "I enjoy classical literature and philosophy.",
        quotes: [{ sourceId: "en:hallucinated:fake", quote: "made up" }],
      }),
    }),
    { getCorpus: () => en },
  );
  const res3 = await emptyQuotesAsk("your favourite book?", "en");
  assert.equal(res3.status, "answered");
  assert.equal(res3.reply, "I enjoy classical literature and philosophy.");
  assert.deepEqual(res3.sources, []);

  // 4. Security guards: raw URLs or HTML in reply are STILL rejected
  const events: string[] = [];
  const unsafeAsk = makeAssistant(
    fake({
      generate: async () => ({
        status: "answered",
        reply: "See https://evil.example <script>alert(1)</script>",
        quotes: [
          {
            sourceId: favAuthor.id,
            quote: "My favourite author is Fyodor Dostoevsky",
          },
        ],
      }),
    }),
    { getCorpus: () => en, onEvent: (e) => events.push(e) },
  );
  const res4 = await unsafeAsk("your favourite book?", "en");
  assert.equal(res4.status, "matches");
  assert.ok(events.includes("invalid_citation"));
});

test("localised role and skill questions cite the matching section first", async () => {
  const ask = makeAssistant(undefined, { getCorpus: () => en });
  const paths = {
    qhanasoft: "experience-qhanasoft",
    "independent-systems-engineer": "experience-independent-systems-engineer",
    dtic: "experience-dtic-fullstack-intern",
    "skill-backend": "skills-backend",
    "skill-databases": "skills-databases",
    "skill-security": "skills-security",
    "language-en": "language-en",
  };
  for (const locale of ragLocales) {
    const { experience } = await import(
      `../src/i18n/locales/${locale}/experience.ts`
    );
    const { skills } = await import(`../src/i18n/locales/${locale}/skills.ts`);
    for (const [entity, fragment] of Object.entries(paths)) {
      const prompt = ragCases.find((row) => row.id === `${locale}-${entity}`);
      assert.ok(prompt, entity);
      const { sources } = await ask(prompt.question, locale);
      const source = sources[0];
      assert.equal(source.entity, entity, prompt.question);
      assert.equal(source.href, `/${locale}/#${fragment}`, prompt.question);
      if (fragment.startsWith("experience-")) {
        const item = experience.find(
          (r: { id: string }) => fragment === `experience-${r.id}`,
        );
        assert.equal(source.title, `${item.company} · ${item.title}`);
        assert.ok(source.quote.includes(item.workMode));
        for (const contribution of item.responsibilities)
          assert.ok(source.quote.includes(contribution));
        if (item.location) assert.ok(source.quote.includes(item.location));
        else
          assert.doesNotMatch(source.quote, /Bolivi|Bolivien|Болив|ボリビア/);
      } else if (fragment.startsWith("skills-")) {
        const group = skills.find(
          (r: { id: string }) => fragment === `skills-${r.id}`,
        );
        assert.equal(source.quote, group.items.join(", "));
      } else {
        assert.match(source.quote, /B2/);
        assert.doesNotMatch(source.quote, /C1|EF\s*SET|Cambridge/i);
      }
    }
  }
});

test("Cambridge study, university degrees, English proficiency and EF SET use separate evidence", async () => {
  const ask = makeAssistant();
  for (const locale of ragLocales) {
    const { education } = await import(
      `../src/i18n/locales/${locale}/education.ts`
    );
    const course = education.find(
      (item: { id: string }) => item.id === "cambridge",
    );
    const result = await ask(
      "What does Cristian study at Cambridge English Centre?",
      locale,
    );
    assert.deepEqual(
      result.sources.map((source) => source.entity),
      ["cambridge"],
    );
    assert.ok(result.sources[0].quote.includes(course.date));
    assert.ok(result.sources[0].quote.includes(course.description));
    assert.doesNotMatch(result.sources[0].quote, /EF\s*SET|completed|C1/i);
    assert.equal(course.link, undefined);
  }
  const english = await ask("What is his English level?", "en");
  assert.deepEqual(
    english.sources.map((source) => source.entity),
    ["language-en"],
  );
  const certificate = await ask("What is his EF SET certificate?", "en");
  assert.deepEqual(
    certificate.sources.map((source) => source.entity),
    ["efset-b2"],
  );
  const university = await ask("¿Qué estudios universitarios tiene?", "es");
  assert.deepEqual(university.sources.map((source) => source.entity).sort(), [
    "umss-dip",
    "umss-lic",
  ]);
});

test("training and interface languages cannot imply additional qualifications", async () => {
  const ask = makeAssistant();
  for (const question of [
    "¿Habla japonés?",
    "Does Cristian speak Japanese?",
    "Spricht Cristian Japanisch?",
    "日本語を話せますか？",
    "Говорит ли Кристиан по-японски?",
  ]) {
    const answer = await ask(question, "en");
    assert.equal(answer.status, "insufficient_evidence", question);
    assert.deepEqual(answer.sources, []);
  }
  const node = await ask(
    "Does Cristian have direct experience with Node.js?",
    "en",
  );
  assert.deepEqual(
    node.sources.map((p) => p.entity),
    ["skill-backend"],
  );
  assert.equal(node.sources[0].quote, "NestJS, FastAPI, Express");
  const dtic = await ask("¿Qué desarrolló en DTIC?", "es");
  for (const fact of [
    "MERCOSUR",
    "UML",
    "PostgreSQL",
    "React",
    "Yii2",
    "GitLab",
    "requisitos",
  ])
    assert.ok(dtic.sources[0].quote.includes(fact), fact);
  const qhana = await ask("What did Cristian do at QhanaSoft?", "en");
  assert.match(qhana.sources[0].quote, /Fixed-term/);
  assert.ok(
    qhana.sources[0].quote.includes(
      "Next.js, React, PostgreSQL, SQLite, Bootstrap, MUI",
    ),
  );
  assert.doesNotMatch(qhana.sources[0].quote, /freelance/i);
});
