import assert from "node:assert/strict";
import { cases } from "./rag-cases.ts";
import { isValidResult } from "../src/scripts/chat-state.ts";
import { SITE } from "../src/config/site.ts";
import { ragLocales } from "../src/lib/portfolio-rag/corpus.ts";

// Keep the evidence smoke test offline even on a configured development machine.
process.env.RAG_CLOUDFLARE_ENABLED = "false";
process.env.RAG_GEMINI_ENABLED = "false";
const { default: entry } =
  await import("../.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs");

async function ask(locale, question, history) {
  const response = await entry.fetch(
    new Request("https://example.com/api/portfolio-chat/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale, question, history }),
    }),
  );
  assert.equal(response.status, 200, question);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const result = await response.json();
  assert.ok(isValidResult(result), question);
  return result;
}

// Check the source cards visitors can actually open.
for (const { locale, question, entities } of cases) {
  const result = await ask(locale, question);
  const visible = result.sources.map((source) => source.entity);
  for (const entity of entities)
    assert.ok(
      visible.includes(entity),
      `${question}: missing ${entity} in ${visible}`,
    );
  if (!entities.length) assert.deepEqual(visible, [], question);
}
console.log(
  `Verified visible sources for ${cases.length} offline chat queries.`,
);

const examples = [
  [
    "es",
    "¿Qué escribió sobre Memorias del subsuelo?",
    "/es/blog/notes-from-underground/",
  ],
  [
    "es",
    "¿Que hizo Cristian como freelance?",
    "/es/#experience-independent-systems-engineer",
  ],
  ["es", "¿Qué credenciales de IA tiene publicadas?", "/es/#credentials-ai"],
  ["es", "¿Qué estudios universitarios tiene?", "/es/#academic-umss-lic"],
  ["en", "Which backend skills does Cristian list?", "/en/#skills-backend"],
  ["en", "What is Cristian's English level?", "/en/#language-en"],
  ["en", "What does OneLink SaaS do?", "/en/projects/onelink-saas/"],
  ["en", "Which books are in Cristian's bookshelf?", "/en/bookshelf/"],
  ["de", "Wie funktioniert FluentTube?", "/de/projects/fluenttube/"],
  ["ru", "Как работает проект FluentTube?", "/ru/projects/fluenttube/"],
  ["ja", "FluentTubeはどのように動きますか？", "/ja/projects/fluenttube/"],
  ["es", "¿Cuál es la tarifa por hora de Cristian?", null],
];

for (const [locale, question, expected] of examples) {
  const b = await ask(locale, question);
  const found = b.sources.map((s) => s.href).filter(Boolean);
  console.log(locale, question, found);
  if (expected) assert.ok(found.includes(expected), question);
  else {
    assert.deepEqual(b.sources, []);
    assert.equal(b.status, "insufficient_evidence");
  }
}

// Contact links from SITE (LinkedIn + localized CV)
for (const locale of ragLocales) {
  const linkedin = await ask(locale, "LinkedIn");
  assert.equal(linkedin.sources[0]?.links?.linkedin, SITE.social.linkedin);
  const cv = await ask(
    locale,
    locale === "es" ? "¿Dónde puedo ver tu CV?" : "CV",
  );
  assert.ok(cv.sources.some((s) => s.links?.cv === SITE.cv[locale]));
}

// Multi-turn follow-up resolution on compiled endpoint
const followBody = await ask("en", "Is it open source?", [
  { question: "How does FluentTube work?", entities: ["fluenttube"] },
]);
assert.equal(followBody.sources[0]?.entity, "fluenttube");
assert.equal(
  followBody.sources[0]?.links?.github,
  "https://github.com/cristianarando/fluenttube",
);
