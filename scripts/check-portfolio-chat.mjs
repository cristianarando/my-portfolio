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
  const found = b.sources.map((s) => s.href);
  console.log(question, found);
  if (expected) assert.ok(found.includes(expected), question);
  else {
    assert.deepEqual(found, []);
    assert.equal(b.status, "insufficient_evidence");
  }
}
