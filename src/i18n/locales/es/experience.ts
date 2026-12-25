import type { ExperienceItem } from "../../../types";

export const experience: ExperienceItem[] = [
  {
    id: "independent-systems-engineer",
    title: "Ingeniero de software",
    company: "Freelance",
    date: "feb. 2025 – actualidad",
    workMode: "Remoto",
    employment: "Trabajo por proyectos",
    description:
      "Trabajo por encargo con pymes para digitalizar sus operaciones.",
    responsibilities: [
      "Desarrollé software a medida para gestionar inventarios y automatizar flujos de trabajo.",
      "Desarrollé sitios corporativos, páginas de presentación y tiendas en línea.",
    ],
    tags: ["TypeScript", "Next.js", "NestJS", "PostgreSQL"],
  },
  {
    id: "qhanasoft",
    title: "Desarrollador de software · Implementación y soporte",
    company: "QhanaSoft",
    date: "jul. 2026 – nov. 2026",
    workMode: "Remoto",
    location: "Bolivia",
    employment: "Tiempo completo · Plazo fijo",
    description:
      "Me reuní con los clientes para entender sus procesos y traducir sus necesidades en requisitos de software para el equipo de desarrollo.",
    responsibilities: [
      "Implementé sistemas adaptados a los procesos de cada cliente y colaboré en el desarrollo de funciones a medida.",
      "Mostré a los clientes cómo usar el software y resolví dudas en videollamadas. Registré incidencias, revisé la documentación e implementé correcciones.",
    ],
    tags: ["Next.js", "React", "PostgreSQL", "SQLite", "Bootstrap", "MUI"],
  },
  {
    id: "dtic-fullstack-intern",
    title: "Pasante de ingeniería de software",
    company: "DTIC · Universidad Mayor de San Simón (UMSS)",
    date: "ago. 2024 – dic. 2024",
    workMode: "Presencial",
    location: "Cochabamba",
    description:
      "Desarrollé un sistema para que la universidad pudiera seguir los requisitos pendientes de presentación de documentos ante el MERCOSUR.",
    responsibilities: [
      "Realicé entrevistas para definir los requisitos del sistema MERCOSUR de la universidad, modelé los flujos de trabajo en UML y diseñé la base de datos en PostgreSQL.",
      "Creé desde cero una aplicación modular con React y PHP (Yii2) y automaticé parte del proceso de presentación.",
    ],
    tags: ["React", "PHP (Yii2)", "PostgreSQL", "GitLab", "UML"],
  },
];
