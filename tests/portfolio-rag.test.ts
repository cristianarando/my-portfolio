import test from "node:test";
import assert from "node:assert/strict";
import {
  articlePassages,
  corpusFor,
  corpusVersion,
  passageHash,
  ragLocales,
  type Passage,
} from "../src/lib/portfolio-rag/corpus.ts";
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

const es = corpusFor("es"),
  en = corpusFor("en");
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

test("public corpus covers all 5 portfolio locales and safe URLs with project links", () => {
  const counts = ragLocales.map((locale) => corpusFor(locale).length);
  assert.ok(counts.every((n) => n === counts[0]));

  const all = ragLocales.flatMap((locale) => corpusFor(locale));
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  assert.notEqual(corpusVersion(es), corpusVersion(en));
  assert.equal(corpusVersion(es), corpusVersion(corpusFor("es")));

  for (const p of all) {
    assert.match(
      p.href,
      /^\/(en|es|de|ru|ja)\/(?:projects\/(?:[a-z0-9-]+\/)?|uses\/|bookshelf\/|#(?:about|experience|skills|credentials)|#(?:experience|skills|academic|credentials?|language)-[a-z0-9-]+)$/,
    );
    assert.ok(p.href.startsWith(`/${p.locale}/`));
  }

  const fluent = en.find((p) => p.entity === "fluenttube")!;
  assert.equal(
    fluent.links?.github,
    "https://github.com/cristianarando/fluenttube",
  );
});

test("lexical retrieval works across Latin, Cyrillic, and Japanese scripts", () => {
  assert.equal(
    lexicalRank(
      es,
      "¿Qué construyó Cristian para aprender inglés con YouTube?",
    )[0]?.passage.entity,
    "fluenttube",
  );
  assert.equal(
    lexicalRank(en, "CrowdSafe")[0]?.passage.entity,
    "crowdsafe-physics",
  );
  assert.equal(
    lexicalRank(es, "¿Qué día será el próximo eclipse solar?").length,
    0,
  );
  assert.equal(
    lexicalRank(corpusFor("de"), "Wie funktioniert FluentTube?", "de")[0]
      ?.passage.entity,
    "fluenttube",
  );
  assert.equal(
    lexicalRank(corpusFor("ru"), "Как работает проект FluentTube?", "ru")[0]
      ?.passage.entity,
    "fluenttube",
  );
  assert.equal(
    lexicalRank(corpusFor("ja"), "FluentTubeはどのように動きますか？", "ja")[0]
      ?.passage.entity,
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
    es,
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
      lexicalRank(es, q),
      semanticRank(
        es,
        es.map((p) => vector(p.entity === "crowdsafe-physics" ? 2 : 3)),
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
            sourceId: es[0].id,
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

test("all public projects, credentials and profile records have evidence in all 5 locales", async () => {
  const { projectCatalog } = await import("../src/data/projects.ts");
  const { certifications } =
    await import("../src/i18n/locales/en/certifications.ts");
  const { skills } = await import("../src/i18n/locales/en/skills.ts");
  for (const locale of ragLocales) {
    const corpus = corpusFor(locale);
    for (const item of projectCatalog) {
      assert.equal(
        corpus.filter((p) => p.entity === item.id).length >= 3,
        true,
        `${locale}:${item.id}`,
      );
    }
    for (const group of certifications) {
      for (const item of group.items) {
        assert.ok(
          corpus.find(
            (p) =>
              p.entity === item.id && p.href.endsWith(`#credential-${item.id}`),
          ),
          `${locale}:${item.id}`,
        );
      }
    }
    for (const item of skills) {
      assert.ok(corpus.find((p) => p.entity === `skill-${item.id}`));
    }
    for (const id of [
      "dtic",
      "independent-systems-engineer",
      "umss-lic",
      "umss-dip",
      "cambridge",
      "language-en",
      "language-es",
      "about",
      "uses-hardware",
    ]) {
      assert.ok(
        corpus.some((p) => p.entity === id),
        `${locale}:${id}`,
      );
    }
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
  const hrefs = result.sources.map((source) => source.href);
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
    /Microstore.*2026-11-28.*Reservas App.*2026-11-07.*FluentTube AI.*2026-10-29/i,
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
  assert.ok(reading.sources.some((s) => s.href.includes("bookshelf")));
});
