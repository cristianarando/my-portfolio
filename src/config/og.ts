import { SITE } from "./site.ts";

// The layout name doubles as a cache key for new shares. Old PNG URLs remain valid.
export const ogDesignBySection = {
  home: "notebook-kerr",
  blog: "press",
  article: "press",
  projects: "press",
  project: "press",
  uses: "press",
  bookshelf: "focus",
  library: "focus",
  series: "focus",
  search: "atlas",
  "quiet-north": "cover",
} as const;

export type OGSection = keyof typeof ogDesignBySection;

export function ogUrl(route: string, section: OGSection) {
  return `${SITE.url}/og/${route}.png?v=2-${ogDesignBySection[section]}`;
}
