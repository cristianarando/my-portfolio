import type { ExperienceItem } from "../../../types";

export const experience: ExperienceItem[] = [
  {
    id: "independent-systems-engineer",
    title: "Software Engineer",
    company: "Freelance",
    date: "Feb 2025 – Present",
    workMode: "Remote",
    employment: "Project-based work",
    description:
      "I work with small and medium-sized businesses to digitize their operations.",
    responsibilities: [
      "I built custom software for inventory management and workflow automation.",
      "I developed company websites, landing pages and online stores.",
    ],
    tags: ["TypeScript", "Next.js", "NestJS", "PostgreSQL"],
  },
  {
    id: "qhanasoft",
    title: "Software Developer · Implementation and Support",
    company: "QhanaSoft",
    date: "Jul 2026 – Nov 2026",
    workMode: "Remote",
    location: "Bolivia",
    employment: "Full-time · Fixed-term",
    description:
      "I met with clients to understand how they worked and translated their needs into software requirements for the development team.",
    responsibilities: [
      "I implemented systems tailored to each client’s workflow and helped develop custom features.",
      "I walked clients through the software on video calls and answered their questions. I logged reported issues, reviewed documentation and implemented fixes.",
    ],
    tags: ["Next.js", "React", "PostgreSQL", "SQLite", "Bootstrap", "MUI"],
  },
  {
    id: "dtic-fullstack-intern",
    title: "Software Engineering Intern",
    company: "DTIC · Universidad Mayor de San Simón (UMSS)",
    date: "Aug 2024 – Dec 2024",
    workMode: "On-site",
    location: "Cochabamba",
    description:
      "I built a system for the university to track outstanding requirements for document submissions to MERCOSUR.",
    responsibilities: [
      "I interviewed stakeholders to define requirements, mapped workflows in UML and designed the PostgreSQL database for the university’s MERCOSUR system.",
      "I developed a modular application from scratch with React and PHP (Yii2) and automated parts of the submission process.",
    ],
    tags: ["React", "PHP (Yii2)", "PostgreSQL", "GitLab", "UML"],
  },
];
