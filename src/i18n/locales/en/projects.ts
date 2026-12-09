import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "5-locale engineering portfolio and Digital Twin powered by Astro 7 SSG, strict zero-unsafe-inline CSP, hybrid BM25 + BGE-M3 retrieval, Satori Open Graph generation, and automated build audits.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Self-hosted retail software for Bolivian shops. Customers can place orders through WhatsApp, while staff manage counter sales, stock and cash at each branch.",
  },
  "onelink-saas": {
    title: "OneLink SaaS - Link-in-Bio & Creator Telemetry Platform",
    description:
      "High-performance, mobile-first Link-in-Bio platform engineered with Next.js 16, NestJS 12, PostgreSQL, TimescaleDB, Redis, BullMQ, and Docker.",
  },
  "kerr-spacetime-workstation": {
    title: "Kerr Spacetime Workstation - Numerical Relativity & WebGL",
    description:
      "Interactive General Relativistic Kerr spacetime solver and radiative accretion workstation in WebGL 2.0, Three.js, and custom GLSL shaders.",
  },
  "crowdsafe-physics": {
    title: "CrowdSafe-Physics - Pedestrian Dynamics & Evacuation Studio",
    description:
      "Research studio for pedestrian dynamics, evacuation experiments, and Helbing-Farkas-Vicsek social force simulations built with Python and FastAPI.",
  },
  fluenttube: { title: fluenttube.title, description: fluenttube.description },
  "reservation-microsystem": {
    title: "Reservas App - Multi-Staff Appointment Scheduling Platform",
    description:
      "Modular white-label appointment scheduling and online booking platform built with Next.js 16, TypeScript, Prisma, SSE live sync, native RFC 8292/8291 Web Push, PWA, and Docker.",
  },
  "inside-link": {
    title: "InsideLink - Self-Hosted Shortlinks, Directory & Project HUBs",
    description:
      "Self-hosted shortlink engine and public link directory built with Next.js 16, React 19, Drizzle ORM, Turso/libSQL, and Better-Auth, featuring compact monochromatic HUB cards, conditional routing, PIN vaults, QR studio, and privacy-first analytics.",
  },
  "explora-bolivia": {
    title: "Explora Bolivia - Travel Guide App",
    description:
      "A travel guide web application for Bolivia built with Next.js and NestJS, providing information on tourist attractions, accommodations, and local culture.",
  },
  "maxi-basquet": {
    title: "Maxi Basquet - Basketball Team Management",
    description:
      "A web application for basketball team management, including player statistics, match schedules, and team standings, built with Django and Bootstrap.",
  },
  "long-old-live": {
    title: "Long Old Live+",
    description:
      "A wellbeing website for older adults, providing useful muscle exercises and mental activities to strengthen the mind. Developed with JavaScript, HTML, and CSS.",
  },
} satisfies ProjectCopy;
