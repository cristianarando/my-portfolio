import assert from "node:assert/strict";

// Keep the evidence smoke test offline even on a configured development machine.
process.env.RAG_CLOUDFLARE_ENABLED = "false";
process.env.RAG_GEMINI_ENABLED = "false";
const { default: entry } =
  await import("../.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs");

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
  const r = await entry.fetch(
    new Request("https://example.com/api/portfolio-chat/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale, question }),
    }),
  );
  assert.equal(r.status, 200, question);
  assert.equal(r.headers.get("cache-control"), "no-store");
  const b = await r.json();
  const found = b.sources.map((s) => s.href).filter(Boolean);
  console.log(locale, question, found);
  if (expected) assert.ok(found.includes(expected), question);
  else {
    assert.deepEqual(b.sources, []);
    assert.equal(b.status, "insufficient_evidence");
  }
}

// Contact links from SITE (LinkedIn + localized CV)
const linkedinRes = await entry.fetch(
  new Request("https://example.com/api/portfolio-chat/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale: "en", question: "your linkedin?" }),
  }),
);
assert.equal(linkedinRes.status, 200);
const linkedinBody = await linkedinRes.json();
assert.equal(
  linkedinBody.sources[0]?.links?.linkedin,
  "https://linkedin.com/in/cristianarando",
);

const cvRes = await entry.fetch(
  new Request("https://example.com/api/portfolio-chat/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ locale: "es", question: "¿Dónde puedo ver tu CV?" }),
  }),
);
assert.equal(cvRes.status, 200);
const cvBody = await cvRes.json();
assert.ok(cvBody.sources.some((s) => s.links?.cv === "/cv/cv_es.pdf"));

// Multi-turn follow-up resolution on compiled endpoint
const followRes = await entry.fetch(
  new Request("https://example.com/api/portfolio-chat/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      locale: "en",
      question: "Is it open source?",
      history: [
        { question: "How does FluentTube work?", entities: ["fluenttube"] },
      ],
    }),
  }),
);
assert.equal(followRes.status, 200);
const followBody = await followRes.json();
assert.equal(followBody.sources[0]?.entity, "fluenttube");
assert.equal(
  followBody.sources[0]?.links?.github,
  "https://github.com/cristianarando/fluenttube",
);
