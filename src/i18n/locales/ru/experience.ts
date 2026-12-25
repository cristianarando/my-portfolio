import type { ExperienceItem } from "../../../types";

export const experience: ExperienceItem[] = [
  {
    id: "independent-systems-engineer",
    title: "Инженер-программист",
    company: "Freelance",
    date: "февр. 2025 – н. в.",
    workMode: "Удалённо",
    employment: "Проектная работа",
    description:
      "Помогаю малым и средним предприятиям переводить рабочие процессы в цифровой формат.",
    responsibilities: [
      "Разрабатывал ПО на заказ для управления запасами и автоматизации рабочих процессов.",
      "Разрабатывал корпоративные сайты, лендинги и интернет-магазины.",
    ],
    tags: ["TypeScript", "Next.js", "NestJS", "PostgreSQL"],
  },
  {
    id: "qhanasoft",
    title: "Разработчик ПО · Внедрение и поддержка",
    company: "QhanaSoft",
    date: "июль 2026 – нояб. 2026",
    workMode: "Удалённо",
    location: "Боливия",
    employment: "Полный день · На срок 5 месяцев",
    description:
      "На встречах с клиентами изучал их рабочие процессы и формулировал требования к ПО для команды разработки.",
    responsibilities: [
      "Внедрял системы с учётом рабочих процессов клиентов и участвовал в разработке функций на заказ.",
      "По видеосвязи объяснял клиентам, как пользоваться программой, и отвечал на вопросы. Регистрировал обращения, проверял документацию и исправлял ошибки.",
    ],
    tags: ["Next.js", "React", "PostgreSQL", "SQLite", "Bootstrap", "MUI"],
  },
  {
    id: "dtic-fullstack-intern",
    title: "Стажёр-разработчик",
    company: "DTIC · Universidad Mayor de San Simón (UMSS)",
    date: "авг. 2024 – дек. 2024",
    workMode: "В офисе",
    location: "Кочабамба",
    description:
      "Создал для университета систему отслеживания требований к подаче документов в MERCOSUR.",
    responsibilities: [
      "Провёл интервью для сбора требований к университетской системе MERCOSUR, описал рабочие процессы в UML и спроектировал базу данных PostgreSQL.",
      "С нуля разработал модульное приложение на React и PHP (Yii2) и автоматизировал часть процесса подачи документов.",
    ],
    tags: ["React", "PHP (Yii2)", "PostgreSQL", "GitLab", "UML"],
  },
];
