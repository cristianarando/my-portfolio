import type { SkillCategory } from "../../../types";
import { technicalSkills } from "../../../data/skills.ts";

export const skills: SkillCategory[] = [
  {
    id: "languages",
    name: "Языки",
    icon: "code",
    description: "Языки программирования",
    roleNote:
      "В FluentTube я использую TypeScript для интерфейса и Python для обработки аудио.",
    items: [...technicalSkills.languages],
  },
  {
    id: "frontend",
    name: "Фронтенд",
    icon: "monitor",
    description: "Веб-интерфейсы и компоненты",
    roleNote:
      "В панели OneLink я показываю клики по ссылкам и посещения по странам.",
    items: [...technicalSkills.frontend],
  },
  {
    id: "backend",
    name: "Бэкенд",
    icon: "server",
    description: "Сервисы и бизнес-логика",
    roleNote:
      "С помощью FastAPI я сохраняю прогресс по упражнениям FluentTube.",
    items: [...technicalSkills.backend],
  },
  {
    id: "databases",
    name: "Базы данных",
    icon: "database",
    description: "Базы данных и кеширование",
    roleNote:
      "Для DTIC я спроектировал базу на PostgreSQL, а в Reservation Microsystem использовал SQLite для записи на приём.",
    items: [...technicalSkills.databases],
  },
  {
    id: "devops",
    name: "DevOps",
    icon: "terminal",
    description: "Управление версиями, интеграция и развёртывание",
    roleNote:
      "В DTIC я работал с GitLab, в Reservation Microsystem использовал Docker.",
    items: [...technicalSkills.devops],
  },
  {
    id: "security",
    name: "Безопасность",
    icon: "shield",
    description: "Оценка приложений и API",
    roleNote:
      "По рекомендациям OWASP я проверил контроль доступа в SISGAA и его API.",
    items: [...technicalSkills.security],
  },
  {
    id: "ai",
    name: "Прикладной ИИ",
    icon: "sparkles",
    description: "Инструменты ИИ для разработки ПО",
    roleNote:
      "Использую ИИ для поиска вариантов решения и проверяю изменения тестами.",
    items: [...technicalSkills.ai],
  },
  {
    id: "soft-skills",
    name: "Сильные стороны",
    icon: "brain",
    description: "Как я решаю незнакомые задачи",
    roleNote: "Перед разработкой уточняю требования в беседе с клиентом.",
    items: [
      "Стратегическое мышление",
      "Аналитическое мышление",
      "Гибкость",
      "Самостоятельное обучение",
    ],
  },
];
