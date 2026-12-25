import type { SkillCategory } from "../../../types";
import { technicalSkills } from "../../../data/skills.ts";

export const skills: SkillCategory[] = [
  {
    id: "languages",
    name: "Lenguajes",
    icon: "code",
    description: "Lenguajes de programación",
    roleNote:
      "En FluentTube uso TypeScript en la interfaz y Python para procesar el audio.",
    items: [...technicalSkills.languages],
  },
  {
    id: "frontend",
    name: "Frontend",
    icon: "monitor",
    description: "Interfaces web y componentes",
    roleNote:
      "En el panel de OneLink muestro los clics por enlace y las visitas por país.",
    items: [...technicalSkills.frontend],
  },
  {
    id: "backend",
    name: "Backend",
    icon: "server",
    description: "Servicios y lógica de negocio",
    roleNote:
      "En FluentTube uso FastAPI para guardar el progreso de cada ejercicio.",
    items: [...technicalSkills.backend],
  },
  {
    id: "databases",
    name: "Bases de datos",
    icon: "database",
    description: "Bases de datos y caché",
    roleNote:
      "Diseñé la base de datos de DTIC en PostgreSQL. Para las citas de Reservation Microsystem usé SQLite.",
    items: [...technicalSkills.databases],
  },
  {
    id: "devops",
    name: "DevOps",
    icon: "terminal",
    description: "Control de versiones, integración y despliegue",
    roleNote:
      "Trabajé con GitLab en DTIC y con Docker en Reservation Microsystem.",
    items: [...technicalSkills.devops],
  },
  {
    id: "security",
    name: "Seguridad",
    icon: "shield",
    description: "Evaluación de aplicaciones y API",
    roleNote:
      "Evalué los controles de acceso de SISGAA y sus API con las guías de OWASP.",
    items: [...technicalSkills.security],
  },
  {
    id: "ai",
    name: "IA aplicada",
    icon: "sparkles",
    description: "Herramientas de IA en el desarrollo de software",
    roleNote:
      "Uso asistentes de programación para explorar soluciones y reviso los cambios con pruebas.",
    items: [...technicalSkills.ai],
  },
  {
    id: "soft-skills",
    name: "Fortalezas",
    icon: "brain",
    description: "Cómo abordo problemas nuevos",
    roleNote:
      "En las entrevistas con clientes busco aclarar los requisitos antes de programar.",
    items: [
      "Pensamiento estratégico",
      "Razonamiento analítico",
      "Adaptabilidad",
      "Aprendizaje autónomo",
    ],
  },
];
