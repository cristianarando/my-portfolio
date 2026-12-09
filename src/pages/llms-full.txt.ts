import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCollection } from "astro:content";
import { isPublished } from "../utils/blog";
import { buildLlmsFullTxt } from "../utils/llms";

export async function GET() {
  const posts = await getCollection(
    "blog",
    ({ data }) => data.lang === "en" && isPublished(data),
  );
  const [profileMarkdown, adrMarkdown] = await Promise.all([
    readFile(path.resolve("src/data/digital-twin-profile.md"), "utf8"),
    readFile(path.resolve("docs/adr/001-portfolio-rag.md"), "utf8"),
  ]);

  const body = buildLlmsFullTxt(
    posts.map((post) => post.data),
    profileMarkdown,
    adrMarkdown,
  );
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
