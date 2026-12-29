export const THEMES = [
  { key: "light", labelKey: "theme.light" },
  { key: "business", labelKey: "theme.dark" },
  { key: "sunset", labelKey: "theme.sunset" },
  { key: "aurora", labelKey: "theme.aurora" },
  { key: "cyberslate", labelKey: "theme.cyberslate" },
] as const;

export const THEME_OPTIONS = [
  { key: "system", labelKey: "theme.system" },
  ...THEMES,
] as const;
