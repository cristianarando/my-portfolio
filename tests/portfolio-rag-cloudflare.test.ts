import assert from "node:assert/strict";
import test from "node:test";
import {
  cloudflareProvider,
  cloudflareEmbeddingModel,
  defaultCloudflareModel,
  nextUtcMidnight,
} from "../src/lib/portfolio-rag/cloudflare.ts";
import { configureProvider } from "../src/lib/portfolio-rag/config.ts";
import { corpusFor } from "../src/lib/portfolio-rag/corpus.ts";
import { makeAssistant } from "../src/lib/portfolio-rag/service.ts";
import {
  ProviderDailyQuota,
  ProviderRateLimit,
} from "../src/lib/portfolio-rag/provider.ts";

const account = "a".repeat(32);
const token = "dummy-workers-ai-token";
const signal = new AbortController().signal;
const fluenttube = corpusFor("en").find((p) => p.entity === "fluenttube")!;
const vec = (i: number) =>
  Array.from({ length: 16 }, (_, j) => Number(j === i));

test("Workers AI uses fixed host, batched embeddings, json_object with thinking disabled, and 900 max_tokens", async () => {
  const paths: string[] = [];
  const fake: typeof fetch = async (url, options) => {
    const parsed = new URL(String(url));
    assert.equal(parsed.hostname, "api.cloudflare.com");
    assert.equal(parsed.search, "");
    assert.equal(
      new Headers(options?.headers).get("authorization"),
      `Bearer ${token}`,
    );
    assert.equal(options?.redirect, "error");
    paths.push(parsed.pathname);
    const body = JSON.parse(String(options?.body));
    if (parsed.pathname.endsWith("/embeddings")) {
      assert.equal(body.model, cloudflareEmbeddingModel);
      return Response.json({
        data: body.input
          .map((_: string, i: number) => ({ index: i, embedding: vec(i) }))
          .reverse(),
      });
    }
    assert.equal(body.model, defaultCloudflareModel);
    assert.equal(body.stream, false);
    assert.equal(body.max_tokens, 900);
    assert.deepEqual(body.response_format, { type: "json_object" });
    assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
    const { question, evidence } = JSON.parse(body.messages[1].content);
    assert.equal(question, "How does FluentTube work?");
    assert.deepEqual(Object.keys(evidence[0]).sort(), ["id", "text", "title"]);
    assert.match(body.messages[0].content, /Write claims in English/);
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              status: "answered",
              claims: [
                {
                  sourceId: evidence[0].id,
                  text: "FluentTube supports English learning.",
                  quote: evidence[0].text.slice(0, 68),
                },
              ],
            }),
          },
        },
      ],
    });
  };

  const adapter = cloudflareProvider(account, token, undefined, {
    fetcher: fake,
  });
  assert.equal(adapter.embeddingModelId, cloudflareEmbeddingModel);
  assert.deepEqual(
    await adapter.embedDocuments([fluenttube, fluenttube], signal),
    [vec(0), vec(1)],
  );
  const ask = makeAssistant(adapter, { getCorpus: () => [fluenttube] });
  const reply = await ask("How does FluentTube work?", "en");
  assert.equal(reply.mode, "hybrid-rag");
  assert.equal(reply.sources[0].href, "/en/projects/fluenttube/");
  assert.ok(
    paths.every((path) =>
      path.startsWith(`/client/v4/accounts/${account}/ai/v1/`),
    ),
  );
});

test("daily quota gets a UTC reset; transient 429 honors Retry-After", async () => {
  let now = Date.parse("2026-12-04T23:50:00Z");
  let calls = 0;
  const quota = cloudflareProvider(account, token, undefined, {
    now: () => now,
    fetcher: async () => {
      calls++;
      return Response.json(
        { success: false, errors: [{ code: 3036 }] },
        { status: 429 },
      );
    },
  });
  const ask = makeAssistant(quota, {
    getCorpus: () => [fluenttube],
    now: () => now,
  });
  assert.deepEqual((await ask("FluentTube", "en")).notice, {
    kind: "daily_quota",
    resetAt: "2026-12-05T00:00:00.000Z",
  });
  const firstCalls = calls;
  assert.deepEqual((await ask("FluentTube", "en")).notice, {
    kind: "daily_quota",
    resetAt: "2026-12-05T00:00:00.000Z",
  });
  assert.equal(calls, firstCalls);
  now = nextUtcMidnight(now);
  await ask("FluentTube", "en");
  assert.ok(calls > firstCalls);
  const temporary = cloudflareProvider(account, token, undefined, {
    fetcher: async () =>
      Response.json(
        { error: { code: 3040 } },
        { status: 429, headers: { "Retry-After": "12" } },
      ),
  });
  await assert.rejects(
    temporary.embedQuery("check", signal),
    (e) => e instanceof ProviderRateLimit && e.retryAfterSeconds === 12,
  );
  await assert.rejects(quota.embedQuery("check", signal), ProviderDailyQuota);
});

test("malformed or incomplete provider output cannot become a visitor answer", async () => {
  const adapter = cloudflareProvider(account, token, undefined, {
    fetcher: async (url) =>
      String(url).endsWith("/embeddings")
        ? Response.json({
            data: [
              { index: 0, embedding: vec(0) },
              { index: 0, embedding: vec(1) },
            ],
          })
        : Response.json({
            choices: [
              {
                finish_reason: "length",
                message: { content: '{"status":"answered"}' },
              },
            ],
          }),
  });
  await assert.rejects(
    adapter.embedDocuments([fluenttube, fluenttube], signal),
    /invalid embedding index/,
  );
  await assert.rejects(
    adapter.generate("FluentTube", "en", [fluenttube], signal),
    /Incomplete/,
  );
});

test("Cloudflare is selectable in production, while Gemini stays private and is never an automatic failover", async () => {
  const settings: Record<string, string> = {
    VERCEL_ENV: "production",
    GEMINI_API_KEY: "dummy-gemini-key",
    RAG_GEMINI_ENABLED: "true",
  };
  const get = (key: string) => settings[key];
  assert.equal(configureProvider(get, false), undefined);
  settings.VERCEL_ENV = "preview";
  assert.ok(configureProvider(get, false));
  settings.RAG_CLOUDFLARE_ENABLED = "true";
  assert.equal(configureProvider(get, false), undefined);
  settings.VERCEL_ENV = "production";
  settings.CLOUDFLARE_ACCOUNT_ID = account;
  settings.CLOUDFLARE_API_TOKEN = token;
  settings.RAG_CLOUDFLARE_MODEL = "@cf/google/gemma-4-26b-a4b-it";
  let hits = 0;
  const provider = configureProvider(get, false, async (input) => {
    hits++;
    assert.equal(new URL(String(input)).hostname, "api.cloudflare.com");
    return Response.json({ data: [{ index: 0, embedding: vec(0) }] });
  })!;
  await provider.embedQuery("check", signal);
  assert.equal(hits, 1);
  settings.RAG_CLOUDFLARE_MODEL = "https://not-a-hosted-model.invalid";
  assert.equal(configureProvider(get, false), undefined);
});

test("Workers AI forwards multi-turn user/assistant history and validates silent quotes", async () => {
  let capturedMessages: { role: string; content: string }[] = [];
  const adapter = cloudflareProvider(account, token, undefined, {
    fetcher: async (url, options) => {
      const parsed = new URL(String(url));
      const body = JSON.parse(String(options?.body));
      if (parsed.pathname.endsWith("/embeddings")) {
        return Response.json({ data: [{ index: 0, embedding: vec(0) }] });
      }
      capturedMessages = body.messages;
      const evidence = JSON.parse(
        body.messages[body.messages.length - 1].content,
      ).evidence;
      return Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                status: "answered",
                reply:
                  "I built FluentTube to turn your local videos into interactive speaking and dictation practice.",
                quotes: [
                  {
                    sourceId: evidence[0].id,
                    quote: evidence[0].text.slice(0, 68),
                  },
                ],
              }),
            },
          },
        ],
      });
    },
  });

  const ask = makeAssistant(adapter, { getCorpus: () => [fluenttube] });
  const reply = await ask("How does FluentTube work?", "en", undefined, {
    history: [
      { question: "hola", answer: "¡Hola! Soy el gemelo digital de Cristian." },
    ],
  });
  assert.equal(reply.status, "answered");
  assert.match(reply.reply ?? "", /FluentTube/);
  assert.equal(reply.sources[0].href, "/en/projects/fluenttube/");
  assert.deepEqual(
    capturedMessages.map((m) => m.role),
    ["system", "user", "assistant", "user"],
  );
  assert.equal(capturedMessages[1].content, "hola");
  assert.equal(
    capturedMessages[2].content,
    "¡Hola! Soy el gemelo digital de Cristian.",
  );
});
