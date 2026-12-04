import assert from "node:assert/strict";

// Built Vercel function; prohibit external network traffic in this test.
const ORIGINAL_FETCH = globalThis.fetch;
const mockedAccount = "b".repeat(32);
const mockedToken = "test-workers-ai-token";
process.env.VERCEL_ENV = "production";
process.env.RAG_CLOUDFLARE_ENABLED = "true";
process.env.CLOUDFLARE_ACCOUNT_ID = mockedAccount;
process.env.CLOUDFLARE_API_TOKEN = mockedToken;
process.env.RAG_CLOUDFLARE_MODEL = "@cf/google/gemma-4-26b-a4b-it";
process.env.RAG_GEMINI_ENABLED = "true";
process.env.GEMINI_API_KEY = "must-not-be-used";

let quota = false;
let modelCalls = 0;
let anyCalls = 0;
const vector = Array.from({ length: 16 }, (_, i) => Number(i === 0));
globalThis.fetch = async (input, init) => {
  anyCalls++;
  const url = new URL(String(input));
  assert.equal(url.origin, "https://api.cloudflare.com");
  assert.equal(
    new Headers(init?.headers).get("authorization"),
    `Bearer ${mockedToken}`,
  );
  assert.equal(url.search, "");
  const body = JSON.parse(String(init?.body));
  if (url.pathname.endsWith("/embeddings")) {
    if (quota)
      return Response.json(
        { errors: [{ code: 3036 }], success: false },
        { status: 429 },
      );
    return Response.json({
      data: body.input.map((_, index) => ({ index, embedding: vector })),
    });
  }
  modelCalls++;
  assert.ok(url.pathname.endsWith("/chat/completions"));
  const { question, evidence } = JSON.parse(body.messages[1].content);
  const es = body.messages[0].content.includes("Write claims in Spanish.");
  assert.equal(es, question.includes("¿"));
  const cited = evidence.find((source) => source.id.includes(":fluenttube:"));
  assert.ok(cited);
  const claim = {
    text: es
      ? "FluentTube ayuda a aprender inglés."
      : "FluentTube helps users learn English.",
    sourceId: cited.id,
    quote: cited.text.slice(0, 90),
  };
  return Response.json({
    choices: [
      {
        finish_reason: "stop",
        message: {
          content: JSON.stringify({ status: "answered", claims: [claim] }),
        },
      },
    ],
  });
};

try {
  const { default: entry } =
    await import("../.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs");
  async function ask(question, locale) {
    const result = await entry.fetch(
      new Request("https://portfolio.example/api/portfolio-chat/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "https://portfolio.example",
        },
        body: JSON.stringify({ question, locale }),
      }),
    );
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "no-store");
    const response = await result.text();
    assert.ok(!response.includes(mockedToken));
    return JSON.parse(response);
  }
  for (const [locale, question] of [
    ["es", "¿Cómo funciona FluentTube?"],
    ["en", "How does FluentTube work?"],
  ]) {
    const result = await ask(question, locale);
    assert.equal(result.mode, "hybrid-rag");
    assert.equal(result.status, "answered");
    assert.equal(result.sources[0].href, `/${locale}/projects/fluenttube/`);
  }
  quota = true;
  const result = await ask("How does FluentTube work?", "en");
  assert.equal(result.mode, "evidence");
  assert.equal(result.notice.kind, "daily_quota");
  assert.ok(result.notice.resetAt.endsWith("T00:00:00.000Z"));
  assert.equal(result.sources[0].entity, "fluenttube");
  const before = anyCalls;
  assert.equal(
    (await ask("¿Cómo funciona FluentTube?", "es")).notice.kind,
    "daily_quota",
  );
  assert.equal(anyCalls, before);
  assert.equal(modelCalls, 2);
  console.log(
    "Production function: bilingual cited replies and daily-quota fallback verified with mocked Workers AI; Gemini did not receive requests.",
  );
} finally {
  globalThis.fetch = ORIGINAL_FETCH;
}
