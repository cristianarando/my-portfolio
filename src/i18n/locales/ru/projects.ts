import { fluenttube } from "./fluenttube.ts";
import type { ProjectCopy } from "../../../data/projects";

export const projectCopy = {
  "my-portfolio": {
    title: "Portfolio Engine (cristianarando.dev)",
    description:
      "Я создал портфолио на пяти языках с помощью Astro. Ассистент сочетает BM25 и BGE-M3, чтобы находить ответы в моих проектах и статьях.",
  },
  microstore: {
    title: "Microstore by Blueshift",
    description:
      "Система розничной торговли для магазинов Боливии с размещением на собственном сервере. Клиенты оформляют заказы через WhatsApp, а сотрудники ведут продажи, складской учёт и кассу по каждому филиалу.",
  },
  "onelink-saas": {
    summary:
      "Все ссылки на одной странице со статистикой переходов и подписками через Stripe.",
    title: "OneLink SaaS",
    description:
      "Разработал облачный сервис (SaaS), где авторы могут собрать свои профили, сайты и публикации на одной странице и поделиться ею по одной ссылке. Подключил Stripe для управления подписками, смены тарифа и скачивания счетов в PDF. Создал панель статистики, которая показывает самые популярные ссылки и страны посетителей.",
  },
  "kerr-spacetime-workstation": {
    summary: "Посмотрите, как вращающаяся чёрная дыра искривляет лучи света.",
    title: "Kerr Spacetime Workstation - Численная Относительность и WebGL",
    description:
      "Интерактивная рабочая станция общей теории относительности и аккреционных дисков вращающихся черных дыр на WebGL 2.0, Three.js и GLSL.",
  },
  "crowdsafe-physics": {
    summary:
      "Смоделируйте эвакуацию и узнайте, как планировка влияет на движение людей.",
    title: "CrowdSafe-Physics - Динамика Пешеходов и Эвакуация",
    description:
      "Исследовательская студия для моделирования динамики толпы и эвакуации на основе модели социальных сил HFV на Python и FastAPI.",
  },
  fluenttube: {
    summary:
      "Практикуйте английский на своих видео, предложение за предложением.",
    title: fluenttube.title,
    description: fluenttube.description,
  },
  "reservation-microsystem": {
    summary:
      "Запись на приём с напоминаниями и добавлением встреч в календарь.",
    title: "Reservation Microsystem",
    description:
      "Разработал систему записи, которую компании могут настроить под свои услуги, состав сотрудников и график работы. Добавил обновление расписания в реальном времени и автоматические напоминания о записи. Добавил возможность сохранять записи в Google Календаре или скачивать файл для других календарных приложений.",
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
