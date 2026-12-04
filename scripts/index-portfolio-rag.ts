import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  articlePassages,
  corpusFor,
  passageHash,
  ragLocales,
  type Passage,
} from "../src/lib/portfolio-rag/corpus.ts";
import {
  cloudflareEmbeddingModel,
  cloudflareProvider,
} from "../src/lib/portfolio-rag/cloudflare.ts";
import {
  quantizeVector,
  type VectorSnapshot,
} from "../src/lib/portfolio-rag/vectors.ts";
import { loadBlogPostsFromDisk } from "./load-blog-posts.ts";

const snapshotPath = path.resolve("src/data/portfolio-rag-vectors.json");
const force = process.argv.includes("--force");
const checkOnly = process.argv.includes("--check");

const posts = loadBlogPostsFromDisk();
const fullCorpus: Passage[] = ragLocales.flatMap((locale) => [
  ...corpusFor(locale),
  ...articlePassages(posts, locale),
]);

const existing: VectorSnapshot = existsSync(snapshotPath)
  ? (JSON.parse(readFileSync(snapshotPath, "utf8")) as VectorSnapshot)
  : { model: cloudflareEmbeddingModel, dimensions: 1024, entries: {} };

const activeHashes = new Set(fullCorpus.map((p) => passageHash(p)));
const nextEntries: VectorSnapshot["entries"] = {};
if (!force && existing.model === cloudflareEmbeddingModel && existing.entries) {
  for (const [hash, entry] of Object.entries(existing.entries)) {
    if (activeHashes.has(hash)) nextEntries[hash] = entry;
  }
}

const pending = fullCorpus.filter((p) => !(passageHash(p) in nextEntries));

if (checkOnly) {
  console.log(
    JSON.stringify(
      {
        model: cloudflareEmbeddingModel,
        locales: ragLocales,
        totalPassages: fullCorpus.length,
        cachedPassages: fullCorpus.length - pending.length,
        missingPassages: pending.length,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

if (!pending.length) {
  const updated: VectorSnapshot = {
    model: cloudflareEmbeddingModel,
    dimensions: existing.dimensions || 1024,
    entries: nextEntries,
  };
  writeFileSync(snapshotPath, JSON.stringify(updated, null, 2) + "\n");
  console.log(
    `Vector snapshot is up to date (${Object.keys(nextEntries).length} passages across ${ragLocales.length} locales).`,
  );
  process.exit(0);
}

const account = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
if (!account || !token) {
  console.error(
    `Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN (${pending.length} passages need embedding).`,
  );
  console.error(
    "Run with credentials: node --env-file=.env.local scripts/index-portfolio-rag.ts",
  );
  process.exit(1);
}

const provider = cloudflareProvider(account, token);
const vectors = await provider.embedDocuments(
  pending,
  AbortSignal.timeout(60_000),
);
const dimensions = vectors[0]?.length ?? existing.dimensions ?? 1024;
for (let i = 0; i < pending.length; i++) {
  nextEntries[passageHash(pending[i])] = quantizeVector(vectors[i]);
}

const snapshot: VectorSnapshot = {
  model: cloudflareEmbeddingModel,
  dimensions,
  entries: nextEntries,
};
writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2) + "\n");
console.log(
  `Indexed ${pending.length} passages (total ${Object.keys(nextEntries).length}, ${dimensions} dims, Int8 quantized) -> ${snapshotPath}`,
);
