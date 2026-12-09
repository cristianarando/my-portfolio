import type { UsesBlueprint, UsesCategory } from "../../../types";

export const uses: UsesCategory[] = [
  {
    id: "hardware",
    name: "Оборудование и рабочее место",
    items: [
      {
        name: "ASUS TUF Dash F15",
        description:
          "Основной ноутбук для разработки с процессором Intel Core i5 11-го поколения, 16 ГБ оперативной памяти и видеокартой NVIDIA RTX 3050 — быстрый и надёжный для ежедневной работы.",
      },
      {
        name: 'Монитор ASUS 27" IPS',
        description:
          "27-дюймовая IPS-матрица с точной цветопередачей и чётким текстом — идеально для долгих сессий программирования и дизайна.",
      },
      {
        name: "Redragon Kumara",
        description:
          "Компактная механическая клавиатура с тактильными переключателями, прочным корпусом и красной LED-подсветкой для аккуратного рабочего места.",
      },
    ],
  },
  {
    id: "software",
    name: "Программное обеспечение и инструменты",
    items: [
      {
        name: "Visual Studio Code",
        description:
          "Основной редактор кода, глубоко настроенный с расширениями и темами для TypeScript, Astro и веб-разработки.",
      },
      {
        name: "Antigravity и Claude Code",
        description:
          "ИИ-ассистенты для программирования, интегрированные в рабочий процесс: парное программирование, генерация кода и интеллектуальный рефакторинг.",
      },
      {
        name: "Warp Terminal",
        description:
          "Современный терминал с GPU-ускорением, поиском команд по ИИ и инструментами для совместной работы — CLI стал значительно быстрее.",
      },
      {
        name: "Obsidian",
        description:
          "Инструмент личного управления знаниями по методу Zettelkasten — все заметки, идеи и исследования хранятся здесь в виде взаимосвязанного графа.",
      },
    ],
  },
];

export const usesBlueprint: UsesBlueprint = {
  telemetryEyebrow: "// ТЕЛЕМЕТРИЯ СИСТЕМЫ (FASTFETCH BLUEPRINT)",
  publicReposTitle: "Открытые репозитории",
  rows: [
    { label: "ХОСТ", value: "ASUS TUF Dash F15" },
    {
      label: "CPU / GPU",
      value: "Intel Core i5 11-го пок. · NVIDIA RTX 3050 · 16 ГБ RAM",
    },
    { label: "ДИСПЛЕЙ", value: 'ASUS 27" IPS' },
    { label: "КЛАВИАТУРА", value: "Redragon Kumara" },
    { label: "ТЕРМИНАЛ", value: "Warp Terminal" },
    { label: "РЕДАКТОР", value: "Visual Studio Code · JetBrains Mono" },
    { label: "ИИ-ИНСТРУМЕНТЫ", value: "Antigravity & Claude Code" },
    { label: "БАЗА ЗНАНИЙ", value: "Obsidian (Zettelkasten)" },
  ],
};

export default uses;
