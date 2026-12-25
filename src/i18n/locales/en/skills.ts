import type { SkillCategory } from "../../../types";
import { technicalSkills } from "../../../data/skills.ts";

export const skills: SkillCategory[] = [
  {
    id: "languages",
    name: "Languages",
    icon: "code",
    description: "Programming languages",
    roleNote:
      "In FluentTube I use TypeScript for the interface and Python to process audio.",
    items: [...technicalSkills.languages],
  },
  {
    id: "frontend",
    name: "Frontend",
    icon: "monitor",
    description: "Web interfaces and components",
    roleNote:
      "I designed the OneLink dashboard to show clicks by link and visits by country.",
    items: [...technicalSkills.frontend],
  },
  {
    id: "backend",
    name: "Backend",
    icon: "server",
    description: "Services and business logic",
    roleNote: "I use FastAPI to save progress for each FluentTube exercise.",
    items: [...technicalSkills.backend],
  },
  {
    id: "databases",
    name: "Databases",
    icon: "database",
    description: "Databases and caching",
    roleNote:
      "I designed the DTIC database in PostgreSQL and used SQLite for appointments in Reservation Microsystem.",
    items: [...technicalSkills.databases],
  },
  {
    id: "devops",
    name: "DevOps",
    icon: "terminal",
    description: "Version control, integration and deployment",
    roleNote:
      "I worked with GitLab at DTIC and used Docker for Reservation Microsystem.",
    items: [...technicalSkills.devops],
  },
  {
    id: "security",
    name: "Security",
    icon: "shield",
    description: "Application and API assessment",
    roleNote:
      "I used OWASP guidance to assess access controls in SISGAA and its APIs.",
    items: [...technicalSkills.security],
  },
  {
    id: "ai",
    name: "Applied AI",
    icon: "sparkles",
    description: "AI tools for software development",
    roleNote:
      "I use coding assistants to explore solutions and check the changes with tests.",
    items: [...technicalSkills.ai],
  },
  {
    id: "soft-skills",
    name: "Strengths",
    icon: "brain",
    description: "How I approach unfamiliar problems",
    roleNote:
      "When I interview clients, I clarify requirements before writing code.",
    items: [
      "Strategic thinking",
      "Analytical reasoning",
      "Adaptability",
      "Independent learning",
    ],
  },
];
