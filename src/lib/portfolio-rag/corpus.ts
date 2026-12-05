import { createHash } from "node:crypto";
import { projectCatalog, type ProjectId } from "../../data/projects.ts";
import { caseStudiesByLang } from "../../data/case-studies.ts";
import { fluenttubeByLang } from "../../i18n/fluenttube.ts";
import { parseBooks } from "../../utils/books.ts";
import { projectCopy as projectsEn } from "../../i18n/locales/en/projects.ts";
import { projectCopy as projectsEs } from "../../i18n/locales/es/projects.ts";
import { projectCopy as projectsDe } from "../../i18n/locales/de/projects.ts";
import { projectCopy as projectsRu } from "../../i18n/locales/ru/projects.ts";
import { projectCopy as projectsJa } from "../../i18n/locales/ja/projects.ts";
import { experience as experienceEn } from "../../i18n/locales/en/experience.ts";
import { experience as experienceEs } from "../../i18n/locales/es/experience.ts";
import { experience as experienceDe } from "../../i18n/locales/de/experience.ts";
import { experience as experienceRu } from "../../i18n/locales/ru/experience.ts";
import { experience as experienceJa } from "../../i18n/locales/ja/experience.ts";
import { home as homeEn } from "../../i18n/locales/en/home.ts";
import { home as homeEs } from "../../i18n/locales/es/home.ts";
import { home as homeDe } from "../../i18n/locales/de/home.ts";
import { home as homeRu } from "../../i18n/locales/ru/home.ts";
import { home as homeJa } from "../../i18n/locales/ja/home.ts";
import { skills as skillsEn } from "../../i18n/locales/en/skills.ts";
import { skills as skillsEs } from "../../i18n/locales/es/skills.ts";
import { skills as skillsDe } from "../../i18n/locales/de/skills.ts";
import { skills as skillsRu } from "../../i18n/locales/ru/skills.ts";
import { skills as skillsJa } from "../../i18n/locales/ja/skills.ts";
import { education as educationEn } from "../../i18n/locales/en/education.ts";
import { education as educationEs } from "../../i18n/locales/es/education.ts";
import { education as educationDe } from "../../i18n/locales/de/education.ts";
import { education as educationRu } from "../../i18n/locales/ru/education.ts";
import { education as educationJa } from "../../i18n/locales/ja/education.ts";
import { certifications as certificationsEn } from "../../i18n/locales/en/certifications.ts";
import { certifications as certificationsEs } from "../../i18n/locales/es/certifications.ts";
import { certifications as certificationsDe } from "../../i18n/locales/de/certifications.ts";
import { certifications as certificationsRu } from "../../i18n/locales/ru/certifications.ts";
import { certifications as certificationsJa } from "../../i18n/locales/ja/certifications.ts";
import { languages as languagesEn } from "../../i18n/locales/en/languages.ts";
import { languages as languagesEs } from "../../i18n/locales/es/languages.ts";
import { languages as languagesDe } from "../../i18n/locales/de/languages.ts";
import { languages as languagesRu } from "../../i18n/locales/ru/languages.ts";
import { languages as languagesJa } from "../../i18n/locales/ja/languages.ts";
import { uses as usesEn } from "../../i18n/locales/en/uses.ts";
import { uses as usesEs } from "../../i18n/locales/es/uses.ts";
import { uses as usesDe } from "../../i18n/locales/de/uses.ts";
import { uses as usesRu } from "../../i18n/locales/ru/uses.ts";
import { uses as usesJa } from "../../i18n/locales/ja/uses.ts";
import { features as featuresEn } from "../../i18n/locales/en/features.ts";
import { features as featuresEs } from "../../i18n/locales/es/features.ts";
import { features as featuresDe } from "../../i18n/locales/de/features.ts";
import { features as featuresRu } from "../../i18n/locales/ru/features.ts";
import { features as featuresJa } from "../../i18n/locales/ja/features.ts";

export const ragLocales = ["en", "es", "de", "ru", "ja"] as const;
export type Locale = (typeof ragLocales)[number];

export function isRagLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" &&
    (ragLocales as readonly string[]).includes(value)
  );
}

export type Kind =
  | "project"
  | "experience"
  | "skill"
  | "education"
  | "credential"
  | "language"
  | "about"
  | "uses"
  | "article"
  | "book";

export type PassageLinks = {
  github?: string;
  live?: string;
};

export type Passage = {
  kind: Kind;
  id: string;
  entity: string;
  locale: Locale;
  title: string;
  section: string;
  text: string;
  href: string;
  aliases: string[];
  links?: PassageLinks;
};

const localeBundles = {
  en: {
    projects: projectsEn,
    experience: experienceEn,
    home: homeEn,
    skills: skillsEn,
    education: educationEn,
    certifications: certificationsEn,
    languages: languagesEn,
    uses: usesEn,
    features: featuresEn,
    sections: {
      overview: "Overview",
      architecture: "Architecture",
      tradeoffs: "Trade-offs and lessons",
      features: "Features",
      projectCatalog: "Project catalog",
      article: "Article",
      articleText: "Article text",
      readPrefix: "Read: ",
      plannedPrefix: "Planned: ",
      publishedPrefix: "Published",
      openSourceYes: "Public repository available (open source)",
      liveDemoYes: "Live demo available",
      liveDemoNo: "No public live deployment listed",
    },
  },
  es: {
    projects: projectsEs,
    experience: experienceEs,
    home: homeEs,
    skills: skillsEs,
    education: educationEs,
    certifications: certificationsEs,
    languages: languagesEs,
    uses: usesEs,
    features: featuresEs,
    sections: {
      overview: "Resumen",
      architecture: "Arquitectura",
      tradeoffs: "Decisiones y aprendizajes",
      features: "Funciones",
      projectCatalog: "Catálogo de proyectos",
      article: "Artículo",
      articleText: "Texto del artículo",
      readPrefix: "Leído: ",
      plannedPrefix: "Pendiente: ",
      publishedPrefix: "Publicado",
      openSourceYes: "Repositorio público disponible (código abierto)",
      liveDemoYes: "Demo en vivo disponible",
      liveDemoNo: "Sin despliegue público en vivo listado",
    },
  },
  de: {
    projects: projectsDe,
    experience: experienceDe,
    home: homeDe,
    skills: skillsDe,
    education: educationDe,
    certifications: certificationsDe,
    languages: languagesDe,
    uses: usesDe,
    features: featuresDe,
    sections: {
      overview: "Überblick",
      architecture: "Architektur",
      tradeoffs: "Kompromisse und Erkenntnisse",
      features: "Funktionen",
      projectCatalog: "Projektkatalog",
      article: "Artikel",
      articleText: "Artikeltext",
      readPrefix: "Gelesen: ",
      plannedPrefix: "Geplant: ",
      publishedPrefix: "Veröffentlicht",
      openSourceYes: "Öffentliches Repository verfügbar (Open Source)",
      liveDemoYes: "Live-Demo verfügbar",
      liveDemoNo: "Keine öffentliche Live-Demo gelistet",
    },
  },
  ru: {
    projects: projectsRu,
    experience: experienceRu,
    home: homeRu,
    skills: skillsRu,
    education: educationRu,
    certifications: certificationsRu,
    languages: languagesRu,
    uses: usesRu,
    features: featuresRu,
    sections: {
      overview: "Обзор",
      architecture: "Архитектура",
      tradeoffs: "Компромиссы и выводы",
      features: "Возможности",
      projectCatalog: "Каталог проектов",
      article: "Статья",
      articleText: "Текст статьи",
      readPrefix: "Прочитано: ",
      plannedPrefix: "В планах: ",
      publishedPrefix: "Опубликовано",
      openSourceYes: "Публичный репозиторий доступен (открытый исходный код)",
      liveDemoYes: "Доступна живая демо-версия",
      liveDemoNo: "Публичное демо не указано",
    },
  },
  ja: {
    projects: projectsJa,
    experience: experienceJa,
    home: homeJa,
    skills: skillsJa,
    education: educationJa,
    certifications: certificationsJa,
    languages: languagesJa,
    uses: usesJa,
    features: featuresJa,
    sections: {
      overview: "概要",
      architecture: "アーキテクチャ",
      tradeoffs: "トレードオフと教訓",
      features: "機能",
      projectCatalog: "プロジェクト一覧",
      article: "記事",
      articleText: "記事本文",
      readPrefix: "読了: ",
      plannedPrefix: "読書予定: ",
      publishedPrefix: "公開日",
      openSourceYes: "公開リポジトリあり（オープンソース）",
      liveDemoYes: "ライブデモ公開中",
      liveDemoNo: "公開ライブデモの記載なし",
    },
  },
} as const;

const projectAliases: Record<ProjectId, string[]> = {
  fluenttube: [
    "fluentube",
    "british english",
    "inglés británico",
    "britisches englisch",
    "британский английский",
    "イギリス英語",
    "youtube",
    "video transcription",
    "transcripción",
    "dictado",
    "tutor",
    "open source",
    "código abierto",
    "repository",
    "repositorio",
  ],
  "crowdsafe-physics": [
    "crowd simulation",
    "peatones",
    "evacuación",
    "pedestrian dynamics",
    "social force",
    "fastAPI",
    "websocket",
    "Menschenmenge",
    "толпа",
    "群衆シミュレーション",
  ],
  "kerr-spacetime-workstation": [
    "gravitational simulation",
    "relatividad",
    "agujeros negros",
    "black holes",
    "shaders",
    "webgl",
    "Schwarze Löcher",
    "черные дыры",
    "ブラックホール",
  ],
  microstore: [
    "inventario",
    "inventory",
    "sucursales",
    "branches",
    "ventas",
    "stock",
    "stock reservations",
    "blueshift",
    "filialen",
    "склад",
    "在庫管理",
  ],
  "onelink-saas": [
    "onelink",
    "link in bio",
    "vanity profile",
    "telemetry",
    "timescaledb",
    "sentinel ai",
    "bullmq",
    "live demo",
  ],
  "reservation-microsystem": [
    "appointments",
    "citas",
    "reservas",
    "booking",
    "termine",
    "запись",
    "予約システム",
  ],
  "inside-link": [
    "link in bio",
    "páginas de enlaces",
    "open graph",
    "metadata",
    "tenant",
    "turso",
    "drizzle",
  ],
  "explora-bolivia": [
    "turismo",
    "tourism",
    "bolivia",
    "tourismus",
    "боливия",
    "ボリビア",
  ],
  "maxi-basquet": [
    "basketball",
    "baloncesto",
    "torneo",
    "django",
    "баскетбол",
    "バスケットボール",
  ],
  "long-old-live": ["firebase", "vanilla javascript", "old live"],
};

export function corpusFor(locale: Locale): Passage[] {
  const bundle = localeBundles[locale];
  const { projects: copy, home, sections } = bundle;
  const result: Passage[] = [];

  const add = (
    kind: Kind,
    entity: string,
    key: string,
    title: string,
    section: string,
    text: string,
    href: string,
    aliases: string[] = [],
    links?: PassageLinks,
  ) => {
    result.push({
      id: `${locale}:${kind}:${entity}:${key}`,
      kind,
      entity,
      locale,
      title,
      section,
      text,
      href: `/${locale}/${href}`,
      aliases,
      ...(links ? { links } : {}),
    });
  };

  for (const project of projectCatalog) {
    const { id, tech, category, github, date } = project;
    const live = "live" in project ? project.live : undefined;
    const { title, description } = copy[id];
    const study = caseStudiesByLang[locale][id];
    const href = `projects/${id}/`;
    const aliases = projectAliases[id] ?? [];
    const links: PassageLinks = { github, ...(live ? { live } : {}) };
    const availability = [
      `${sections.publishedPrefix}: ${date}.`,
      `${sections.openSourceYes}.`,
      live ? `${sections.liveDemoYes}.` : `${sections.liveDemoNo}.`,
    ].join(" ");

    add(
      "project",
      id,
      "overview",
      title,
      sections.overview,
      [description, study.problem, tech.join(", "), availability].join(" "),
      href,
      [id.replaceAll("-", " "), home[`projects.${category}`], ...aliases],
      links,
    );
    add(
      "project",
      id,
      "architecture",
      title,
      sections.architecture,
      study.architecture.join(" "),
      href,
      [sections.architecture],
      links,
    );
    add(
      "project",
      id,
      "tradeoffs",
      title,
      sections.tradeoffs,
      [study.tradeoff, study.lesson].join(" "),
      href,
      [],
      links,
    );
    if (id === "fluenttube") {
      add(
        "project",
        id,
        "features",
        title,
        sections.features,
        fluenttubeByLang[locale].features.join(" "),
        href,
        [],
        links,
      );
    }
  }

  const newestFirstProjects = [...projectCatalog].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || Number(b.featured) - Number(a.featured),
  );
  add(
    "project",
    "project-catalog",
    "overview",
    sections.projectCatalog,
    home["projects.title"],
    newestFirstProjects
      .map(({ id, date }) => `${copy[id].title} (${date})`)
      .join("; ") + ".",
    "projects/",
    [
      "project portfolio",
      "lista de proyectos",
      "latest projects",
      "últimos proyectos",
      "neueste projekte",
      "последние проекты",
      "最新プロジェクト",
      "projects",
      "proyectos",
      "projekte",
      "проекты",
      "プロジェクト",
    ],
  );

  const roles = bundle.experience;
  add(
    "experience",
    "experience-catalog",
    "list",
    home["experience.title"],
    home["experience.title"],
    roles
      .map((item) => `${item.title} · ${item.company} · ${item.date}`)
      .join("; ") + ".",
    "#experience",
    [
      "work history",
      "experiencia profesional",
      "berufserfahrung",
      "опыт работы",
      "職歴",
    ],
  );

  for (const item of roles) {
    const dtic = item.id === "dtic-fullstack-intern";
    add(
      "experience",
      dtic ? "dtic" : item.id,
      "role",
      item.title,
      home["experience.title"],
      [
        item.title,
        item.company,
        item.date,
        item.description,
        ...item.responsibilities,
        item.tags.join(", "),
      ].join(" · "),
      `#experience-${item.id}`,
      dtic
        ? [
            "DTIC",
            "UMSS",
            "internship",
            "pasantía",
            "Praktikum",
            "стажировка",
            "インターンシップ",
          ]
        : [
            "freelance",
            "independiente",
            "freiberuflich",
            "фриланс",
            "フリーランス",
          ],
    );
  }

  const skillGroups = bundle.skills;
  add(
    "skill",
    "skill-catalog",
    "list",
    home["skills.title"],
    home["skills.title"],
    skillGroups.map((item) => item.name).join("; ") + ".",
    "#skills",
    [
      "technical skills",
      "habilidades técnicas",
      "habilidades",
      "fähigkeiten",
      "навыки",
      "スキル",
    ],
  );
  for (const item of skillGroups) {
    add(
      "skill",
      `skill-${item.id}`,
      "list",
      item.name,
      home["skills.title"],
      [item.description, item.items.join(", ") + "."].filter(Boolean).join(" "),
      `#skills-${item.id}`,
      item.items,
    );
  }

  for (const item of bundle.education) {
    add(
      "education",
      item.id,
      "program",
      item.title,
      home["education.tabAcademic"],
      [
        item.title,
        item.institution,
        item.date,
        item.location,
        item.gpa ? `${home["education.gpa"]}: ${item.gpa}` : "",
        item.description,
      ]
        .filter(Boolean)
        .join(" · "),
      `#academic-${item.id}`,
      [
        item.institution,
        home["education.tabAcademic"],
        home["education.title"],
        "academic background",
        "formación académica",
        "akademischer hintergrund",
        "образование",
        "学歴",
      ],
    );
  }

  const certificates = bundle.certifications;
  add(
    "credential",
    "credential-catalog",
    "list",
    home["education.tabCerts"],
    home["education.tabCerts"],
    certificates
      .map((category) => `${category.name}: ${category.items.length}`)
      .join("; ") + ".",
    "#credentials",
    [
      "certificate list",
      "certifications",
      "certificaciones",
      "credenciales",
      "credential list",
      "zertifikate",
      "сертификаты",
      "資格",
    ],
  );
  for (const category of certificates) {
    add(
      "credential",
      `credentials-${category.id}`,
      "list",
      category.name,
      home["education.tabCerts"],
      category.items.map((item) => item.title).join("; ") + ".",
      `#credentials-${category.id}`,
      category.id === "ai"
        ? [
            "AI credentials",
            "certificaciones IA",
            "KI-Zertifikate",
            "сертификаты ИИ",
            "AI資格",
            "MCP",
            "Anthropic",
          ]
        : [],
    );
    for (const item of category.items) {
      add(
        "credential",
        item.id,
        "record",
        item.title,
        home["education.tabCerts"],
        [item.title, item.institution, item.date, item.description].join(" · "),
        `#credential-${item.id}`,
        [item.institution, category.name],
      );
    }
  }

  for (const item of bundle.languages) {
    add(
      "language",
      `language-${item.id}`,
      "level",
      item.name,
      home["education.tabLanguages"],
      `${item.name}: ${item.description}.`,
      `#language-${item.id}`,
      item.id === "en"
        ? [
            "B2",
            "nivel de inglés",
            "English proficiency",
            "Englischniveau",
            "уровень английского",
            "英語レベル",
          ]
        : [
            "idioma nativo",
            "native language",
            "Muttersprache",
            "родной язык",
            "母国語",
          ],
    );
  }

  add(
    "about",
    "about",
    "profile",
    home["home.name"],
    home["about.title"],
    [
      home["home.subtitle"],
      home["home.tagline"],
      home["about.p1"],
      home["about.p2"],
      home["about.p3"],
      home["about.location"],
    ].join(" "),
    "#about",
    [
      "bio",
      "profile",
      "perfil",
      "profil",
      "биография",
      "プロフィール",
      "Cochabamba",
    ],
  );

  for (const group of bundle.uses) {
    add(
      "uses",
      `uses-${group.id}`,
      "list",
      group.name,
      home["uses.title"],
      group.items.map((item) => `${item.name}: ${item.description}`).join(" "),
      "uses/",
      group.items.map((item) => item.name),
    );
  }

  return result;
}

export type Article = {
  slug: string;
  lang: string;
  title: string;
  description: string;
  tags: string[];
  category?: string;
  draft: boolean;
  body?: string;
  date: Date;
  faq?: { question: string; answer: string }[];
};

const sentenceSegmenters = new Map<Locale, Intl.Segmenter>();
function sentenceSegmenterFor(locale: Locale) {
  let segmenter = sentenceSegmenters.get(locale);
  if (!segmenter) {
    segmenter = new Intl.Segmenter(locale, { granularity: "sentence" });
    sentenceSegmenters.set(locale, segmenter);
  }
  return segmenter;
}

/** Plain prose with sentence-window chunking and overlap; retains editorial blockquotes without `>` markers. */
function articleSections(body: string, locale: Locale) {
  const { sections } = localeBundles[locale];
  let fence = "";
  const prose = body
    .split("\n")
    .filter((line) => {
      const marker = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
      if (fence) {
        if (
          marker &&
          marker[1][0] === fence[0] &&
          marker[1].length >= fence.length &&
          !marker[2].trim()
        ) {
          fence = "";
        }
        return false;
      }
      if (!marker) return true;
      fence = marker[1];
      return false;
    })
    .join("\n")
    .replace(/^\s*(?:import|export)\s.*$/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*\|?[\s:-]+\|[\s|:-]*$/gm, "")
    .replace(/!\[[^\]]*\]\([^\n)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^\n)]*\)/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/^\s*- \[([ x])\] /gim, (_, mark: string) =>
      mark.trim() ? sections.readPrefix : sections.plannedPrefix,
    );

  let section: string = sections.articleText;
  const rows: { section: string; text: string }[] = [];
  const maxChunk = 900;
  const maxOverlap = 180;
  const minChunk = locale === "ja" ? 15 : 25;
  const segmenter = sentenceSegmenterFor(locale);

  for (const block of prose.split(/(?=^#{1,6}\s)/m)) {
    const heading = block.match(/^#{1,6}\s+([^\n]+)/);
    if (heading) {
      section = heading[1].replace(/[*_`]/g, "").trim().slice(0, 160);
    }
    const text = block
      .replace(/^#{1,6}[^\n]*\n?/, "")
      .replace(/\|/g, " ")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) continue;

    const sentences = [...segmenter.segment(text)]
      .map((s) => s.segment.trim())
      .filter(Boolean);

    const units: string[] = [];
    for (const sentence of sentences) {
      if (sentence.length <= maxChunk) {
        units.push(sentence);
      } else {
        for (const sub of sentence.match(/.{1,880}(?:\s|$)|\S{880}/gu) ?? []) {
          if (sub.trim()) units.push(sub.trim());
        }
      }
    }

    let current = "";
    let lastSentence = "";
    const flush = (chunk: string) => {
      const cleaned = chunk.trim();
      if (cleaned.length >= minChunk) {
        rows.push({ section, text: cleaned });
      }
    };

    for (const unit of units) {
      if (!current) {
        current = unit;
        lastSentence = unit;
        continue;
      }
      if (current.length + 1 + unit.length <= maxChunk) {
        current += " " + unit;
        lastSentence = unit;
      } else {
        flush(current);
        const overlap =
          lastSentence && lastSentence.length <= maxOverlap
            ? lastSentence + " "
            : "";
        current =
          overlap.length + unit.length <= maxChunk ? overlap + unit : unit;
        lastSentence = unit;
      }
    }
    if (current) flush(current);
  }
  return rows;
}

function bookshelfPassages(
  posts: readonly Article[],
  locale: Locale,
  endOfDay: Date,
): Passage[] {
  const shelf = posts.find(
    (p) =>
      !p.draft &&
      p.lang === locale &&
      p.date <= endOfDay &&
      p.slug === "my-bookshelf",
  );
  if (!shelf?.body) return [];
  const notable = posts.find(
    (p) =>
      !p.draft &&
      p.lang === locale &&
      p.date <= endOfDay &&
      p.slug === "my-most-notable-reads",
  );
  const books = parseBooks(shelf.body, notable?.body ?? "");
  if (!books.length) return [];

  const { features } = localeBundles[locale];
  const href = `/${locale}/bookshelf/`;
  const readCount = books.filter((b) => b.status === "read").length;
  const plannedCount = books.length - readCount;
  const byTheme = new Map<string, typeof books>();
  for (const book of books) {
    const theme = book.theme || features.bookshelf;
    const list = byTheme.get(theme) ?? [];
    list.push(book);
    byTheme.set(theme, list);
  }

  const out: Passage[] = [
    {
      kind: "book",
      id: `${locale}:book:bookshelf:summary`,
      entity: "bookshelf",
      locale,
      title: features.bookshelf,
      section: features.bookshelf,
      text: `${features.bookshelfDescription} ${features.read}: ${readCount}; ${features.planned}: ${plannedCount}.`,
      href,
      aliases: [
        "books",
        "bookshelf",
        "reading list",
        "reading",
        "read",
        "libros",
        "gustos de lectura",
        "lectura",
        "leer",
        "biblioteca",
        "bücher",
        "lesen",
        "liest",
        "книги",
        "читать",
        "чтение",
        "本棚",
        "読書",
        "読む",
      ],
    },
  ];

  let themeIndex = 0;
  for (const [theme, list] of byTheme) {
    themeIndex++;
    const cleanSlug = theme
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const entity = `bookshelf-${cleanSlug || `topic-${themeIndex}`}`;
    const summaryText = list
      .map((book) => {
        const statusLabel =
          book.status === "read" ? features.read : features.planned;
        const head = book.author
          ? `${book.title} (${book.author}, ${statusLabel})`
          : `${book.title} (${statusLabel})`;
        return book.note ? `${head}: ${book.note}` : head;
      })
      .join(" · ");

    const splitChunks =
      summaryText.length <= 950
        ? [summaryText]
        : (summaryText.match(/.{1,900}(?:\s·\s|\s|$)|\S{900}/gu) ?? [
            summaryText,
          ]);

    splitChunks.forEach((chunk, idx) => {
      out.push({
        kind: "book",
        id: `${locale}:book:${entity}:${idx + 1}`,
        entity,
        locale,
        title: `${features.bookshelf} · ${theme}`,
        section: theme,
        text: chunk.trim(),
        href,
        aliases: list.flatMap((b) =>
          [b.title, b.author].filter((v) => v.length > 0),
        ),
      });
    });
  }

  return out;
}

export function articlePassages(
  posts: readonly Article[],
  locale: Locale,
  now = new Date(),
): Passage[] {
  const { sections } = localeBundles[locale];
  const endOfDay = new Date(now);
  endOfDay.setUTCHours(23, 59, 59, 999);
  const articleList = posts
    .filter((p) => !p.draft && p.lang === locale && p.date <= endOfDay)
    .flatMap((p) => {
      const base = {
        kind: "article" as const,
        entity: `article-${p.slug}`,
        locale,
        title: p.title,
        href: `/${locale}/blog/${p.slug}/`,
        aliases: [
          ...p.tags,
          ...(p.category ? [p.category] : []),
          ...(p.slug === "my-bookshelf" || p.slug === "my-most-notable-reads"
            ? [
                "reading",
                "read",
                "lectura",
                "leer",
                "lesen",
                "читать",
                "読書",
                "読む",
              ]
            : []),
        ],
      };
      return [
        {
          ...base,
          id: `${locale}:article:${p.slug}:summary`,
          section: sections.article,
          text: `${p.title}. ${p.description}`,
        },
        ...articleSections(p.body ?? "", locale).map((part, i) => ({
          ...base,
          ...part,
          id: `${locale}:article:${p.slug}:body-${i + 1}`,
        })),
        ...(p.faq ?? []).map(({ question, answer }, i) => ({
          ...base,
          id: `${locale}:article:${p.slug}:faq-${i + 1}`,
          section: question,
          text: `${question} ${answer}`,
        })),
      ];
    });
  return [...articleList, ...bookshelfPassages(posts, locale, endOfDay)];
}

export function passageHash(
  p: Pick<Passage, "locale" | "title" | "section" | "text">,
) {
  return createHash("sha256")
    .update(`${p.locale}\0${p.title}\0${p.section}\0${p.text}`)
    .digest("hex")
    .slice(0, 16);
}

export function corpusVersion(corpus: Passage[]) {
  return createHash("sha256")
    .update(JSON.stringify(corpus))
    .digest("hex")
    .slice(0, 16);
}
