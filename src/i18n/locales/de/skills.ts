import type { SkillCategory } from "../../../types";
import { technicalSkills } from "../../../data/skills.ts";

export const skills: SkillCategory[] = [
  {
    id: "languages",
    name: "Sprachen",
    icon: "code",
    description: "Programmiersprachen",
    roleNote:
      "In FluentTube nutze ich TypeScript für die Oberfläche und Python für die Audioverarbeitung.",
    items: [...technicalSkills.languages],
  },
  {
    id: "frontend",
    name: "Frontend",
    icon: "monitor",
    description: "Weboberflächen und Komponenten",
    roleNote:
      "Mein OneLink-Dashboard zeigt Klicks je Link und Besuche nach Ländern.",
    items: [...technicalSkills.frontend],
  },
  {
    id: "backend",
    name: "Backend",
    icon: "server",
    description: "Dienste und Geschäftslogik",
    roleNote:
      "Mit FastAPI speichere ich den Lernfortschritt bei jeder FluentTube-Übung.",
    items: [...technicalSkills.backend],
  },
  {
    id: "databases",
    name: "Datenbanken",
    icon: "database",
    description: "Datenbanken und Caching",
    roleNote:
      "Für DTIC entwarf ich eine PostgreSQL-Datenbank. Bei Reservation Microsystem nutzte ich SQLite für Termine.",
    items: [...technicalSkills.databases],
  },
  {
    id: "devops",
    name: "DevOps",
    icon: "terminal",
    description: "Versionskontrolle, Integration und Bereitstellung",
    roleNote:
      "Bei DTIC arbeitete ich mit GitLab, bei Reservation Microsystem mit Docker.",
    items: [...technicalSkills.devops],
  },
  {
    id: "security",
    name: "Sicherheit",
    icon: "shield",
    description: "Prüfung von Anwendungen und APIs",
    roleNote:
      "Ich prüfte die Zugriffskontrollen von SISGAA und seinen APIs anhand der OWASP-Leitlinien.",
    items: [...technicalSkills.security],
  },
  {
    id: "ai",
    name: "Angewandte KI",
    icon: "sparkles",
    description: "KI-Werkzeuge in der Softwareentwicklung",
    roleNote:
      "Ich erkunde mit KI-Assistenten Lösungswege und überprüfe Änderungen mit Tests.",
    items: [...technicalSkills.ai],
  },
  {
    id: "soft-skills",
    name: "Stärken",
    icon: "brain",
    description: "Mein Umgang mit neuen Aufgaben",
    roleNote:
      "In Kundengesprächen kläre ich die Anforderungen, bevor ich programmiere.",
    items: [
      "Strategisches Denken",
      "Analytisches Denken",
      "Anpassungsfähigkeit",
      "Selbstständiges Lernen",
    ],
  },
];
