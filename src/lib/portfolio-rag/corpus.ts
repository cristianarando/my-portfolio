import { createHash } from "node:crypto";
import { projectCatalog, type ProjectId } from "../../data/projects.ts";
import { caseStudiesByLang } from "../../data/case-studies.ts";
import { projectCopy as en } from "../../i18n/locales/en/projects.ts";
import { projectCopy as es } from "../../i18n/locales/es/projects.ts";
import { experience as experienceEn } from "../../i18n/locales/en/experience.ts";
import { experience as experienceEs } from "../../i18n/locales/es/experience.ts";

import { fluenttubeByLang } from "../../i18n/fluenttube.ts";
import { home as homeEn } from "../../i18n/locales/en/home.ts";
import { home as homeEs } from "../../i18n/locales/es/home.ts";
import { skills as skillsEn } from "../../i18n/locales/en/skills.ts";
import { skills as skillsEs } from "../../i18n/locales/es/skills.ts";
import { education as educationEn } from "../../i18n/locales/en/education.ts";
import { education as educationEs } from "../../i18n/locales/es/education.ts";
import { certifications as certificationsEn } from "../../i18n/locales/en/certifications.ts";
import { certifications as certificationsEs } from "../../i18n/locales/es/certifications.ts";
import { languages as languagesEn } from "../../i18n/locales/en/languages.ts";
import { languages as languagesEs } from "../../i18n/locales/es/languages.ts";
import { uses as usesEn } from "../../i18n/locales/en/uses.ts";
import { uses as usesEs } from "../../i18n/locales/es/uses.ts";

export type Locale = "en" | "es";
export type Kind =
  | "project"
  | "experience"
  | "skill"
  | "education"
  | "credential"
  | "language"
  | "about"
  | "uses"
  | "article";
export type Passage = {
  kind: Kind;
  id: string;
  entity: string;
  locale: Locale;
  title: string;
  section: string;
  text: string;
  href: string;
  aliases: string[];
};
const projectAliases = {
  fluenttube: [
    "british english",
    "inglés británico",
    "youtube",
    "video transcription",
    "transcripción",
    "dictado",
    "tutor",
  ],
  "crowdsafe-physics": [
    "crowd simulation",
    "peatones",
    "evacuación",
    "pedestrian dynamics",
    "social force",
  ],
  "kerr-spacetime-workstation": [
    "gravitational simulation",
    "relatividad",
    "agujeros negros",
    "black holes",
    "shaders",
  ],
  microstore: [
    "inventario",
    "inventory",
    "sucursales",
    "branches",
    "ventas",
    "stock",
    "stock reservations",
  ],
  "reservation-microsystem": ["appointments", "citas", "reservas", "booking"],
  "inside-link": [
    "link in bio",
    "páginas de enlaces",
    "open graph",
    "metadata",
    "tenant",
  ],
} satisfies Partial<Record<ProjectId, string[]>>;

export function corpusFor(locale: Locale): Passage[] {
  const english = locale === "en";
  const copy = english ? en : es;
  const home = english ? homeEn : homeEs;
  const result: Passage[] = [];
  const label = (a: string, b: string) => (english ? a : b);
  const add = (
    kind: Kind,
    entity: string,
    key: string,
    title: string,
    section: string,
    text: string,
    href: string,
    aliases: string[] = [],
  ) => {
    result.push({
      id: `${locale}:${kind}:${entity}:${key}`,
      kind,
      entity,
      locale,
      title,
      section,
      text,
      href: `/${locale}/${href}`,
      aliases,
    });
  };
  for (const { id, tech, category } of projectCatalog) {
    const { title, description } = copy[id];
    const study = caseStudiesByLang[locale][id];
    const href = `projects/${id}/`;
    const aliases =
      (projectAliases as Partial<Record<ProjectId, string[]>>)[id] ?? [];
    add(
      "project",
      id,
      "overview",
      title,
      label("Overview", "Resumen"),
      [description, study.problem, tech.join(", ")].join(" "),
      href,
      [id.replaceAll("-", " "), home[`projects.${category}`], ...aliases],
    );
    add(
      "project",
      id,
      "architecture",
      title,
      label("Architecture", "Arquitectura"),
      study.architecture.join(" "),
      href,
      [label("architecture", "arquitectura")],
    );
    add(
      "project",
      id,
      "tradeoffs",
      title,
      label("Trade-offs and lessons", "Decisiones y aprendizajes"),
      [study.tradeoff, study.lesson].join(" "),
      href,
    );
    if (id === "fluenttube")
      add(
        "project",
        id,
        "features",
        title,
        label("Features", "Funciones"),
        fluenttubeByLang[locale].features.join(" "),
        href,
      );
  }
  add(
    "project",
    "project-catalog",
    "overview",
    label("Project catalog", "Catálogo de proyectos"),
    home["projects.title"],
    projectCatalog.map(({ id }) => copy[id].title).join("; ") + ".",
    "projects/",
    ["project portfolio", "lista de proyectos", "projects", "proyectos"],
  );
  const roles = english ? experienceEn : experienceEs;
  add(
    "experience",
    "experience-catalog",
    "list",
    home["experience.title"],
    home["experience.title"],
    roles
      .map((item) => `${item.title} · ${item.company} · ${item.date}`)
      .join("; ") + ".",
    "#experience",
    ["work history", "experiencia profesional"],
  );
  for (const item of roles) {
    const dtic = item.id === "dtic-fullstack-intern";
    add(
      "experience",
      dtic ? "dtic" : item.id,
      "role",
      item.title,
      home["experience.title"],
      [
        item.title,
        item.company,
        item.date,
        item.description,
        ...item.responsibilities,
        item.tags.join(", "),
      ].join(" · "),
      `#experience-${item.id}`,
      dtic
        ? ["DTIC", "UMSS", "internship", "pasantía"]
        : ["freelance", "independiente"],
    );
  }
  const skills = english ? skillsEn : skillsEs;
  add(
    "skill",
    "skill-catalog",
    "list",
    home["skills.title"],
    home["skills.title"],
    skills.map((item) => item.name).join("; ") + ".",
    "#skills",
    ["technical skills", "habilidades técnicas", "habilidades"],
  );
  for (const item of skills)
    add(
      "skill",
      `skill-${item.id}`,
      "list",
      item.name,
      home["skills.title"],
      [item.description, item.items.join(", ") + "."].filter(Boolean).join(" "),
      `#skills-${item.id}`,
      item.items,
    );
  for (const item of english ? educationEn : educationEs)
    add(
      "education",
      item.id,
      "program",
      item.title,
      home["education.tabAcademic"],
      [item.title, item.institution, item.date, item.description].join(" · "),
      `#academic-${item.id}`,
      [item.institution],
    );
  const certificates = english ? certificationsEn : certificationsEs;
  add(
    "credential",
    "credential-catalog",
    "list",
    home["education.tabCerts"],
    home["education.tabCerts"],
    certificates
      .map((category) => `${category.name}: ${category.items.length}`)
      .join("; ") + ".",
    "#credentials",
    [
      "certificate list",
      "certifications",
      "certificaciones",
      "credenciales",
      "credential list",
    ],
  );
  for (const category of certificates) {
    add(
      "credential",
      `credentials-${category.id}`,
      "list",
      category.name,
      home["education.tabCerts"],
      category.items.map((item) => item.title).join("; ") + ".",
      `#credentials-${category.id}`,
      category.id === "ai"
        ? ["AI credentials", "certificaciones IA", "MCP", "Anthropic"]
        : [],
    );
    for (const item of category.items)
      add(
        "credential",
        item.id,
        "record",
        item.title,
        home["education.tabCerts"],
        [item.title, item.institution, item.date, item.description].join(" · "),
        `#credential-${item.id}`,
        [item.institution, category.name],
      );
  }
  for (const item of english ? languagesEn : languagesEs)
    add(
      "language",
      `language-${item.id}`,
      "level",
      item.name,
      home["education.tabLanguages"],
      `${item.name}: ${item.description}.`,
      `#language-${item.id}`,
      item.id === "en"
        ? ["B2", "nivel de inglés", "English proficiency"]
        : ["idioma nativo", "native language"],
    );
  add(
    "about",
    "about",
    "profile",
    home["home.name"],
    home["about.title"],
    [
      home["home.subtitle"],
      home["about.p1"],
      home["about.p2"],
      home["about.p3"],
      home["about.location"],
    ].join(" "),
    "#about",
    ["bio", "profile", "perfil", "Cochabamba"],
  );
  for (const group of english ? usesEn : usesEs)
    add(
      "uses",
      `uses-${group.id}`,
      "list",
      group.name,
      home["uses.title"],
      group.items.map((item) => `${item.name}: ${item.description}`).join(" "),
      "uses/",
      group.items.map((item) => item.name),
    );
  return result;
}

export type Article = {
  slug: string;
  lang: string;
  title: string;
  description: string;
  tags: string[];
  category?: string;
  draft: boolean;
  body?: string;
  date: Date;
  faq?: { question: string; answer: string }[];
};

/** Plain prose only: no embedded components, executable examples, or block quotations. */
function articleSections(body: string, locale: Locale) {
  let fence = "";
  const prose = body
    .split("\n")
    .filter((line) => {
      const marker = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
      if (fence) {
        if (
          marker &&
          marker[1][0] === fence[0] &&
          marker[1].length >= fence.length &&
          !marker[2].trim()
        )
          fence = "";
        return false;
      }
      if (!marker) return true;
      fence = marker[1];
      return false;
    })
    .join("\n")
    .replace(/^\s*(?:import|export)\s.*$/gm, "")
    .replace(/^\s*>.*$/gm, "")
    .replace(/!\[[^\]]*\]\([^\n)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^\n)]*\)/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/^\s*- \[([ x])\] /gim, (_, mark: string) =>
      mark.trim()
        ? locale === "es"
          ? "Leído: "
          : "Read: "
        : locale === "es"
          ? "Pendiente: "
          : "Planned: ",
    );
  let section = locale === "es" ? "Texto del artículo" : "Article text";
  const rows: { section: string; text: string }[] = [];
  for (const block of prose.split(/(?=^#{1,6}\s)/m)) {
    const heading = block.match(/^#{1,6}\s+([^\n]+)/);
    if (heading)
      section = heading[1].replace(/[*_`]/g, "").trim().slice(0, 160);
    const text = block
      .replace(/^#{1,6}[^\n]*\n?/, "")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;
    // Keep chunks bounded for retrieval and keep the enclosing title for cross-reference.
    for (const part of text.match(/.{1,1100}(?:\s|$)|\S{1100}/gu) ?? [])
      if (part.trim().length >= 30) rows.push({ section, text: part.trim() });
  }
  return rows;
}

export function articlePassages(
  posts: readonly Article[],
  locale: Locale,
  now = new Date(),
): Passage[] {
  const endOfDay = new Date(now);
  endOfDay.setUTCHours(23, 59, 59, 999);
  return posts
    .filter((p) => !p.draft && p.lang === locale && p.date <= endOfDay)
    .flatMap((p) => {
      const base = {
        kind: "article" as const,
        entity: `article-${p.slug}`,
        locale,
        title: p.title,
        href: `/${locale}/blog/${p.slug}/`,
        aliases: [...p.tags, ...(p.category ? [p.category] : [])],
      };
      return [
        {
          ...base,
          id: `${locale}:article:${p.slug}:summary`,
          section: locale === "es" ? "Artículo" : "Article",
          text: `${p.title}. ${p.description}`,
        },
        ...articleSections(p.body ?? "", locale).map((part, i) => ({
          ...base,
          ...part,
          id: `${locale}:article:${p.slug}:body-${i + 1}`,
        })),
        ...(p.faq ?? []).map(({ question, answer }, i) => ({
          ...base,
          id: `${locale}:article:${p.slug}:faq-${i + 1}`,
          section: question,
          text: `${question} ${answer}`,
        })),
      ];
    });
}
export function corpusVersion(corpus: Passage[]) {
  return createHash("sha256")
    .update(JSON.stringify(corpus))
    .digest("hex")
    .slice(0, 16);
}
