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
    if (quota) {
      return Response.json(
        { errors: [{ code: 3036 }], success: false },
        { status: 429 },
      );
    }
    return Response.json({
      data: body.input.map((_, index) => ({ index, embedding: vector })),
    });
  }
  modelCalls++;
  assert.ok(url.pathname.endsWith("/chat/completions"));
  assert.equal(body.max_tokens, 900);
  assert.equal(body.response_format?.type, "json_object");
  assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
  const { evidence } = JSON.parse(
    body.messages[body.messages.length - 1].content,
  );
  const sys = body.messages[0].content;
  const cited = evidence.find((source) => source.id.includes(":fluenttube:"));
  assert.ok(cited);
  const claimText = sys.includes("Write claims in Spanish.")
    ? "FluentTube ayuda a aprender inglés."
    : sys.includes("Write claims in German.")
      ? "FluentTube hilft beim Englischlernen."
      : sys.includes("Write claims in Russian.")
        ? "FluentTube помогает изучать английский."
        : sys.includes("Write claims in Japanese.")
          ? "FluentTubeは英語学習を支援します。"
          : "FluentTube helps users learn English.";
  return Response.json({
    choices: [
      {
        finish_reason: "stop",
        message: {
          content: JSON.stringify({
            status: "answered",
            claims: [
              {
                text: claimText,
                sourceId: cited.id,
                quote: cited.text.slice(0, 90),
              },
            ],
          }),
        },
      },
    ],
  });
};

try {
  const { default: entry } =
    await import("../.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs");

  async function ask(question, locale, ip = "203.0.113.10", history) {
    const result = await entry.fetch(
      new Request("https://portfolio.example/api/portfolio-chat/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "https://portfolio.example",
          "x-vercel-forwarded-for": ip,
        },
        body: JSON.stringify({
          question,
          locale,
          ...(history ? { history } : {}),
        }),
      }),
    );
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "no-store");
    const response = await result.text();
    assert.ok(!response.includes(mockedToken));
    return JSON.parse(response);
  }

  for (const [locale, question, ip] of [
    ["es", "¿Cómo funciona FluentTube?", "203.0.113.11"],
    ["en", "How does FluentTube work?", "203.0.113.12"],
    ["de", "Wie funktioniert FluentTube?", "203.0.113.13"],
    ["ru", "Как работает FluentTube?", "203.0.113.14"],
    ["ja", "FluentTubeはどのように動きますか？", "203.0.113.15"],
  ]) {
    const result = await ask(question, locale, ip);
    assert.equal(result.mode, "hybrid-rag");
    assert.equal(result.status, "answered");
    assert.equal(result.sources[0].href, `/${locale}/projects/fluenttube/`);
  }

  // Follow-up question retains context
  const followUp = await ask("Is it open source?", "en", "203.0.113.16", [
    { question: "How does FluentTube work?", entities: ["fluenttube"] },
  ]);
  assert.equal(followUp.mode, "hybrid-rag");
  assert.equal(followUp.sources[0].entity, "fluenttube");

  // Per-IP rate limit blocks single noisy IP after 6 requests while another IP succeeds
  for (let i = 0; i < 6; i++) {
    const ok = await ask("How does FluentTube work?", "en", "203.0.113.99");
    assert.equal(ok.mode, "hybrid-rag");
  }
  const throttled = await ask(
    "How does FluentTube work?",
    "en",
    "203.0.113.99",
  );
  assert.equal(throttled.notice?.kind, "rate_limited");
  const unblockedVisitor = await ask(
    "How does FluentTube work?",
    "en",
    "198.51.100.77",
  );
  assert.equal(unblockedVisitor.mode, "hybrid-rag");

  quota = true;
  const result = await ask("How does FluentTube work?", "en", "198.51.100.88");
  assert.equal(result.mode, "evidence");
  assert.equal(result.notice.kind, "daily_quota");
  assert.ok(result.notice.resetAt.endsWith("T00:00:00.000Z"));
  assert.equal(result.sources[0].entity, "fluenttube");
  const before = anyCalls;
  assert.equal(
    (await ask("¿Cómo funciona FluentTube?", "es", "198.51.100.89")).notice
      .kind,
    "daily_quota",
  );
  assert.equal(anyCalls, before);
  assert.equal(modelCalls, 13);
  console.log(
    "Production function: 5-locale cited replies, non-thinking JSON mode, follow-ups, per-IP limits, and daily-quota fallback verified with mocked Workers AI; Gemini did not receive requests.",
  );
} finally {
  globalThis.fetch = ORIGINAL_FETCH;
}
