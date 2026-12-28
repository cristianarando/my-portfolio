import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "Mein Portfolio mit Astro ist in fünf Sprachen verfügbar. Der Assistent kombiniert BM25 und BGE-M3, um Antworten in meinen Projekten und Artikeln zu finden.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Selbst gehostete Handelssoftware für Geschäfte in Bolivien. Kunden bestellen über WhatsApp, während das Personal Verkäufe, Warenbestände und Kassen je Filiale verwaltet.",
  },
  "onelink-saas": {
    summary:
      "Alle Links auf einer Seite, mit Klickstatistiken und Abos über Stripe.",
    title: "OneLink SaaS",
    description:
      "Ich entwickelte eine Software-as-a-Service-Plattform (SaaS), auf der Kreative ihre Profile, Websites und Beiträge auf einer Seite bündeln und über einen einzigen Link teilen können. Ich integrierte Stripe, damit Nutzer Abos verwalten, Tarife wechseln und Rechnungen als PDF herunterladen können. Ein von mir entwickeltes Dashboard zeigt die meistgeklickten Links und die Herkunftsländer der Besucher.",
  },
  "kerr-spacetime-workstation": {
    summary:
      "Erkunde, wie ein rotierendes Schwarzes Loch das Licht um sich herum ablenkt.",
    title: "Kerr Spacetime Workstation - Numerische Relativität & WebGL",
    description:
      "Interaktiver Arbeitsplatz für Allgemeine Relativitätstheorie und Akkretionsscheiben um rotierende Schwarze Löcher mit WebGL 2.0, Three.js und GLSL.",
  },
  "crowdsafe-physics": {
    summary:
      "Simuliere eine Evakuierung und beobachte, wie der Grundriss die Menschenströme beeinflusst.",
    title: "CrowdSafe-Physics - Fußgängerdynamik & Evakuierungsstudio",
    description:
      "Forschungsstudio für Fußgängerdynamik und Evakuierungssimulationen basierend auf dem HFV-Social-Force-Modell mit Python und FastAPI.",
  },
  fluenttube: {
    summary: "Übe Englisch mit deinen eigenen Videos, Satz für Satz.",
    title: fluenttube.title,
    description: fluenttube.description,
  },
  "reservation-microsystem": {
    summary:
      "Termine buchen, Erinnerungen erhalten und Termine in den Kalender übernehmen.",
    title: "Reservation Microsystem",
    description:
      "Ich entwickelte ein Buchungssystem, das Betriebe an ihre Leistungen, ihr Personal und ihre Öffnungszeiten anpassen können. Ich integrierte Terminaktualisierungen in Echtzeit und automatische Erinnerungen. Kunden können Termine direkt in Google Kalender übernehmen oder für andere Kalender-Apps herunterladen.",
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
