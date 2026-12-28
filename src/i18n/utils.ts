import {
  projectCatalog,
  type ProjectCopy,
  type ProjectEntry,
} from "../data/projects";
// ── i18n utility functions ──
// Provides type-safe translation helpers and localized data accessors.

import { ui, defaultLang, type Lang } from "./ui";
import type {
  Project,
  CertificationCategory,
  AcademicItem,
  LanguageItem,
  SkillCategory,
  ExperienceItem,
  UsesCategory,
  UsesBlueprint,
} from "@types";

export { useTranslations, type Lang } from "./ui";

// ── Language helper ──

/**
 * Extracts and validates the current locale from `Astro.currentLocale`.
 * Returns a properly typed `Lang` — eliminates all `as any` casts.
 */
export function getLang(currentLocale: string | undefined): Lang {
  const lang = currentLocale || defaultLang;
  return Object.hasOwn(ui, lang) ? (lang as Lang) : defaultLang;
}

// ── Dynamic localized data loaders using import.meta.glob ──

const localeModules = import.meta.glob("./locales/**/*.ts", {
  eager: true,
}) as Record<string, Record<string, unknown>>;

function getLocaleData<T>(lang: Lang, filename: string, key: string): T {
  const path = `./locales/${lang}/${filename}.ts`;
  const defaultPath = `./locales/${defaultLang}/${filename}.ts`;
  const mod = localeModules[path] || localeModules[defaultPath];
  if (!mod || !(key in mod))
    throw new Error(`Missing locale data: ${lang}/${filename}.${key}`);
  return mod[key] as T;
}

// ── Public data accessors ──

export const getProjectsForLang = (
  lang: Lang,
  entries: readonly ProjectEntry[] = projectCatalog,
): Project[] => {
  const copy = getLocaleData<ProjectCopy>(lang, "projects", "projectCopy");
  return entries.map((project) => ({
    ...project,
    tech: [...project.tech],
    ...copy[project.id],
  }));
};

export const getCertificationsForLang = (lang: Lang): CertificationCategory[] =>
  getLocaleData<CertificationCategory[]>(
    lang,
    "certifications",
    "certifications",
  );

export const getEducationForLang = (lang: Lang): AcademicItem[] =>
  getLocaleData<AcademicItem[]>(lang, "education", "education");

export const getLanguagesForLang = (lang: Lang): LanguageItem[] =>
  getLocaleData<LanguageItem[]>(lang, "languages", "languages");

export const getSkillsForLang = (lang: Lang): SkillCategory[] =>
  getLocaleData<SkillCategory[]>(lang, "skills", "skills");

export const getExperienceForLang = (lang: Lang): ExperienceItem[] =>
  getLocaleData<ExperienceItem[]>(lang, "experience", "experience");

export const getUsesForLang = (lang: Lang): UsesCategory[] =>
  getLocaleData<UsesCategory[]>(lang, "uses", "uses");

export const getUsesBlueprintForLang = (lang: Lang): UsesBlueprint =>
  getLocaleData<UsesBlueprint>(lang, "uses", "usesBlueprint");
