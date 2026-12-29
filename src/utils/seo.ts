import { SITE } from "../config/site.ts";
import { ogUrl } from "../config/og.ts";
import { locales, OG_LOCALES, useTranslations, type Lang } from "../i18n/ui.ts";
export type { Lang } from "../i18n/ui.ts";

export interface SEOProps {
  author?: string;
  noindex?: boolean;
  title?: string;
  description?: string;
  image?: string | ImageMetadata;
  imageAlt?: string;
  type?: "website" | "article";
  publishDate?: Date;
  updatedDate?: Date;
  tags?: string[];
  category?: string;
}

export interface PageMetadata extends SEOProps {
  structuredDataType?: "profile" | "collection";
  wordCount?: number;
  faq?: Array<{ question: string; answer: string }>;
}

export type ResolvedSEO = ReturnType<typeof resolveSEOData>;

const ARTICLE_SECTIONS: Record<Lang, Record<string, string>> = {
  en: {
    technology: "Technology",
    security: "Cybersecurity",
    philosophy: "Philosophy",
    literature: "Literature",
  },
  es: {
    technology: "Tecnología",
    security: "Ciberseguridad",
    philosophy: "Filosofía",
    literature: "Literatura",
  },
  de: {
    technology: "Technologie",
    security: "Cybersicherheit",
    philosophy: "Philosophie",
    literature: "Literatur",
  },
  ru: {
    technology: "Технологии",
    security: "Кибербезопасность",
    philosophy: "Философия",
    literature: "Литература",
  },
  ja: {
    technology: "テクノロジー",
    security: "サイバーセキュリティ",
    philosophy: "哲学",
    literature: "文学",
  },
};

export function resolveArticleSection(
  category?: string,
  tags?: string[],
  lang: Lang = "en",
): string {
  const dict = ARTICLE_SECTIONS[lang] || ARTICLE_SECTIONS.en;
  if (category && dict[category]) return dict[category];
  const lowerTags = (tags || []).map((t) => t.toLowerCase());
  if (
    lowerTags.some((t) =>
      [
        "cybersecurity",
        "ciberseguridad",
        "cybersicherheit",
        "кибербезопасность",
        "サイバーセキュリティ",
        "owasp",
        "penetration testing",
        "security",
      ].includes(t),
    )
  ) {
    return dict.security;
  }
  if (
    lowerTags.some((t) =>
      [
        "literature",
        "literatura",
        "literatur",
        "литература",
        "文学",
        "dostoevsky",
        "classics",
        "books",
        "bookshelf",
      ].includes(t),
    )
  ) {
    return dict.literature;
  }
  if (
    lowerTags.some((t) =>
      [
        "philosophy",
        "filosofía",
        "philosophie",
        "философия",
        "哲学",
        "logic",
        "epistemology",
        "cognition",
      ].includes(t),
    )
  ) {
    return dict.philosophy;
  }
  return dict.technology;
}

export function homeImageAlt(lang: Lang) {
  const t = useTranslations(lang);
  return `${SITE.name} — ${t("home.subtitle")} · ${t("og.kerrAlt")}`;
}

const indexes = [
  "blog",
  "projects",
  "uses",
  "bookshelf",
  "library",
  "series",
  "search",
] as const;

function socialSection(pathname: string, lang: Lang) {
  const path = pathname.replace(/\/$/, "");
  if (!path || path === `/${lang}`) return "home";
  if (!path.startsWith(`/${lang}/`)) return;
  const page = path.slice(lang.length + 2);
  if (/^blog\/[a-z0-9-]+$/.test(page)) return "article";
  if (/^projects\/[a-z0-9-]+$/.test(page)) return "project";
  return indexes.find((section) => section === page);
}

export function resolveSEOData(props: SEOProps, url: URL, lang: Lang) {
  const t = useTranslations(lang);
  const pathname = url.pathname;

  const cleanSiteUrl = SITE.url.replace(/\/$/, "");
  // Astro prerenders /404/ as a file instead of a directory.
  const canonicalUrl = new URL(
    pathname === "/404/" ? "/404.html" : pathname,
    cleanSiteUrl,
  ).href;

  const section = socialSection(pathname, lang);
  const isHome = section === "home";
  const isProjects = section === "projects" || section === "project";
  const isBlogIndex = section === "blog";

  // Determine localized title
  const authorName = t("home.name") || SITE.name;
  let title = props.title;
  if (title) {
    // Strip trailing redundant author attribution (e.g. " - Cristian Arando") before appending suffix
    const redundantDash = new RegExp(
      `\\s*[-—|]\\s*(?:${SITE.name}|${authorName})$`,
      "i",
    );
    const cleanedTitle = title.replace(redundantDash, "").trim();
    if (props.type === "article" && !isProjects) {
      title =
        cleanedTitle.includes(authorName) || cleanedTitle.includes(SITE.name)
          ? `${cleanedTitle} | ${t("blog.title")}`
          : `${cleanedTitle} | ${t("blog.title")} | ${authorName}`;
    } else if (section === "project") {
      title = `${cleanedTitle} | ${t("projects.title")} | ${authorName}`;
    } else {
      title = `${cleanedTitle} | ${authorName}`;
    }
  } else {
    if (isHome) {
      title = `${authorName} — ${t("home.subtitle")}`;
    } else if (isProjects) {
      title = `${t("projects.title")} | ${authorName}`;
    } else if (isBlogIndex) {
      title = `${t("blog.title")} | ${authorName}`;
    } else {
      title = t("site.title") || SITE.title;
    }
  }

  // Determine localized description
  let description = props.description;
  if (!description) {
    if (isHome) {
      description =
        t("site.description") || t("home.tagline") || SITE.description;
    } else if (isProjects) {
      description =
        t("projects.subtitlePage") || t("site.description") || SITE.description;
    } else if (isBlogIndex) {
      description =
        t("blog.subtitlePage") || t("site.description") || SITE.description;
    } else {
      description = t("site.description") || SITE.description;
    }
  }

  const ogLocale = OG_LOCALES[lang] || "en_US";

  // Resolve OpenGraph & Twitter Image URL and Dimensions
  let imageUrl: string;
  let imageWidth = "1200";
  let imageHeight = "630";
  let fullImageAlt = title;

  if (section) {
    const route = isHome ? `${lang}/home` : pathname.replace(/^\/|\/$/g, "");
    imageUrl = ogUrl(route, section);
    if (section === "home") {
      fullImageAlt = homeImageAlt(lang);
    } else if (section !== "article" && section !== "project") {
      fullImageAlt = `${title}. ${t(`og.${section}`)}`;
    }
  } else if (props.image) {
    fullImageAlt = props.imageAlt || title;
    const imageSource = props.image;
    imageUrl =
      typeof imageSource === "string"
        ? imageSource.startsWith("http")
          ? imageSource
          : `${cleanSiteUrl}${imageSource}`
        : new URL(imageSource.src, cleanSiteUrl).href;
    imageWidth =
      typeof imageSource === "object" ? imageSource.width.toString() : "1200";
    imageHeight =
      typeof imageSource === "object" ? imageSource.height.toString() : "630";
  } else {
    imageUrl = ogUrl("home", "home");
    fullImageAlt = homeImageAlt("en");
  }
  const articleSection = resolveArticleSection(
    props.category,
    props.tags,
    lang,
  );

  return {
    lang,
    t,
    title,
    description,
    canonicalUrl,
    cleanSiteUrl,
    isHome,
    isProjects,
    isBlogIndex,
    ogLocale,
    imageUrl,
    fullImageAlt,
    imageWidth,
    imageHeight,
    pathname,
    articleSection,
  };
}

export function getAlternateUrls(
  pathname: string,
  activeLocales: string[],
  cleanSiteUrl: string,
) {
  return activeLocales.map((locale) => {
    const segments = pathname.split("/");
    if (segments.length > 1 && locales.includes(segments[1] as Lang)) {
      segments[1] = locale;
    }
    const newPathname = segments.join("/");
    return {
      lang: locale,
      url: new URL(newPathname, cleanSiteUrl).href,
    };
  });
}
