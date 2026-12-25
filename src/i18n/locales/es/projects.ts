import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "Creé mi portafolio en cinco idiomas con Astro. El asistente combina BM25 y BGE-M3 para buscar respuestas en mis proyectos y artículos.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Sistema autohospedado para comercios bolivianos. Los clientes hacen pedidos por WhatsApp y el personal gestiona las ventas de mostrador, el inventario y la caja de cada sucursal.",
  },
  "onelink-saas": {
    summary:
      "Una página para todos tus enlaces, con estadísticas de clics y suscripciones con Stripe.",
    title: "OneLink SaaS",
    description:
      "Creé una plataforma de software como servicio (SaaS) para reunir perfiles, sitios web y publicaciones en una página que se comparte con un enlace. Con Stripe se pueden gestionar suscripciones, cambiar de plan y descargar facturas en PDF. El panel muestra los enlaces con más clics y los países de origen de las visitas.",
  },
  "kerr-spacetime-workstation": {
    title: "Kerr Spacetime Workstation - Relatividad Numérica & WebGL",
    description:
      "Estación de trabajo interactiva de relatividad general y transferencia radiativa en agujeros negros en rotación con WebGL 2.0, Three.js y shaders GLSL.",
  },
  "crowdsafe-physics": {
    summary:
      "Simula una evacuación y observa cómo cambia el flujo de personas al modificar el espacio.",
    title: "CrowdSafe-Physics - Dinámica Peatonal y Evacuación",
    description:
      "Estudio de investigación para modelado de dinámica de multitudes y evacuaciones de emergencia mediante el modelo de fuerzas sociales HFV en Python y FastAPI.",
  },
  fluenttube: {
    summary: "Practica inglés con tus propios videos, una frase a la vez.",
    title: fluenttube.title,
    description: fluenttube.description,
  },
  "reservation-microsystem": {
    summary:
      "Reserva citas, recibe recordatorios y añade las citas a tu calendario.",
    title: "Reservation Microsystem",
    description:
      "Creé un sistema de reservas que cada negocio puede adaptar a sus servicios, personal y horarios. Incorporé actualizaciones de la agenda en tiempo real y recordatorios automáticos de citas. Los clientes pueden guardar sus citas en Google Calendar o exportarlas a otras aplicaciones de calendario.",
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
