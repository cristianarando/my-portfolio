import type { AcademicItem } from "../en/education";

export const education: AcademicItem[] = [
  {
    id: "cambridge",
    title: "Студент Кембриджского английского центра",
    institution: "Cambridge English Centre",
    date: "Март 2025 – по настоящее время",
    location: "Удаленно",
    description:
      "В настоящее время обучаюсь на продвинутом курсе английского языка в Кембриджском английском центре, уделяя особое внимание навыкам профессионального и академического общения, подготовке к экзаменам и развитию беглости речи.",
    logo: "/src/assets/images/certs/cec.webp",
  },
  {
    id: "umss-dip",
    title:
      "Безопасность информационных и коммуникационных технологий (Diplomado)",
    institution: "Факультет последипломного образования, UMSS",
    date: "февр. 2024 – дек. 2024",
    location: "Кочабамба, Боливия",
    description:
      "Безопасность приложений и сетей, оценка уязвимостей, управление информационной безопасностью и политика безопасности. Проверил веб-приложение SISGAA и его API по спискам OWASP Top 10 и API Security Top 10. Предложил меры по устранению ошибок контроля доступа.",
    logo: "/src/assets/images/certs/posgradoumss.webp",
    gpa: "90/100",
    link: { text: "Читать о проекте", url: "blog/my-final-project/" },
  },
  {
    id: "umss-lic",
    title: "Бакалавр системной инженерии",
    institution: "Universidad Mayor de San Simón (UMSS)",
    date: "февр. 2019 – дек. 2023",
    location: "Кочабамба, Боливия",
    description:
      "Алгоритмы и структуры данных, программная инженерия, базы данных, операционные системы и компьютерные сети.",
    logo: "/src/assets/images/certs/umss.webp",
  },
];
