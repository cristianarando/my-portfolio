import path from "node:path";
import type { OGSection } from "../config/og.ts";
import type { FeatureCopy } from "../i18n/features.ts";
import { useTranslations, type Lang } from "../i18n/ui.ts";
import type { Project } from "../types/index.ts";
import { getReadTime } from "./blog.ts";
import { resolveArticleSection } from "./seo.ts";

interface Caption {
  lang: Lang;
  title: string;
  subtitle: string;
  meta: string;
}

export interface IllustratedCard extends Caption {
  section: Exclude<OGSection, "home" | "search" | "quiet-north">;
  image: string;
  slug?: string;
}

export type ContentCard = IllustratedCard | (Caption & { section: "search" });
export type OGCardData =
  | { section: "quiet-north" }
  | { section: "home"; lang: Lang }
  | ContentCard;

const cover = (name: string) => path.resolve("src/assets/images", name);

export function sectionCards(lang: Lang, copy: FeatureCopy): OGCardData[] {
  const t = useTranslations(lang);
  const sections = [
    ["blog", t("blog.title"), "blog/hello-world.webp"],
    [
      "projects",
      t("projects.title"),
      "projects/kerr-spacetime-workstation.webp",
    ],
    ["uses", t("uses.title"), "og/keyboard.svg"],
    ["bookshelf", copy.bookshelf, "blog/my-bookshelf.webp"],
    ["library", copy.library, "blog/my-most-notable-reads.webp"],
    ["series", copy.series, "blog/notes-from-underground.webp"],
  ] as const;
  return [
    { section: "home", lang },
    ...sections.map(([section, title, artwork]) => ({
      section,
      lang,
      title,
      subtitle: t(`og.${section}`),
      meta: `/${lang}/${section}/`,
      image: cover(artwork),
    })),
    {
      section: "search",
      lang,
      title: copy.search,
      subtitle: t("og.search"),
      meta: `/${lang}/search/`,
    },
  ];
}

// Separate an editorial subtitle from the headline without discarding either.
function heading(title: string) {
  const [headline, subtitle] = title.split(
    /(?:[:：]\s*|\s+[-–—·]\s+|\s+(?=\())(.+)/u,
  );
  return { title: headline, subtitle: subtitle || "" };
}

export function projectCard(lang: Lang, project: Project): IllustratedCard {
  return {
    section: "project",
    lang,
    slug: project.id,
    ...heading(project.title),
    meta: project.tech.slice(0, 3).join("  /  "),
    image: path.resolve("." + project.image),
  };
}

interface Post {
  lang: Lang;
  title: string;
  slug: string;
  date: Date;
  tags: string[];
  category?: string;
}

export function articleCard(post: Post, body?: string): IllustratedCard {
  const { lang, slug, date } = post;
  const t = useTranslations(lang);
  const time = `${getReadTime(body, lang)}${lang === "ja" ? "" : " "}${t("blog.readTime")}`;
  const published = date.toLocaleDateString(lang, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const subject = resolveArticleSection(post.category, post.tags, lang);
  return {
    section: "article",
    lang,
    slug,
    ...heading(post.title),
    meta: [subject, published, time].join("  /  "),
    image: cover(`blog/${slug}.webp`),
  };
}
