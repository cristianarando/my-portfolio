import type { Project } from "../types";
import { SITE } from "../config/site.ts";

export const projectCatalog = [
  {
    id: "my-portfolio",
    tech: [
      "Astro",
      "TypeScript",
      "Tailwind CSS",
      "Three.js",
      "WebGL 2.0",
      "Cloudflare Workers AI",
      "Vercel",
    ],
    category: "fullstack",
    github: "https://github.com/cristianarando/my-portfolio",
    live: SITE.url,
    image: "/src/assets/images/projects/my-portfolio.webp",
    imageFit: "contain",
    featured: false,
    date: "2026-12-08",
  },
  {
    id: "microstore",
    tech: ["TypeScript", "React", "Node.js", "Hono", "SQLite", "Vite", "SSE"],
    category: "fullstack",
    github: "https://github.com/cristianarando/microstore-microsystem",
    image: "/src/assets/images/projects/microstore.webp",
    featured: false,
    date: "2026-11-28",
  },
  {
    id: "onelink-saas",
    tech: ["TypeScript", "Next.js", "NestJS", "PostgreSQL", "Redis", "Stripe"],
    category: "fullstack",
    github: "https://github.com/cristianarando/onelink-saas",
    live: "https://onelink-saas.vercel.app",
    image: "/src/assets/images/projects/onelink-saas.webp",
    featured: true,
    date: "2026-10-22",
  },
  {
    id: "crowdsafe-physics",
    tech: [
      "Python",
      "FastAPI",
      "WebSockets",
      "NumPy",
      "Physics Engine",
      "Uvicorn",
    ],
    category: "scientific",
    github: "https://github.com/cristianarando/crowdsafe-physics",
    image: "/src/assets/images/projects/crowdsafe-physics.webp",
    imageFit: "contain",
    featured: true,
    date: "2026-10-28",
  },
  {
    id: "fluenttube",
    tech: ["Python", "FastAPI", "React", "TypeScript", "SQLite"],
    category: "ai",
    github: "https://github.com/cristianarando/fluenttube",
    image: "/src/assets/images/projects/fluenttube-speaking.webp",
    imageFit: "contain",
    featured: true,
    date: "2026-10-29",
  },
  {
    id: "kerr-spacetime-workstation",
    tech: [
      "WebGL 2.0",
      "Three.js",
      "GLSL",
      "Numerical Relativity",
      "JavaScript",
      "GSAP",
    ],
    category: "scientific",
    github: "https://github.com/cristianarando/kerr-spacetime-workstation",
    live: "https://cristianarando.github.io/kerr-spacetime-workstation/",
    image: "/src/assets/images/projects/kerr-spacetime-workstation.webp",
    imageFit: "contain",
    featured: true,
    date: "2026-10-29",
  },
  {
    id: "reservation-microsystem",
    tech: ["TypeScript", "Next.js", "Prisma", "SQLite", "Docker"],
    category: "fullstack",
    github: "https://github.com/cristianarando/reservation-microsystem",
    live: "https://citas.cristianarando.dev",
    image: "/src/assets/images/projects/reservation-microsystem.webp",
    featured: false,
    date: "2026-11-07",
  },
  {
    id: "inside-link",
    tech: [
      "Next.js",
      "React",
      "TypeScript",
      "Turso",
      "libSQL",
      "Drizzle ORM",
      "Better-Auth",
      "Tailwind CSS",
      "Zod",
      "Vitest",
    ],
    category: "fullstack",
    github: "https://github.com/cristianarando/inside-link",
    live: SITE.links,
    image: "/src/assets/images/projects/inside-link.webp",
    imageFit: "contain",
    featured: false,
    date: "2026-10-29",
  },
  {
    id: "explora-bolivia",
    tech: [
      "Next.js",
      "Shadcn",
      "NestJS",
      "TypeORM",
      "PostgreSQL",
      "Docker",
      "Gitlab",
    ],
    category: "fullstack",
    github: "https://gitlab.com/iamcristian/explora-bolivia-frontend",
    image: "/src/assets/images/projects/explorabolivia.webp",
    featured: false,
    date: "2025-01-01",
  },
  {
    id: "maxi-basquet",
    tech: ["Django", "Python", "PostgreSQL", "Bootstrap"],
    category: "fullstack",
    github:
      "https://github.com/cristianarando/Torneo-Internacional-Maxi-Basquet",
    image: "/src/assets/images/projects/maxibasquet.webp",
    featured: false,
    date: "2023-01-01",
  },
  {
    id: "long-old-live",
    tech: ["JavaScript Vanilla", "HTML", "CSS", "Bootstrap", "Firebase"],
    category: "frontend",
    github: "https://github.com/borisumss/LongOldLivePlus",
    image: "/src/assets/images/projects/longoldlive.webp",
    featured: false,
    date: "2022-01-01",
  },
] as const satisfies readonly (Omit<
  Project,
  "title" | "description" | "tech"
> & { tech: readonly string[] })[];

// The four positions in the gallery follow catalog order.
export const featuredProjects = projectCatalog
  .filter((p) => p.featured)
  .slice(0, 4);
export type ProjectEntry = (typeof projectCatalog)[number];
export type ProjectId = ProjectEntry["id"];
export type ProjectCopy = Record<
  ProjectId,
  Pick<Project, "title" | "description" | "summary">
>;
