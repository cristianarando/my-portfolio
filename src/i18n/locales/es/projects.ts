import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "Portafolio de ingeniería en 5 idiomas y Gemelo Digital impulsado por Astro 7 SSG, CSP estricto sin unsafe-inline, búsqueda híbrida BM25 + BGE-M3, tarjetas Open Graph con Satori y auditoría automatizada de compilación.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Sistema autohospedado para comercios bolivianos. Los clientes hacen pedidos por WhatsApp y el personal gestiona las ventas de mostrador, el inventario y la caja de cada sucursal.",
  },
  "onelink-saas": {
    title: "OneLink SaaS - Plataforma Link-in-Bio & Telemetría",
    description:
      "Plataforma Link-in-Bio de alto rendimiento y arquitectura limpia construida con Next.js 16, NestJS 12, PostgreSQL, TimescaleDB, Redis, BullMQ y Docker.",
  },
  "kerr-spacetime-workstation": {
    title: "Kerr Spacetime Workstation - Relatividad Numérica & WebGL",
    description:
      "Estación de trabajo interactiva de relatividad general y transferencia radiativa en agujeros negros en rotación con WebGL 2.0, Three.js y shaders GLSL.",
  },
  "crowdsafe-physics": {
    title: "CrowdSafe-Physics - Dinámica Peatonal y Evacuación",
    description:
      "Estudio de investigación para modelado de dinámica de multitudes y evacuaciones de emergencia mediante el modelo de fuerzas sociales HFV en Python y FastAPI.",
  },
  fluenttube: { title: fluenttube.title, description: fluenttube.description },
  "reservation-microsystem": {
    title:
      "Reservas App - Microsistema de Citas y Agendamiento Multi-Profesional",
    description:
      "Plataforma modular marca blanca de agendamiento de citas y reservas en línea construida con Next.js 16, TypeScript, Prisma, sincronización SSE en vivo, Web Push nativo RFC 8292/8291, PWA y Docker.",
  },
  "inside-link": {
    title:
      "InsideLink - Enlaces Cortos, Directorio y Tarjetas HUB Autoalojados",
    description:
      "Motor autoalojado de enlaces cortos y directorio público construido con Next.js 16, React 19, Drizzle ORM, Turso/libSQL y Better-Auth, con tarjetas HUB monocromáticas, enrutamiento condicional, bóvedas con PIN, estudio QR y analítica privacy-first.",
  },
  "explora-bolivia": {
    title: "Explora Bolivia - Travel Guide App",
    description:
      "Una aplicación web de guía de viajes para Bolivia, construida con Next.js y NestJS, que proporciona información sobre atracciones turísticas, alojamientos y cultura local.",
  },
  "maxi-basquet": {
    title: "Maxi Basquet - Basketball Team Management",
    description:
      "Una aplicación web para la gestión de equipos de baloncesto, que incluye estadísticas de jugadores, calendarios de partidos y clasificaciones de equipos, construida con Django y Bootstrap.",
  },
  "long-old-live": {
    title: "Long Old Live+",
    description:
      "Un sitio web dedicado al bienestar de los adultos mayores, que proporciona ejercicios musculares útiles y actividades mentales para fortalecer la mente. Desarrollado con JavaScript, HTML y CSS.",
  },
} satisfies ProjectCopy;
