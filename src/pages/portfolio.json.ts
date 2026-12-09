import { getCollection } from "astro:content";
import { isPublished } from "../utils/blog";
import { buildPortfolioJson } from "../utils/llms";

export async function GET() {
  const posts = await getCollection(
    "blog",
    ({ data }) => data.lang === "en" && isPublished(data),
  );
  const snapshot = buildPortfolioJson(posts.map((post) => post.data));
  return Response.json(snapshot);
}
