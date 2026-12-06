import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  articlePassages,
  canonicalCorpus,
  type Locale,
  type Passage,
} from "../src/lib/portfolio-rag/corpus.ts";
import {
  buildLexicalIndex,
  fuse,
  lexicalRank,
  pickEvidence,
  semanticRank,
  type Candidate,
  type Vector,
} from "../src/lib/portfolio-rag/retrieve.ts";
import { configureProvider } from "../src/lib/portfolio-rag/config.ts";
import { loadBlogPostsFromDisk } from "./load-blog-posts.ts";
import { cases } from "./rag-cases.ts";

const live = process.argv.includes("--live-embeddings");
if (live && process.env.RAG_EVAL_LIVE !== "1") {
  throw new Error(
    "Live embeddings require RAG_EVAL_LIVE=1 and a configured provider",
  );
}
const provider = live
  ? configureProvider((name) => process.env[name], true)
  : undefined;
if (live && !provider) {
  throw new Error(
    "Set a provider flag and valid credentials for live embeddings",
  );
}

const profilePath = path.resolve("src/data/digital-twin-profile.md");
const profileMarkdown = existsSync(profilePath)
  ? readFileSync(profilePath, "utf8")
  : "";
const posts = loadBlogPostsFromDisk();
const canonical: Passage[] = [
  ...canonicalCorpus(profileMarkdown),
  ...articlePassages(posts),
];
const lexicalIndex = buildLexicalIndex(canonical, "en");

let vectors: Vector[] = [];
if (provider) {
  vectors = await provider.embedDocuments(
    canonical,
    AbortSignal.timeout(30_000),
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
  const lexical = lexicalRank(lexicalIndex, entry.question, "en");
  const rank: Record<string, Candidate[]> = { lexical };
  if (provider) {
    const query = await provider.embedQuery(
      entry.question,
      AbortSignal.timeout(15_000),
    );
    rank.semantic = semanticRank(canonical, vectors, query);
    rank.hybrid = fuse([lexical, rank.semantic], 30, entry.question);
  }
  rows.push({
    id: entry.id,
    locale: entry.locale,
    expected: entry.entities,
    results: Object.fromEntries(
      Object.entries(rank).map(([k, v]) => [
        k,
        [...new Set(pickEvidence(v, entry.question, 5).map((p) => p.entity))],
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
    outsideCorpusTotal: rows.filter((x) => !x.expected.length).length,
  };
});

console.log(
  JSON.stringify(
    {
      mode: live ? "live_embeddings_no_generation" : "offline_lexical_baseline",
      canonicalPassages: canonical.length,
      metrics,
      rows,
    },
    null,
    2,
  ),
);

for (const metric of metrics) {
  if (
    metric.entityRecallAt5 < 0.95 ||
    metric.noCandidateOutsideCorpus !== metric.outsideCorpusTotal
  ) {
    console.error(
      `Eval gate failed for ${metric.name}: recall=${metric.entityRecallAt5}, outside=${metric.noCandidateOutsideCorpus}/${metric.outsideCorpusTotal}`,
    );
    process.exit(1);
  }
}
