// ── Shared type definitions for the portfolio ──
// All data-structure interfaces live here to avoid scattering them across locale files.

/** A project entry displayed on the portfolio/projects pages. */
export interface Project {
  id: string;
  title: string;
  description: string;
  summary?: string;
  tech: string[];
  category: "frontend" | "backend" | "fullstack" | "scientific" | "ai";
  github: string;
  live?: string;
  image: string;
  imageFit?: "contain" | "cover";
  featured: boolean;
  date: string;
}

/** A single academic education entry (degree, diploma, etc.). */
export interface AcademicItem {
  id: string;
  title: string;
  institution: string;
  date: string;
  location: string;
  description: string;
  logo: string;
  gpa?: string;
  link?: {
    text: string;
    url: string;
  };
}

/** A single certification entry. */
export interface Certification {
  id: string;
  title: string;
  institution: string;
  date: string;
  description: string;
  link?: string;
  logo: string;
}

/** A group of certifications under a common category. */
export interface CertificationCategory {
  id: string;
  name: string;
  items: Certification[];
}

/** A spoken language proficiency entry. */
export interface LanguageItem {
  id: string;
  name: string;
  description: string;
  fluency: "native" | "B2";
  logo: string;
}

/** A skill category with a list of skill names. */
export interface SkillCategory {
  id: string;
  name: string;
  items: string[];
  icon?: string;
  description?: string;
  roleNote?: string;
}

/** A single work-experience entry for the timeline. */
export interface ExperienceItem {
  id: "qhanasoft" | "independent-systems-engineer" | "dtic-fullstack-intern";
  title: string;
  company: string;
  companyUrl?: string;
  workMode: string;
  location?: string;
  employment?: string;
  date: string;
  description: string;
  responsibilities: string[];
  tags: string[];
}

/** A single gear or tool item for the /uses page. */
export interface UsesItem {
  name: string;
  description: string;
  link?: string;
}

/** A category grouping items on the /uses page. */
export interface UsesCategory {
  id: string;
  name: string;
  items: UsesItem[];
}

/** Localized Fastfetch-style telemetry blueprint data for the /uses page. */
export interface UsesBlueprint {
  telemetryEyebrow: string;
  publicReposTitle: string;
  rows: Array<{ label: string; value: string }>;
}
