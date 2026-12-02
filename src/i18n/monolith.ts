import type { Lang } from "./utils";
import { monolith as en } from "./locales/en/monolith";
import { monolith as es } from "./locales/es/monolith";
import { monolith as de } from "./locales/de/monolith";
import { monolith as ru } from "./locales/ru/monolith";
import { monolith as ja } from "./locales/ja/monolith";

export type MonolithCopy = {
  readonly [K in keyof typeof en]: string;
};

const localeMap: Record<Lang, MonolithCopy> = {
  en,
  es,
  de,
  ru,
  ja,
};

export function monolithCopy(lang: Lang): MonolithCopy {
  return localeMap[lang] || en;
}
