import type { AcademicItem } from "../en/education";

export const education: AcademicItem[] = [
  {
    id: "cambridge",
    title: "Schüler am Cambridge English Centre",
    institution: "Cambridge English Centre",
    date: "März 2025 – Gegenwart",
    location: "Remote",
    description:
      "Derzeit für fortgeschrittene Englischstudien am Cambridge English Centre eingeschrieben, mit den Schwerpunkten professionelle und akademische Kommunikationsfähigkeiten, Prüfungsvorbereitung und Fließend sprechen.",
    logo: "/src/assets/images/certs/cec.webp",
  },
  {
    id: "umss-dip",
    title:
      "Aufbaustudium in Sicherheit der Informations- und Kommunikationstechnik (Diplomado)",
    institution: "Graduiertenschule, Universidad Mayor de San Simón (UMSS)",
    date: "Feb. 2024 – Dez. 2024",
    location: "Cochabamba, Bolivien",
    description:
      "Anwendungs- und Netzwerksicherheit, Schwachstellenanalyse, Management und Governance der Informationssicherheit. Ich prüfte SISGAA und seine APIs anhand der OWASP Top 10 und API Security Top 10 und schlug Korrekturen an der Zugriffskontrolle vor.",
    logo: "/src/assets/images/certs/posgradoumss.webp",
    gpa: "90/100",
    link: {
      text: "Zum veröffentlichten Projektbericht",
      url: "blog/my-final-project/",
    },
  },
  {
    id: "umss-lic",
    title: "Bachelor of Science in Systems Engineering",
    institution: "Universidad Mayor de San Simón (UMSS)",
    date: "Feb. 2019 – Dez. 2023",
    location: "Cochabamba, Bolivien",
    description:
      "Datenstrukturen und Algorithmen, Softwaretechnik, Datenbanksysteme, Betriebssysteme und Rechnernetze.",
    logo: "/src/assets/images/certs/umss.webp",
  },
];
