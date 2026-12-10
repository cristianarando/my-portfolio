import { chat as en } from "./locales/en/chat.ts";
import { chat as es } from "./locales/es/chat.ts";
import { chat as de } from "./locales/de/chat.ts";
import { chat as ru } from "./locales/ru/chat.ts";
import { chat as ja } from "./locales/ja/chat.ts";
import type { Lang } from "./utils";

export type ChatCopy = {
  heading: string;
  expand: string;
  clear: string;
  retry: string;
  open: string;
  close: string;
  label: string;
  placeholder: string;
  send: string;
  intro: string;
  examples: readonly string[];
  empty: string;
  matches: string;
  quota: string;
  daily: string;
  seconds: string;
  outage: string;
  wait: string;
  suggestions: string;
  moreBelow: string;
  stop: string;
  copy: string;
  copied: string;
  error: string;
  source: string;
  quoteToggle: string;
  contextLabel: string;
  contextProjectArch: string;
  contextProjectTradeoffs: string;
  contextPostSummary: string;
  contextPostSystems: string;
  repoLink: string;
  liveLink: string;
  githubLink: string;
  linkedinLink: string;
  emailLink: string;
  linksHubLink: string;
  cvLink: string;
  twitterLink: string;
  search: string;
};

export const chatByLang: Record<Lang, ChatCopy> = {
  en,
  es,
  de,
  ru,
  ja,
};
