import { SITE } from "../../config/site.ts";
import { caseStudiesByLang } from "../../data/case-studies.ts";
import type { ProjectId } from "../../data/projects.ts";
import { fluenttubeByLang } from "../../i18n/fluenttube.ts";
import { certifications as certificationsDe } from "../../i18n/locales/de/certifications.ts";
import { education as educationDe } from "../../i18n/locales/de/education.ts";
import { experience as experienceDe } from "../../i18n/locales/de/experience.ts";
import { home as homeDe } from "../../i18n/locales/de/home.ts";
import { languages as languagesDe } from "../../i18n/locales/de/languages.ts";
import { projectCopy as projectsDe } from "../../i18n/locales/de/projects.ts";
import { skills as skillsDe } from "../../i18n/locales/de/skills.ts";
import { certifications as certificationsEn } from "../../i18n/locales/en/certifications.ts";
import { education as educationEn } from "../../i18n/locales/en/education.ts";
import { experience as experienceEn } from "../../i18n/locales/en/experience.ts";
import { home as homeEn } from "../../i18n/locales/en/home.ts";
import { languages as languagesEn } from "../../i18n/locales/en/languages.ts";
import { projectCopy as projectsEn } from "../../i18n/locales/en/projects.ts";
import { skills as skillsEn } from "../../i18n/locales/en/skills.ts";
import { certifications as certificationsEs } from "../../i18n/locales/es/certifications.ts";
import { education as educationEs } from "../../i18n/locales/es/education.ts";
import { experience as experienceEs } from "../../i18n/locales/es/experience.ts";
import { home as homeEs } from "../../i18n/locales/es/home.ts";
import { languages as languagesEs } from "../../i18n/locales/es/languages.ts";
import { projectCopy as projectsEs } from "../../i18n/locales/es/projects.ts";
import { skills as skillsEs } from "../../i18n/locales/es/skills.ts";
import { certifications as certificationsJa } from "../../i18n/locales/ja/certifications.ts";
import { education as educationJa } from "../../i18n/locales/ja/education.ts";
import { experience as experienceJa } from "../../i18n/locales/ja/experience.ts";
import { home as homeJa } from "../../i18n/locales/ja/home.ts";
import { languages as languagesJa } from "../../i18n/locales/ja/languages.ts";
import { projectCopy as projectsJa } from "../../i18n/locales/ja/projects.ts";
import { skills as skillsJa } from "../../i18n/locales/ja/skills.ts";
import { certifications as certificationsRu } from "../../i18n/locales/ru/certifications.ts";
import { education as educationRu } from "../../i18n/locales/ru/education.ts";
import { experience as experienceRu } from "../../i18n/locales/ru/experience.ts";
import { home as homeRu } from "../../i18n/locales/ru/home.ts";
import { languages as languagesRu } from "../../i18n/locales/ru/languages.ts";
import { projectCopy as projectsRu } from "../../i18n/locales/ru/projects.ts";
import { skills as skillsRu } from "../../i18n/locales/ru/skills.ts";
import type { Locale } from "./corpus.ts";
import type { Evidence } from "./service.ts";

type NonEnLocale = Exclude<Locale, "en">;

const profiles = {
  es: {
    experience: experienceEs,
    education: educationEs,
    certifications: certificationsEs,
    skills: skillsEs,
    home: homeEs,
    languages: languagesEs,
    projects: projectsEs,
  },
  en: {
    experience: experienceEn,
    education: educationEn,
    certifications: certificationsEn,
    skills: skillsEn,
    home: homeEn,
    languages: languagesEn,
    projects: projectsEn,
  },
  de: {
    experience: experienceDe,
    education: educationDe,
    certifications: certificationsDe,
    skills: skillsDe,
    home: homeDe,
    languages: languagesDe,
    projects: projectsDe,
  },
  ja: {
    experience: experienceJa,
    education: educationJa,
    certifications: certificationsJa,
    skills: skillsJa,
    home: homeJa,
    languages: languagesJa,
    projects: projectsJa,
  },
  ru: {
    experience: experienceRu,
    education: educationRu,
    certifications: certificationsRu,
    skills: skillsRu,
    home: homeRu,
    languages: languagesRu,
    projects: projectsRu,
  },
} as const;

function profileSource(evidence: Evidence, locale: Locale) {
  const {
    experience,
    education,
    certifications,
    skills,
    home,
    languages,
    projects,
  } = profiles[locale];
  const { entity, id } = evidence;
  const role = experience.find(
    (item) =>
      item.id === (entity === "dtic" ? "dtic-fullstack-intern" : entity),
  );
  if (role)
    return {
      title: `${role.company} · ${role.title}`,
      section: home["experience.title"],
      quote: [
        role.date,
        role.workMode,
        role.location,
        role.employment,
        role.description,
        ...role.responsibilities,
        role.tags.join(", "),
      ]
        .filter(Boolean)
        .join(" · "),
    };
  if (entity === "experience-catalog")
    return {
      title: home["experience.title"],
      quote: experience
        .map((item) => `${item.company} (${item.date})`)
        .join(" · "),
    };
  const program = education.find((item) => item.id === entity);
  if (program)
    return {
      title: program.title,
      section: home["education.tabAcademic"],
      quote: [
        program.institution,
        program.date,
        program.gpa && `${home["education.gpa"]} · ${program.gpa}`,
        program.description,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  const section = home["education.tabCerts"];
  if (entity === "credential-catalog") {
    return {
      title: section,
      section,
      quote: certifications
        .map((group) => `${group.name} (${group.items.length})`)
        .join(" · "),
    };
  }
  for (const group of certifications) {
    if (entity === `credentials-${group.id}`)
      return {
        title: group.name,
        section,
        quote: group.items.map((item) => item.title).join(" · "),
      };
    const item = group.items.find((item) => item.id === entity);
    if (item)
      return {
        title: item.title,
        section,
        quote: [item.institution, item.date, item.description]
          .filter(Boolean)
          .join(" · "),
      };
  }
  const skill = skills.find((item) => `skill-${item.id}` === entity);
  if (skill)
    return {
      title: skill.name,
      section: home["skills.title"],
      quote: skill.items.join(", "),
    };
  if (entity === "skill-catalog")
    return {
      title: home["skills.title"],
      quote: skills.map((item) => item.name).join(" · "),
    };
  const language = languages.find((item) => `language-${item.id}` === entity);
  if (language)
    return {
      title: language.name,
      section: home["education.tabLanguages"],
      quote: language.description,
    };
  if (entity === "about")
    return {
      title: home["home.name"],
      section: home["about.title"],
      quote: [home["about.p1"], home["about.p2"], home["about.p3"]].join(" "),
    };
  if (Object.hasOwn(projects, entity)) {
    const key = entity as ProjectId;
    const project = projects[key];
    const study = caseStudiesByLang[locale][key];
    const quote = id.endsWith(":architecture")
      ? study.architecture[0]
      : id.endsWith(":tradeoffs")
        ? study.lesson
        : id.endsWith(":features") && key === "fluenttube"
          ? fluenttubeByLang[locale].features[0]
          : project.description;
    return { title: project.title, section: home["projects.title"], quote };
  }
  return undefined;
}

const entityTitleMap: Record<NonEnLocale, Record<string, string>> = {
  es: {
    "project-catalog": "Catálogo de proyectos",
    "uses-hardware": "Hardware y Estación de Trabajo",
    "uses-software": "Software y Herramientas",
    "uses-office": "Mobiliario y Entorno",
    bookshelf: "Biblioteca",
    "contact-overview": "Contacto y Redes",
    "contact-linkedin": "Perfil de LinkedIn",
    "contact-github": "Perfil de GitHub",
    "contact-email": "Correo Público",
    "contact-cv": "Currículum Vitae (CV)",
    "contact-twitter": "X / Twitter y Enlaces",
    "profile-favourite-author-impactful-books": "Biblioteca",
  },
  de: {
    "project-catalog": "Projektkatalog",
    "uses-hardware": "Hardware & Arbeitsbereich",
    "uses-software": "Software & Tools",
    "uses-office": "Büroausstattung",
    bookshelf: "Bücherregal",
    "contact-overview": "Kontakt & Profile",
    "contact-linkedin": "LinkedIn-Profil",
    "contact-github": "GitHub-Profil",
    "contact-email": "Öffentliche E-Mail",
    "contact-cv": "Lebenslauf (CV)",
    "contact-twitter": "X / Twitter & Links",
    "profile-favourite-author-impactful-books": "Bücherregal",
  },
  ru: {
    "project-catalog": "Каталог проектов",
    "uses-hardware": "Оборудование и рабочее место",
    "uses-software": "Программное обеспечение и инструменты",
    "uses-office": "Офисное окружение",
    bookshelf: "Книжная полка",
    "contact-overview": "Контакты и ссылки",
    "contact-linkedin": "Профиль LinkedIn",
    "contact-github": "Профиль GitHub",
    "contact-email": "Публичная почта",
    "contact-cv": "Резюме (CV)",
    "contact-twitter": "X / Twitter и ссылки",
    "profile-favourite-author-impactful-books": "Книжная полка",
  },
  ja: {
    "project-catalog": "プロジェクト一覧",
    "uses-hardware": "ハードウェア & ワークスペース",
    "uses-software": "ソフトウェア & ツール",
    "uses-office": "オフィス環境",
    bookshelf: "本棚",
    "contact-overview": "連絡先・リンク",
    "contact-linkedin": "LinkedInプロフィール",
    "contact-github": "GitHubプロフィール",
    "contact-email": "公開メールアドレス",
    "contact-cv": "履歴書 (CV)",
    "contact-twitter": "X / Twitter・リンク集",
    "profile-favourite-author-impactful-books": "本棚",
  },
};

export function buildArticleTitleMap(
  posts: readonly {
    slug: string;
    lang: string;
    title: string;
    draft: boolean;
  }[],
): Map<string, Partial<Record<Locale, string>>> {
  const map = new Map<string, Partial<Record<Locale, string>>>();
  for (const post of posts) {
    if (post.draft) continue;
    const entry = map.get(post.slug) ?? {};
    if (
      post.lang === "en" ||
      post.lang === "es" ||
      post.lang === "de" ||
      post.lang === "ru" ||
      post.lang === "ja"
    ) {
      entry[post.lang] = post.title;
      map.set(post.slug, entry);
    }
  }
  return map;
}

function localizedTitle(
  entity: string,
  fallbackTitle: string,
  locale: Locale,
  articleTitles?: ReadonlyMap<string, Partial<Record<Locale, string>>>,
): string {
  if (locale === "en") {
    if (entity === "profile-favourite-author-impactful-books") {
      return "Bookshelf";
    }
    return fallbackTitle;
  }
  if (entity.startsWith("article-")) {
    const slug = entity.slice("article-".length);
    return articleTitles?.get(slug)?.[locale] ?? fallbackTitle;
  }
  const localized = entityTitleMap[locale][entity];
  if (localized) return localized;
  if (entity.startsWith("bookshelf-")) {
    return entityTitleMap[locale].bookshelf;
  }
  return fallbackTitle;
}

export function localizeEvidence(
  evidence: Evidence,
  locale: Locale,
  articleTitles?: ReadonlyMap<string, Partial<Record<Locale, string>>>,
): Evidence {
  const href =
    evidence.href && evidence.href.startsWith("/en/")
      ? `/${locale}/${evidence.href.slice(4)}`
      : evidence.href;

  const links = evidence.links
    ? {
        ...evidence.links,
        ...(evidence.links.cv ? { cv: SITE.cv[locale] } : {}),
      }
    : undefined;

  const title = localizedTitle(
    evidence.entity,
    evidence.title,
    locale,
    articleTitles,
  );

  return {
    ...evidence,
    title,
    // Source cards use published locale copy. Verified claim quotes stay canonical.
    ...profileSource(evidence, locale),
    ...(href ? { href } : {}),
    ...(links ? { links } : {}),
  };
}
