import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { locales, defaultLang } from "../../i18n/ui";
import { getProjectsForLang } from "../../i18n/utils";
import { featureCopy } from "../../i18n/features";
import { isPublished } from "../../utils/blog";
import {
  articleCard,
  projectCard,
  sectionCards,
  type OGCardData,
} from "../../utils/og-data";
import { renderOGPng } from "../../utils/og-template";

export async function getStaticPaths() {
  const page = (route: string, card: OGCardData) => ({
    params: { route },
    props: { card },
  });
  // All five return routes open the same English game.
  const paths = [page("quiet-north", { section: "quiet-north" })];
  for (const lang of locales) {
    for (const card of sectionCards(lang, featureCopy(lang))) {
      paths.push(page(`${lang}/${card.section}`, card));
      if (lang === defaultLang && card.section === "home")
        paths.push(page("home", card));
    }
    for (const project of getProjectsForLang(lang)) {
      paths.push(
        page(`${lang}/projects/${project.id}`, projectCard(lang, project)),
      );
    }
  }
  for (const { data, body } of await getCollection("blog")) {
    if (isPublished(data))
      paths.push(
        page(`${data.lang}/blog/${data.slug}`, articleCard(data, body)),
      );
  }
  return paths;
}

export const GET: APIRoute = async ({ props }) => {
  const buffer = await renderOGPng(props.card as OGCardData);
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
};
