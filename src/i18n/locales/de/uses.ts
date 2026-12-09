import type { UsesBlueprint, UsesCategory } from "../../../types";

export const uses: UsesCategory[] = [
  {
    id: "hardware",
    name: "Hardware & Arbeitsbereich",
    items: [
      {
        name: "ASUS TUF Dash F15",
        description:
          "Haupt-Entwicklungslaptop mit Intel Core i5 der 11. Generation, 16 GB RAM und NVIDIA RTX 3050 — schnell und zuverlässig für den täglichen Einsatz.",
      },
      {
        name: 'ASUS 27" IPS-Monitor',
        description:
          "27-Zoll-IPS-Panel mit präzisen Farben und scharfer Textdarstellung für lange Programmier- und Designsitzungen.",
      },
      {
        name: "Redragon Kumara",
        description:
          "Kompakte mechanische Tastatur mit taktilen Switches, robustem Aufbau und roter LED-Beleuchtung für ein aufgeräumtes Schreibtisch-Setup.",
      },
    ],
  },
  {
    id: "software",
    name: "Software & Tools",
    items: [
      {
        name: "Visual Studio Code",
        description:
          "Haupt-Code-Editor, stark angepasst mit Erweiterungen und Themes für TypeScript, Astro und Web-Entwicklung.",
      },
      {
        name: "Antigravity & Claude Code",
        description:
          "KI-gestützte Programmierassistenten, direkt in meinen Workflow integriert für Pair Programming, Code-Generierung und intelligente Refaktorierung.",
      },
      {
        name: "Warp Terminal",
        description:
          "Modernes, GPU-beschleunigtes Terminal mit KI-Befehlssuche und kollaborativen Funktionen, die die CLI-Arbeit deutlich schneller machen.",
      },
      {
        name: "Obsidian",
        description:
          "Persönliches Wissensmanagement-Tool nach der Zettelkasten-Methode — alle meine Notizen, Ideen und Recherchen leben hier als vernetzter Graph.",
      },
    ],
  },
];

export const usesBlueprint: UsesBlueprint = {
  telemetryEyebrow: "// SYSTEM-TELEMETRIE (FASTFETCH BLUEPRINT)",
  publicReposTitle: "Öffentliche Repositories",
  rows: [
    { label: "HOST", value: "ASUS TUF Dash F15" },
    {
      label: "CPU / GPU",
      value: "Intel Core i5 11. Gen. · NVIDIA RTX 3050 · 16 GB RAM",
    },
    { label: "DISPLAY", value: 'ASUS 27" IPS' },
    { label: "TASTATUR", value: "Redragon Kumara" },
    { label: "TERMINAL", value: "Warp Terminal" },
    { label: "EDITOR", value: "Visual Studio Code · JetBrains Mono" },
    { label: "KI-TOOLS", value: "Antigravity & Claude Code" },
    { label: "WISSEN", value: "Obsidian (Zettelkasten)" },
  ],
};

export default uses;
