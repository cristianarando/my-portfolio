import { corpusFor, type Locale } from "../src/lib/portfolio-rag/corpus.ts";
import {
  fuse,
  evidenceScope,
  lexicalRank,
  semanticRank,
  pickEvidence,
  type Candidate,
  type Vector,
} from "../src/lib/portfolio-rag/retrieve.ts";
import { configureProvider } from "../src/lib/portfolio-rag/config.ts";
import { cases } from "./rag-cases.ts";

const live = process.argv.includes("--live-embeddings");
if (live && process.env.RAG_EVAL_LIVE !== "1")
  throw new Error(
    "Live embeddings require RAG_EVAL_LIVE=1 and a configured provider",
  );
const provider = live
  ? configureProvider((name) => process.env[name], true)
  : undefined;
if (live && !provider)
  throw new Error(
    "Set a provider flag and valid credentials for live embeddings",
  );
const corpus = { es: corpusFor("es"), en: corpusFor("en") };
const vectors = new Map<Locale, Vector[]>();
if (provider) {
  for (const locale of ["en", "es"] as const)
    vectors.set(
      locale,
      await provider.embedDocuments(corpus[locale], AbortSignal.timeout(18000)),
    );
}

type Result = {
  id: string;
  locale: Locale;
  expected: string[];
  results: Record<string, string[]>;
};
const rows: Result[] = [];
for (const entry of cases) {
  const selected = corpus[entry.locale];
  const lexical = lexicalRank(selected, entry.question);
  const scope = evidenceScope(selected, entry.question);
  const rank: Record<string, Candidate[]> = { lexical };
  if (provider) {
    const query = await provider.embedQuery(
      entry.question,
      AbortSignal.timeout(15000),
    );
    rank.semantic = semanticRank(
      selected,
      vectors.get(entry.locale) ?? [],
      query,
    );
    rank.hybrid = fuse([lexical, rank.semantic]);
  }
  rows.push({
    id: entry.id,
    locale: entry.locale,
    expected: entry.entities,
    results: Object.fromEntries(
      Object.entries(rank).map(([k, v]) => [
        k,
        [
          ...new Set(
            pickEvidence(
              v.filter(({ passage }) => scope(passage)),
              entry.question,
              5,
            ).map((p) => p.entity),
          ),
        ],
      ]),
    ),
  });
}

const scored = rows.filter((row) => row.expected.length);
const metrics = Object.keys(rows[0].results).map((name) => {
  const recall = (row: Result) =>
    row.expected.filter((e) => row.results[name].includes(e)).length /
    row.expected.length;
  return {
    name,
    cases: scored.length,
    entityRecallAt5: scored.reduce((s, x) => s + recall(x), 0) / scored.length,
    fullCoverage: scored.filter((x) => recall(x) === 1).length,
    noCandidateOutsideCorpus: rows.filter(
      (x) => !x.expected.length && !x.results[name].length,
    ).length,
  };
});
console.log(
  JSON.stringify(
    {
      mode: live ? "live_embeddings_no_generation" : "offline_lexical_baseline",
      metrics,
      rows,
    },
    null,
    2,
  ),
);
