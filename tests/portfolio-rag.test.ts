import test from "node:test";
import assert from "node:assert/strict";
import {
  articlePassages,
  corpusFor,
  corpusVersion,
  type Passage,
} from "../src/lib/portfolio-rag/corpus.ts";
import {
  lexicalRank,
  semanticRank,
  fuse,
  pickEvidence,
  cosine,
} from "../src/lib/portfolio-rag/retrieve.ts";
import {
  makeAssistant,
  verifyClaims,
} from "../src/lib/portfolio-rag/service.ts";
import { makePost, slidingWindow } from "../src/lib/portfolio-rag/http.ts";
import {
  geminiProvider,
  ProviderRateLimit,
  dimensions,
  retryAfter,
  type RagProvider,
} from "../src/lib/portfolio-rag/gemini.ts";

const es = corpusFor("es"),
  en = corpusFor("en");
const vector = (i: number) =>
  Array.from({ length: dimensions }, (_, n) => (n === i ? 1 : 0));
const quote = (p: Passage) => p.text.slice(0, 68);
function fake(overrides: Partial<RagProvider> = {}): RagProvider {
  return {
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
test("public corpus is bilingual and contains only safe portfolio URLs", () => {
  assert.equal(es.length, en.length);
  assert.equal(
    new Set([...es, ...en].map((p) => p.id)).size,
    es.length + en.length,
  );
  assert.notEqual(corpusVersion(es), corpusVersion(en));
  assert.equal(corpusVersion(es), corpusVersion(corpusFor("es")));
  for (const p of [...es, ...en]) {
    assert.match(
      p.href,
      /^\/(en|es)\/(?:projects\/(?:[a-z0-9-]+\/)?|uses\/|#(?:about|experience|skills|credentials)|#(?:experience|skills|academic|credentials?|language)-[a-z0-9-]+)$/,
    );
    assert.ok(p.href.startsWith(`/${p.locale}/`));
  }
});
test("lexical retrieval works for names and Spanish accented paraphrases", () => {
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
});
test("cosine validates shape and a hybrid rank keeps explicitly named projects represented", () => {
  assert.equal(cosine([1], [1, 2]), -1);
  assert.equal(cosine([0, 0], [1, 0]), -1);
  assert.ok(cosine([2, 2], [4, 4]) > 0.99);
  const q = "¿En qué se diferencian CrowdSafe y Kerr?";
  const ranking = fuse([
    lexicalRank(es, q),
    semanticRank(
      es,
      es.map((p) => vector(p.entity === "crowdsafe-physics" ? 2 : 3)),
      vector(2),
    ),
  ]);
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
test("generation rejects unknown sources, fabricated quotations and model-supplied links", () => {
  const p = es[0];
  const data = (changes: Record<string, string>) => ({
    status: "answered",
    claims: [{ text: "Texto", sourceId: p.id, quote: quote(p), ...changes }],
  });
  assert.equal(verifyClaims(data({ sourceId: en[0].id }), [p]), null);
  assert.equal(
    verifyClaims(data({ quote: "this evidence was never present" }), [p]),
    null,
  );
  assert.equal(
    verifyClaims(data({ text: "Link https://fake.invalid" }), [p]),
    null,
  );
  assert.equal(verifyClaims(data({}), [p])?.[0].sourceId, p.id);
});
test("question → documents & query embeddings → generated claims uses a single cached corpus per locale", async () => {
  let calls = 0;
  const base = fake();
  const ask = makeAssistant(
    fake({
      embedDocuments: async (...args) => {
        calls++;
        return base.embedDocuments(...args);
      },
    }),
  );
  const [a, b] = await Promise.all([
    ask("FluentTube", "en"),
    ask("Transcription tool", "en"),
  ]);
  assert.equal(a.mode, "hybrid-rag");
  assert.equal(b.mode, "hybrid-rag");
  assert.equal(calls, 1);
  assert.equal(a.sources[0].entity, "fluenttube");
});
test("abstention preserves the UI, and an incomplete comparison is not published", async () => {
  const a = await makeAssistant(
    fake({
      generate: async () => ({ status: "insufficient_evidence", claims: [] }),
    }),
  )("FluentTube availability", "en");
  assert.equal(a.status, "insufficient_evidence");
  const b = await makeAssistant(fake())("Compare FluentTube with Kerr", "en");
  assert.equal(b.status, "insufficient_evidence");
});
test("local cooldown and provider 429 both return evidence immediately with retry information", async () => {
  let now = 100;
  const reserve = slidingWindow(5, 60000, () => now);
  const ask = makeAssistant(fake(), { reserve });
  for (let i = 0; i < 5; i++)
    assert.equal((await ask("FluentTube", "en")).status, "answered");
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
test("handler bounds input, prevents cross-origin service calls and keeps replies uncached", async () => {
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
  assert.equal((await post(req({ question: "X", locale: "de" }))).status, 400);
  assert.equal(
    (await post(req({ question: "X", locale: "es", history: [] }))).status,
    400,
  );
  const response = await post(req({ question: "FluentTube", locale: "es" }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal((await response.json()).sources[0].entity, "fluenttube");
});
test("Gemini adapter uses the correct retrieval task types and forwards no key in URLs", async () => {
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

test("all public projects, credentials and profile records have evidence in both languages", async () => {
  const { projectCatalog } = await import("../src/data/projects.ts");
  const { certifications } =
    await import("../src/i18n/locales/en/certifications.ts");
  const { skills } = await import("../src/i18n/locales/en/skills.ts");
  for (const corpus of [en, es]) {
    for (const item of projectCatalog)
      assert.equal(
        corpus.filter((p) => p.entity === item.id).length >= 3,
        true,
        item.id,
      );
    for (const group of certifications)
      for (const item of group.items)
        assert.ok(
          corpus.find(
            (p) =>
              p.entity === item.id && p.href.endsWith(`#credential-${item.id}`),
          ),
          item.id,
        );
    for (const item of skills)
      assert.ok(corpus.find((p) => p.entity === `skill-${item.id}`));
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
    ])
      assert.ok(
        corpus.some((p) => p.entity === id),
        id,
      );
  }
});

test("article evidence respects locale, publication dates and draft status", async () => {
  const article = {
    slug: "evidence-ledger",
    title: "Evidence Ledger",
    description: "A reproducible evaluation of citations.",
    lang: "en",
    draft: false,
    tags: ["science"],
    date: new Date("2026-04-01"),
    faq: [
      {
        question: "Does it support open data?",
        answer: "Yes, it uses a documented public corpus.",
      },
    ],
  };
  const articles = articlePassages(
    [
      article,
      { ...article, slug: "unpublished", draft: true },
      { ...article, slug: "future", date: new Date("2099-01-01") },
      { ...article, slug: "other-language", lang: "es" },
    ],
    "en",
    new Date("2026-04-12"),
  );
  assert.equal(articles.length, 2);
  assert.ok(articles.every((p) => p.href === "/en/blog/evidence-ledger/"));
  const ask = makeAssistant(undefined, {
    getCorpus: () => [...en, ...articles],
  });
  assert.equal(
    (await ask("Which article describes the Evidence Ledger?", "en")).sources[0]
      ?.entity,
    "article-evidence-ledger",
  );
});

test("profile questions find relevant citations, not unrelated projects or credentials", async () => {
  const ask = makeAssistant();
  const questions = [
    ["es", "¿Cómo funciona FluentTube?", "fluenttube", true],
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
  ] as const;
  for (const [locale, question, expected, strict] of questions) {
    const { sources } = await ask(question, locale);
    if (strict)
      assert.deepEqual(
        sources.map((p) => p.entity),
        [expected],
        question,
      );
    else
      assert.ok(
        sources.some((p) => p.entity === expected),
        question,
      );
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
