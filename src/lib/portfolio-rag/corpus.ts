import { createHash } from "node:crypto";
import { projectCatalog, type ProjectId } from "../../data/projects.ts";
import { caseStudiesByLang } from "../../data/case-studies.ts";
import { projectCopy as en } from "../../i18n/locales/en/projects.ts";
import { projectCopy as es } from "../../i18n/locales/es/projects.ts";
import { experience as experienceEn } from "../../i18n/locales/en/experience.ts";
import { experience as experienceEs } from "../../i18n/locales/es/experience.ts";

export type Locale = "en" | "es";
export type Passage = {
  id: string;
  entity: string;
  locale: Locale;
  title: string;
  section: string;
  text: string;
  href: string;
  aliases: string[];
};
const approved = {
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
  const copy = locale === "en" ? en : es;
  const result: Passage[] = [];
  for (const [entity, aliases] of Object.entries(approved) as [
    keyof typeof approved,
    string[],
  ][]) {
    const project = projectCatalog.find((p) => p.id === entity);
    if (!project) throw new Error("Missing approved project");
    const { title, description } = copy[entity];
    const study = caseStudiesByLang[locale][entity];
    const sections = [
      {
        key: "overview",
        label: locale === "en" ? "Overview" : "Resumen",
        text: [description, study.problem, project.tech.join(", ")].join(" "),
      },
      {
        key: "architecture",
        label: locale === "en" ? "Architecture" : "Arquitectura",
        text: study.architecture.join(" "),
      },
      {
        key: "tradeoffs",
        label:
          locale === "en"
            ? "Trade-offs and lessons"
            : "Decisiones y aprendizajes",
        text: [study.tradeoff, study.lesson].join(" "),
      },
    ];
    for (const { key, label, text } of sections) {
      result.push({
        id: `${locale}:${entity}:${key}`,
        entity,
        locale,
        title,
        section: label,
        text,
        href: `/${locale}/projects/${entity}/`,
        aliases: [
          entity.replaceAll("-", " "),
          ...(key === "overview" ? aliases : []),
        ],
      });
    }
  }
  const internship = (locale === "en" ? experienceEn : experienceEs).find(
    (e) => e.id === "dtic-fullstack-intern",
  );
  if (!internship) throw new Error("Missing approved experience");
  result.push({
    id: `${locale}:dtic:experience`,
    entity: "dtic",
    locale,
    title: internship.title,
    section: locale === "en" ? "Experience" : "Experiencia",
    text: [
      internship.company,
      internship.date,
      internship.description,
      ...internship.responsibilities,
    ].join(" "),
    href: `/${locale}/#experience-${internship.id}`,
    aliases: ["DTIC", "UMSS", "internship", "pasantía"],
  });
  return result;
}
export function corpusVersion(corpus: Passage[]) {
  return createHash("sha256")
    .update(JSON.stringify(corpus))
    .digest("hex")
    .slice(0, 16);
}
