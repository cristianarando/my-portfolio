import { getCollection } from "astro:content";
import { isPublished } from "../utils/blog";
import { buildLlmsTxt } from "../utils/llms";

export async function GET() {
  const posts = await getCollection(
    "blog",
    ({ data }) => data.lang === "en" && isPublished(data),
  );
  const body = buildLlmsTxt(posts.map((post) => post.data));
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
