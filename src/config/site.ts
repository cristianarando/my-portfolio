// ── Site-wide constants ──
// Single source of truth for personal data, social links, and meta info.
// Eliminates hardcoded values scattered across Hero, Contact, Footer, etc.

import { home } from "../i18n/locales/en/home.ts";
import type { Lang } from "../i18n/utils.ts";

export const SITE = {
  name: home["home.name"],
  jobTitle: home["home.subtitle"],
  title: `${home["home.name"]} — ${home["home.subtitle"]}`,
  description: home["site.description"],
  email: "crisarandosyse@gmail.com",
  url: "https://cristianarando.dev",
  links: "https://links.cristianarando.dev",
  social: {
    github: "https://github.com/cristianarando",
    linkedin: "https://linkedin.com/in/cristianarando",
    twitter: "@cristianarando",
  },
  cv: {
    en: "/cv/cv_en.pdf",
    es: "/cv/cv_es.pdf",
    de: "/cv/cv_de.pdf",
    ja: "/cv/cv_ja.pdf",
    ru: "/cv/cv_ru.pdf",
  } satisfies Record<Lang, string>,
} as const;
