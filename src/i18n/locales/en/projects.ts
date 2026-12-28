import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "I built my portfolio in five languages with Astro. Its assistant combines BM25 and BGE-M3 to find answers in my projects and writing.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Self-hosted retail software for Bolivian shops. Customers can place orders through WhatsApp, while staff manage counter sales, stock and cash at each branch.",
  },
  "onelink-saas": {
    summary:
      "A single page for all your links, with click analytics and Stripe subscriptions.",
    title: "OneLink SaaS",
    description:
      "I built a software-as-a-service (SaaS) platform to share profiles, websites and posts on one page with a single link. Users manage subscriptions, change plans and download PDF invoices through Stripe. The dashboard shows the most clicked links and which countries visitors come from.",
  },
  "kerr-spacetime-workstation": {
    summary: "Explore how a rotating black hole bends the light around it.",
    title: "Kerr Spacetime Workstation - Numerical Relativity & WebGL",
    description:
      "Interactive General Relativistic Kerr spacetime solver and radiative accretion workstation in WebGL 2.0, Three.js, and custom GLSL shaders.",
  },
  "crowdsafe-physics": {
    summary:
      "Simulate an evacuation and see how a change in the layout affects the crowd.",
    title: "CrowdSafe-Physics - Pedestrian Dynamics & Evacuation Studio",
    description:
      "Research studio for pedestrian dynamics, evacuation experiments, and Helbing-Farkas-Vicsek social force simulations built with Python and FastAPI.",
  },
  fluenttube: {
    summary: "Practise English with your own videos, one sentence at a time.",
    title: fluenttube.title,
    description: fluenttube.description,
  },
  "reservation-microsystem": {
    summary:
      "Book appointments, get reminders and add bookings to your calendar.",
    title: "Reservation Microsystem",
    description:
      "I built a booking system that businesses can configure around their services, staff and schedules. It updates availability in real time and sends automatic reminders. Customers can save appointments to Google Calendar or export them to other calendar apps.",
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
