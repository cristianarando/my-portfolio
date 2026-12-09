import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "5-sprachiges Engineering-Portfolio mit Digital Twin auf Basis von Astro 7 SSG, strenger CSP ohne unsafe-inline, hybridem BM25 + BGE-M3 Retrieval, Satori-Open-Graph-Karten und automatisierten Build-Audits.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Selbst gehostete Handelssoftware für Geschäfte in Bolivien. Kunden bestellen über WhatsApp, während das Personal Verkäufe, Warenbestände und Kassen je Filiale verwaltet.",
  },
  "onelink-saas": {
    title: "OneLink SaaS - Link-in-Bio & Creator-Telemetrie-Plattform",
    description:
      "Hochleistungsfähige Link-in-Bio-Plattform mit Next.js 16, NestJS 12, PostgreSQL, TimescaleDB, Redis, BullMQ und Docker.",
  },
  "kerr-spacetime-workstation": {
    title: "Kerr Spacetime Workstation - Numerische Relativität & WebGL",
    description:
      "Interaktiver Arbeitsplatz für Allgemeine Relativitätstheorie und Akkretionsscheiben um rotierende Schwarze Löcher mit WebGL 2.0, Three.js und GLSL.",
  },
  "crowdsafe-physics": {
    title: "CrowdSafe-Physics - Fußgängerdynamik & Evakuierungsstudio",
    description:
      "Forschungsstudio für Fußgängerdynamik und Evakuierungssimulationen basierend auf dem HFV-Social-Force-Modell mit Python und FastAPI.",
  },
  fluenttube: { title: fluenttube.title, description: fluenttube.description },
  "reservation-microsystem": {
    title: "Reservas App - Multi-Staff-Terminbuchungsplattform",
    description:
      "Modulare White-Label-Plattform für Terminplanung und Online-Buchungen mit Next.js 16, TypeScript, Prisma, SSE-Echtzeitsynchronisation, nativem RFC 8292/8291 Web Push, PWA und Docker.",
  },
  "inside-link": {
    title:
      "InsideLink - Selbst gehostete Kurzlinks, Verzeichnis & Projekt-HUBs",
    description:
      "Selbst gehostete Kurzlink-Engine und öffentliches Link-Verzeichnis mit Next.js 16, React 19, Drizzle ORM, Turso/libSQL und Better-Auth — samt monochromen HUB-Karten, bedingtem Routing, PIN-Tresoren, QR-Studio und datenschutzfreundlicher Analytik.",
  },
  "explora-bolivia": {
    title: "Explora Bolivia - Travel Guide App",
    description:
      "Eine Reiseführer-Webanwendung für Bolivien, entwickelt mit Next.js und NestJS, die Informationen über Sehenswürdigkeiten, Unterkünfte und die lokale Kultur bietet.",
  },
  "maxi-basquet": {
    title: "Maxi Basquet - Basketball Team Management",
    description:
      "Eine Webanwendung für das Management von Basketballteams, einschließlich Spielerstatistiken, Spielplänen und Team-Ranglisten, entwickelt mit Django und Bootstrap.",
  },
  "long-old-live": {
    title: "Long Old Live+",
    description:
      "Eine Website für das Wohlbefinden älterer Menschen mit Muskel- und Denkaufgaben zur mentalen Stärkung. Entwickelt mit JavaScript, HTML und CSS.",
  },
} satisfies ProjectCopy;
