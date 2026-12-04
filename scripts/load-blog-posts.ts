import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Article } from "../src/lib/portfolio-rag/corpus.ts";

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatter(raw: string): {
  data: Record<string, unknown>;
  body: string;
} {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };
  const [, yamlBlock, body] = match;
  const data: Record<string, unknown> = {};
  let listKey: string | null = null;

  for (const line of yamlBlock.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const listItem = line.match(/^\s*-\s+(.*)$/);
    if (listItem && listKey) {
      const target = (data[listKey] as string[] | undefined) ?? [];
      target.push(stripQuotes(listItem[1]));
      data[listKey] = target;
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.*)$/);
    if (!kv) {
      listKey = null;
      continue;
    }
    const [, key, rawValue] = kv;
    const val = rawValue.trim();
    if (!val) {
      data[key] = [];
      listKey = key;
      continue;
    }
    listKey = null;
    if (val.startsWith("[") && val.endsWith("]")) {
      data[key] = val
        .slice(1, -1)
        .split(",")
        .map((item) => stripQuotes(item))
        .filter(Boolean);
    } else if (val === "true" || val === "false") {
      data[key] = val === "true";
    } else {
      data[key] = stripQuotes(val);
    }
  }
  return { data, body };
}

export function loadBlogPostsFromDisk(
  rootDir = path.resolve("src/content/blog"),
): Article[] {
  const posts: Article[] = [];
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(rootDir, entry.name);
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".mdx") && !file.endsWith(".md")) continue;
      if (file.startsWith("_")) continue;
      const raw = readFileSync(path.join(dir, file), "utf8");
      const { data, body } = parseFrontmatter(raw);
      posts.push({
        slug: String(data.slug ?? file.replace(/\.[^/.]+$/, "")),
        lang: String(data.lang ?? entry.name),
        title: String(data.title ?? ""),
        description: String(data.description ?? ""),
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        category: data.category ? String(data.category) : undefined,
        draft: Boolean(data.draft),
        date: new Date(String(data.date ?? "1970-01-01")),
        body,
      });
    }
  }
  return posts;
}
