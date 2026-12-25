import { getCollection } from "astro:content";
import {
  getProjectsForLang,
  getExperienceForLang,
  getEducationForLang,
  getSkillsForLang,
  useTranslations,
  type Lang,
} from "../i18n/utils";
import { languages } from "../i18n/ui";
import { fluenttubeByLang } from "../i18n/fluenttube";
import { getCaseStudy, type ProjectId } from "../data/case-studies";
import { isPublished } from "./blog";

export interface SearchEntry {
  title: string;
  text: string;
  url: string;
  lang: string;
  kind: string;
}

export function plainText(body: string) {
  return body
    .replace(/^\s*(import|export) .*$/gm, "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/!?\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#*_`>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function discoveryEntries(): Promise<SearchEntry[]> {
  const posts = await getCollection("blog", ({ data }) => isPublished(data));
  const entries: SearchEntry[] = posts.map((p) => ({
    title: p.data.title,
    text: `${p.data.description} ${p.data.tags.join(" ")} ${plainText(p.body || "")}`,
    url: `/${p.data.lang}/blog/${p.data.slug}/`,
    lang: p.data.lang,
    kind: "articles",
  }));
  for (const lang of Object.keys(languages) as Lang[]) {
    const t = useTranslations(lang);
    entries.push(
      ...getProjectsForLang(lang).map((p) => {
        const study = getCaseStudy(p.id as ProjectId, lang);
        const studyText = study
          ? `${study.problem} ${study.architecture.join(" ")} ${study.tradeoff} ${study.lesson}`
          : "";
        const categoryLabel = t(`projects.${p.category}`);
        return {
          title: p.title,
          text: `${categoryLabel} ${p.description} ${p.tech.join(" ")} ${studyText}${p.id === "fluenttube" ? ` ${fluenttubeByLang[lang].features.join(" ")}` : ""}`.trim(),
          url: `/${lang}/projects/${p.id}/`,
          lang,
          kind: "projects",
        };
      }),
    );
    entries.push(
      ...getEducationForLang(lang).map((item) => ({
        title: item.title,
        text: [
          item.institution,
          item.date,
          item.description,
          item.gpa && `${t("education.gpa")} · ${item.gpa}`,
        ]
          .filter(Boolean)
          .join(" "),
        url: `/${lang}/#academic-${item.id}`,
        lang,
        kind: "education",
      })),
      ...getExperienceForLang(lang).map((e) => ({
        title: `${e.title} · ${e.company}`,
        text: [
          e.date,
          e.workMode,
          e.location,
          e.employment,
          e.description,
          ...e.responsibilities,
          ...e.tags,
        ]
          .filter(Boolean)
          .join(" "),
        url: `/${lang}/#experience-${e.id}`,
        lang,
        kind: "experience",
      })),
    );
    entries.push(
      ...getSkillsForLang(lang).flatMap((c) =>
        c.items.map((title) => ({
          title,
          text: `${c.name} — ${c.description || ""} (${c.items.join(", ")})`,
          url: `/${lang}/#skills-${c.id}`,
          lang,
          kind: "skills",
        })),
      ),
    );
  }
  return entries;
}
