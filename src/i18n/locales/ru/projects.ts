import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "Инженерное портфолио на 5 языках и Цифровой двойник на базе Astro 7 SSG, строгой CSP без unsafe-inline, гибридного поиска BM25 + BGE-M3, генерации Open Graph через Satori и автоматического аудита сборки.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Система розничной торговли для магазинов Боливии с размещением на собственном сервере. Клиенты оформляют заказы через WhatsApp, а сотрудники ведут продажи, складской учёт и кассу по каждому филиалу.",
  },
  "onelink-saas": {
    title: "OneLink SaaS - Платформа Link-in-Bio и Телеметрии",
    description:
      "Высокопроизводительная платформа Link-in-Bio на Next.js 16, NestJS 12, PostgreSQL, TimescaleDB, Redis, BullMQ и Docker.",
  },
  "kerr-spacetime-workstation": {
    title: "Kerr Spacetime Workstation - Численная Относительность и WebGL",
    description:
      "Интерактивная рабочая станция общей теории относительности и аккреционных дисков вращающихся черных дыр на WebGL 2.0, Three.js и GLSL.",
  },
  "crowdsafe-physics": {
    title: "CrowdSafe-Physics - Динамика Пешеходов и Эвакуация",
    description:
      "Исследовательская студия для моделирования динамики толпы и эвакуации на основе модели социальных сил HFV на Python и FastAPI.",
  },
  fluenttube: { title: fluenttube.title, description: fluenttube.description },
  "reservation-microsystem": {
    title: "Reservas App - Платформа записи и управления расписанием персонала",
    description:
      "Модульная white-label платформа онлайн-записи и управления расписанием на Next.js 16, TypeScript, Prisma, SSE, нативном RFC 8292/8291 Web Push, PWA и Docker.",
  },
  "inside-link": {
    title: "InsideLink - Автономные короткие ссылки, каталог и HUB-карточки",
    description:
      "Самостоятельно размещаемый движок коротких ссылок и публичный каталог на Next.js 16, React 19, Drizzle ORM, Turso/libSQL и Better-Auth с монохромными HUB-карточками, условной маршрутизацией, PIN-хранилищами, QR-студией и приватной аналитикой.",
  },
  "explora-bolivia": {
    title: "Explora Bolivia - Travel Guide App",
    description:
      "Веб-приложение путеводителя по Боливии на Next.js и NestJS, предоставляющее информацию о достопримечательностях, проживании и культуре.",
  },
  "maxi-basquet": {
    title: "Maxi Basquet - Basketball Team Management",
    description:
      "Веб-приложение для управления баскетбольными командами, включая статистику игроков, расписания матчей и турнирные таблицы, на Django и Bootstrap.",
  },
  "long-old-live": {
    title: "Long Old Live+",
    description:
      "Веб-сайт для пожилых людей, содержащий полезные физические и ментальные упражнения. Разработан на JavaScript, HTML и CSS.",
  },
} satisfies ProjectCopy;
