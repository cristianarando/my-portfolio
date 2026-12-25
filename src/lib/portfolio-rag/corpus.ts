import { createHash } from "node:crypto";
import { SITE } from "../../config/site.ts";
import { projectCatalog, type ProjectId } from "../../data/projects.ts";
import { caseStudiesByLang } from "../../data/case-studies.ts";
import { fluenttubeByLang } from "../../i18n/fluenttube.ts";
import { parseBooks } from "../../utils/books.ts";
import { projectCopy as projectsEn } from "../../i18n/locales/en/projects.ts";
import { experience as experienceEn } from "../../i18n/locales/en/experience.ts";
import { home as homeEn } from "../../i18n/locales/en/home.ts";
import { skills as skillsEn } from "../../i18n/locales/en/skills.ts";
import { education as educationEn } from "../../i18n/locales/en/education.ts";
import { certifications as certificationsEn } from "../../i18n/locales/en/certifications.ts";
import { languages as languagesEn } from "../../i18n/locales/en/languages.ts";
import { uses as usesEn } from "../../i18n/locales/en/uses.ts";
import { features as featuresEn } from "../../i18n/locales/en/features.ts";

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
  | "book"
  | "contact"
  | "profile";

export type PassageLinks = {
  github?: string;
  live?: string;
  linkedin?: string;
  email?: string;
  linksHub?: string;
  twitter?: string;
  cv?: string;
};

export type Passage = {
  kind: Kind;
  id: string;
  entity: string;
  locale: Locale;
  title: string;
  section: string;
  text: string;
  href?: string;
  aliases: string[];
  links?: PassageLinks;
};

const englishSections = {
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
} as const;

const projectAliases: Record<ProjectId, string[]> = {
  "my-portfolio": [
    "my-portfolio",
    "portfolio engine",
    "cristianarando.dev",
    "digital twin",
    "hybrid rag",
    "bge-m3",
    "astro",
    "strict csp",
    "workers ai",
    "satori og",
  ],
  fluenttube: [
    "fluentube",
    "british english",
    "inglés británico",
    "aprender inglés",
    "inglés",
    "diccionario",
    "ipa",
    "youtube",
    "video transcription",
    "transcripción",
    "dictado",
    "pronunciación",
    "Aussprache",
    "発音",
    "произношение",
    "tutor",
    "open source",
    "código abierto",
    "repository",
    "repositorio",
  ],
  "crowdsafe-physics": [
    "crowd simulation",
    "peatones",
    "multitudes",
    "movimiento",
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
    "reservas",
    "pedidos",
    "blueshift",
    "filialen",
    "склад",
    "在庫管理",
  ],
  "onelink-saas": [
    "onelink",
    "stripe",
    "suscripciones",
    "facturas",
    "estadísticas",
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
    "Google Calendar",
    "recordatorios",
    "reserva de citas",
    "exportar citas",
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

const englishSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });

function chunkText(
  text: string,
  maxChunk = 900,
  maxOverlap = 180,
  minChunk = 25,
): string[] {
  const sentences = [...englishSegmenter.segment(text)]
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

  const out: string[] = [];
  let current = "";
  let lastSentence = "";
  const flush = (chunk: string) => {
    const cleaned = chunk.trim();
    if (cleaned.length >= minChunk) out.push(cleaned);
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
  return out;
}

/**
 * Generates canonical passages from `SITE` (`src/config/site.ts`).
 * Keep raw `https://` URLs out of `text` (only in `links`) so replies cite handles/names without raw URLs.
 */
export function contactPassages(): Passage[] {
  const twitterUrl = `https://x.com/${SITE.social.twitter.replace(/^@/, "")}`;
  const linkedinHandle =
    SITE.social.linkedin.split("/").filter(Boolean).pop() ?? "cristianarando";
  const githubHandle =
    SITE.social.github.split("/").filter(Boolean).pop() ?? "cristianarando";

  return [
    {
      kind: "contact",
      id: "en:contact:contact-overview:all",
      entity: "contact-overview",
      locale: "en",
      title: "Contact & Social Links",
      section: "Contact",
      text: `My public contact channels and social profiles: LinkedIn handle ${linkedinHandle}, GitHub username ${githubHandle}, X/Twitter handle ${SITE.social.twitter}, public email ${SITE.email}, public links hub on cristianarando.dev, and downloadable PDF CV available in English, Spanish, German, Russian, and Japanese.`,
      aliases: [
        "contact",
        "contacto",
        "social",
        "social links",
        "redes sociales",
        "links",
        "enlaces",
        "profiles",
        "perfiles",
        "reach out",
        "contactar",
      ],
      links: {
        linkedin: SITE.social.linkedin,
        github: SITE.social.github,
        email: `mailto:${SITE.email}`,
        linksHub: SITE.links,
        cv: SITE.cv.en,
        twitter: twitterUrl,
      },
    },
    {
      kind: "contact",
      id: "en:contact:contact-linkedin:profile",
      entity: "contact-linkedin",
      locale: "en",
      title: "LinkedIn Profile",
      section: "LinkedIn",
      text: `My public LinkedIn profile is under the handle ${linkedinHandle}.`,
      aliases: [
        "linkedin",
        "linked in",
        "perfil de linkedin",
        "linkedin profile",
        "リンクトイン",
        "линкедин",
      ],
      links: { linkedin: SITE.social.linkedin },
    },
    {
      kind: "contact",
      id: "en:contact:contact-github:profile",
      entity: "contact-github",
      locale: "en",
      title: "GitHub Profile",
      section: "GitHub",
      text: `My public GitHub profile is under the username ${githubHandle}, hosting my open-source projects and repositories.`,
      aliases: [
        "github",
        "git hub",
        "perfil de github",
        "github profile",
        "repositorios",
        "repositories",
        "ギットハブ",
        "гитхаб",
      ],
      links: { github: SITE.social.github },
    },
    {
      kind: "contact",
      id: "en:contact:contact-email:address",
      entity: "contact-email",
      locale: "en",
      title: "Public Email",
      section: "Email",
      text: `My public contact email address is ${SITE.email}.`,
      aliases: [
        "email",
        "e-mail",
        "correo",
        "correo electronico",
        "mail",
        "gmail",
        "почта",
        "メール",
      ],
      links: { email: `mailto:${SITE.email}` },
    },
    {
      kind: "contact",
      id: "en:contact:contact-cv:resume",
      entity: "contact-cv",
      locale: "en",
      title: "Curriculum Vitae (CV)",
      section: "CV / Resume",
      text: "I publish a downloadable PDF CV (resume) on my portfolio in five languages: English, Spanish, German, Russian, and Japanese.",
      aliases: [
        "cv",
        "resume",
        "curriculum",
        "curriculum vitae",
        "hoja de vida",
        "lebenslauf",
        "резюме",
        "履歴書",
      ],
      links: { cv: SITE.cv.en },
    },
    {
      kind: "contact",
      id: "en:contact:contact-twitter:profile",
      entity: "contact-twitter",
      locale: "en",
      title: "X / Twitter & Links Hub",
      section: "Social & Links",
      text: `My public X/Twitter handle is ${SITE.social.twitter}, and my central links directory is hosted on my personal links subdomain.`,
      aliases: [
        "twitter",
        "x",
        SITE.social.twitter,
        "x.com",
        "links hub",
        "linktree",
        "ツイッター",
      ],
      links: { twitter: twitterUrl, linksHub: SITE.links },
    },
  ];
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Parses `src/data/digital-twin-profile.md` `##` sections into RAG passages,
 * supporting optional `<!-- href: ... -->` and `<!-- aliases: ... -->` directives.
 */
export function profilePassages(markdown: string): Passage[] {
  if (!markdown.trim()) return [];
  const out: Passage[] = [];

  for (const block of markdown.split(/(?=^##\s)/m)) {
    const headingMatch = block.match(/^##\s+([^\n]+)/);
    if (!headingMatch) continue;

    const heading = headingMatch[1].replace(/[*_`]/g, "").trim();
    if (!heading) continue;

    const rawBody = block.slice(headingMatch[0].length);
    const hrefMatch = rawBody.match(/<!--\s*href:\s*([^\s>]+)\s*-->/i);
    const rawHref = hrefMatch?.[1]?.trim();

    const aliasesMatch = rawBody.match(/<!--\s*aliases:\s*([\s\S]*?)\s*-->/i);
    const aliases = aliasesMatch
      ? aliasesMatch[1]
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

    const cleanProse = rawBody
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/!\[[^\]]*\]\([^\n)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^\n)]*\)/g, "$1")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleanProse) continue;

    const slug = slugify(heading) || `section-${out.length + 1}`;
    const entity = `profile-${slug}`;
    const href = rawHref ? `/en/${rawHref.replace(/^\/+/, "")}` : undefined;
    const chunks = chunkText(cleanProse);

    chunks.forEach((chunk, idx) => {
      out.push({
        kind: "profile",
        id: `en:profile:${slug}:${idx + 1}`,
        entity,
        locale: "en",
        title: heading,
        section: heading,
        text: chunk,
        ...(href ? { href } : {}),
        aliases,
      });
    });
  }

  return out;
}

export function canonicalCorpus(profileMarkdown?: string): Passage[] {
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
      id: `en:${kind}:${entity}:${key}`,
      kind,
      entity,
      locale: "en",
      title,
      section,
      text,
      href: `/en/${href}`,
      aliases,
      ...(links ? { links } : {}),
    });
  };

  for (const project of projectCatalog) {
    const { id, tech, category, github, date } = project;
    const live = "live" in project ? project.live : undefined;
    const { title, description } = projectsEn[id];
    const study = caseStudiesByLang.en[id];
    const href = `projects/${id}/`;
    const aliases = projectAliases[id] ?? [];
    const links: PassageLinks = { github, ...(live ? { live } : {}) };
    const availability = [
      `${englishSections.publishedPrefix}: ${date}.`,
      `${englishSections.openSourceYes}.`,
      live
        ? `${englishSections.liveDemoYes}.`
        : `${englishSections.liveDemoNo}.`,
    ].join(" ");

    add(
      "project",
      id,
      "overview",
      title,
      englishSections.overview,
      [description, study.problem, tech.join(", "), availability].join(" "),
      href,
      [
        id.replaceAll("-", " "),
        homeEn[`projects.${category}`],
        ...aliases,
        ...tech.filter((name) => name !== "Node.js"),
      ],
      links,
    );
    add(
      "project",
      id,
      "architecture",
      title,
      englishSections.architecture,
      study.architecture.join(" "),
      href,
      [englishSections.architecture],
      links,
    );
    add(
      "project",
      id,
      "tradeoffs",
      title,
      englishSections.tradeoffs,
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
        englishSections.features,
        fluenttubeByLang.en.features.join(" "),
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
    englishSections.projectCatalog,
    homeEn["projects.title"],
    newestFirstProjects
      .map(({ id, date }) => `${projectsEn[id].title} (${date})`)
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

  add(
    "experience",
    "experience-catalog",
    "list",
    homeEn["experience.title"],
    homeEn["experience.title"],
    experienceEn
      .map((item) =>
        [
          item.title,
          item.company,
          item.date,
          item.workMode,
          item.location,
          item.employment,
        ]
          .filter(Boolean)
          .join(" · "),
      )
      .join("; ") + ".",
    "#experience",
    [
      "work history",
      "professional background",
      "experiencia profesional",
      "berufserfahrung",
      "опыт работы",
      "職歴",
    ],
  );

  const roles = {
    qhanasoft: {
      entity: "qhanasoft",
      aliases: [
        "QhanaSoft",
        "implementación con clientes",
        "soporte",
        "fixed-term",
        "plazo fijo",
        "Kundenbetreuung",
        "導入支援",
        "внедрение",
      ],
    },
    "independent-systems-engineer": {
      entity: "independent-systems-engineer",
      aliases: [
        "freelance",
        "current role",
        "current job",
        "trabajo actual",
        "trabaja actualmente",
        "trabajas actualmente",
        "aktuelle Tätigkeit",
        "текущая работа",
        "現在の仕事",
        "independiente",
        "pymes",
        "automatización de flujos",
        "SMEs",
        "freiberuflich",
        "Freiberufler",
        "фриланс",
        "фрилансе",
        "フリーランス",
      ],
    },
    "dtic-fullstack-intern": {
      entity: "dtic",
      aliases: [
        "DTIC",
        "UMSS",
        "MERCOSUR",
        "internship",
        "pasantía",
        "Praktikum",
        "стажировка",
        "стажировке",
        "стажировку",
        "インターンシップ",
      ],
    },
  } satisfies Record<
    (typeof experienceEn)[number]["id"],
    { entity: string; aliases: string[] }
  >;
  for (const item of experienceEn) {
    const role = roles[item.id];
    add(
      "experience",
      role.entity,
      "role",
      `${item.company} · ${item.title}`,
      homeEn["experience.title"],
      [
        item.company,
        item.title,
        item.date,
        item.workMode,
        item.location,
        item.employment,
        item.description,
        ...item.responsibilities,
        item.tags.join(", "),
      ]
        .filter(Boolean)
        .join(" · "),
      `#experience-${item.id}`,
      role.aliases,
    );
  }

  const skillAliases: Record<string, string[]> = {
    languages: [
      "programming languages",
      "lenguajes de programación",
      "Programmiersprachen",
      "языки программирования",
      "プログラミング言語",
    ],
    backend: ["backend", "バックエンド", "бэкенд", "бэкенда", "бэкенде"],
    databases: [
      "database",
      "bases de datos",
      "Datenbanken",
      "базы данных",
      "базами данных",
      "データベース",
    ],
    security: [
      "seguridad",
      "Sicherheit",
      "безопасность",
      "безопасности",
      "セキュリティ",
    ],
    ai: ["IA aplicada", "Angewandte KI", "прикладной ИИ", "AI活用"],
  };
  add(
    "skill",
    "skill-catalog",
    "list",
    homeEn["skills.title"],
    homeEn["skills.title"],
    skillsEn.map((item) => item.name).join("; ") + ".",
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
  for (const item of skillsEn) {
    add(
      "skill",
      `skill-${item.id}`,
      "list",
      item.name,
      homeEn["skills.title"],
      item.items.join(", ") + ".",
      `#skills-${item.id}`,
      [...item.items, ...(skillAliases[item.id] ?? [])],
    );
  }

  for (const item of educationEn) {
    add(
      "education",
      item.id,
      "program",
      item.title,
      homeEn["education.tabAcademic"],
      [
        item.title,
        item.institution,
        item.date,
        item.location,
        item.gpa ? `${homeEn["education.gpa"]}: ${item.gpa}` : "",
        item.description,
      ]
        .filter(Boolean)
        .join(" · "),
      `#academic-${item.id}`,
      [
        item.institution,
        homeEn["education.tabAcademic"],
        homeEn["education.title"],
        "academic background",
        "formación académica",
        "estudios",
        "estudió",
        ...(item.id === "cambridge"
          ? ["Cambridge", "ケンブリッジ", "Кембридж", "Кембриджском"]
          : [
              "university",
              "universitarios",
              "universidad",
              "UMSS",
              "Universität",
              "大学",
              "университет",
            ]),
        ...(item.id === "umss-lic" ? ["licenciatura"] : []),
        "akademischer hintergrund",
        "образование",
        "学歴",
      ],
    );
  }

  add(
    "credential",
    "credential-catalog",
    "list",
    homeEn["education.tabCerts"],
    homeEn["education.tabCerts"],
    certificationsEn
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
  for (const category of certificationsEn) {
    add(
      "credential",
      `credentials-${category.id}`,
      "list",
      category.name,
      homeEn["education.tabCerts"],
      category.items.map((item) => item.title).join("; ") + ".",
      `#credentials-${category.id}`,
      category.id === "ai"
        ? [
            "AI credentials",
            "certificaciones IA",
            "credenciales",
            "ia",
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
        homeEn["education.tabCerts"],
        [item.title, item.institution, item.date, item.description].join(" · "),
        `#credential-${item.id}`,
        [
          item.institution,
          category.name,
          ...(item.id === "efset-b2" ? ["EF SET", "EFSET"] : []),
        ],
      );
    }
  }

  for (const item of languagesEn) {
    add(
      "language",
      `language-${item.id}`,
      "level",
      item.name,
      homeEn["education.tabLanguages"],
      `${item.name}: ${item.description}.`,
      `#language-${item.id}`,
      [
        "spoken languages",
        "idiomas",
        "Sprachkenntnisse",
        "разговорные языки",
        "話せる言語",
        ...(item.id === "en"
          ? [
              "B2",
              "C1",
              "English",
              "inglés",
              "inglés B2",
              "Englisch",
              "английский",
              "英語",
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
            ]),
      ],
    );
  }

  add(
    "about",
    "about",
    "profile",
    homeEn["home.name"],
    homeEn["about.title"],
    [
      homeEn["home.subtitle"],
      homeEn["home.tagline"],
      homeEn["about.p1"],
      homeEn["about.p2"],
      homeEn["about.p3"],
      homeEn["about.location"],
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

  for (const group of usesEn) {
    add(
      "uses",
      `uses-${group.id}`,
      "list",
      group.name,
      homeEn["uses.title"],
      group.items.map((item) => `${item.name}: ${item.description}`).join(" "),
      "uses/",
      [
        ...group.items.map((item) => item.name),
        ...(group.id === "hardware"
          ? ["laptop", "portatil", "computadora", "hardware", "setup"]
          : []),
      ],
    );
  }

  result.push(...contactPassages());
  if (profileMarkdown) {
    result.push(...profilePassages(profileMarkdown));
  }

  return result;
}

export function corpusFor(
  _locale: Locale = "en",
  profileMarkdown?: string,
): Passage[] {
  return canonicalCorpus(profileMarkdown);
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

/** Plain prose with sentence-window chunking and overlap; retains editorial blockquotes without `>` markers. */
function articleSections(body: string) {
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
      mark.trim() ? englishSections.readPrefix : englishSections.plannedPrefix,
    );

  let section: string = englishSections.articleText;
  const rows: { section: string; text: string }[] = [];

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

    for (const chunk of chunkText(text)) {
      rows.push({ section, text: chunk });
    }
  }
  return rows;
}

function bookshelfPassages(
  posts: readonly Article[],
  endOfDay: Date,
): Passage[] {
  const shelf = posts.find(
    (p) =>
      !p.draft &&
      p.lang === "en" &&
      p.date <= endOfDay &&
      p.slug === "my-bookshelf",
  );
  if (!shelf?.body) return [];
  const notable = posts.find(
    (p) =>
      !p.draft &&
      p.lang === "en" &&
      p.date <= endOfDay &&
      p.slug === "my-most-notable-reads",
  );
  const books = parseBooks(shelf.body, notable?.body ?? "");
  if (!books.length) return [];

  const href = "/en/bookshelf/";
  const readCount = books.filter((b) => b.status === "read").length;
  const plannedCount = books.length - readCount;
  const byTheme = new Map<string, typeof books>();
  for (const book of books) {
    const theme = book.theme || featuresEn.bookshelf;
    const list = byTheme.get(theme) ?? [];
    list.push(book);
    byTheme.set(theme, list);
  }

  const out: Passage[] = [
    {
      kind: "book",
      id: "en:book:bookshelf:summary",
      entity: "bookshelf",
      locale: "en",
      title: featuresEn.bookshelf,
      section: featuresEn.bookshelf,
      text: `${featuresEn.bookshelfDescription} ${featuresEn.read}: ${readCount}; ${featuresEn.planned}: ${plannedCount}.`,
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
    const cleanSlug = slugify(theme);
    const entity = `bookshelf-${cleanSlug || `topic-${themeIndex}`}`;
    const summaryText = list
      .map((book) => {
        const statusLabel =
          book.status === "read" ? featuresEn.read : featuresEn.planned;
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
        id: `en:book:${entity}:${idx + 1}`,
        entity,
        locale: "en",
        title: `${featuresEn.bookshelf} · ${theme}`,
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
  localeOrNow: Locale | Date = new Date(),
  maybeNow?: Date,
): Passage[] {
  const now =
    localeOrNow instanceof Date ? localeOrNow : (maybeNow ?? new Date());
  const endOfDay = new Date(now);
  endOfDay.setUTCHours(23, 59, 59, 999);

  const articleList = posts
    .filter((p) => !p.draft && p.lang === "en" && p.date <= endOfDay)
    .flatMap((p) => {
      const base = {
        kind: "article" as const,
        entity: `article-${p.slug}`,
        locale: "en" as const,
        title: p.title,
        href: `/en/blog/${p.slug}/`,
        aliases: [
          ...p.tags,
          ...(p.category ? [p.category] : []),
          ...(p.slug === "notes-from-underground"
            ? ["memorias del subsuelo", "dostoievski", "dostoevsky"]
            : []),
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
          id: `en:article:${p.slug}:summary`,
          section: englishSections.article,
          text: `${p.title}. ${p.description}`,
        },
        ...articleSections(p.body ?? "").map((part, i) => ({
          ...base,
          ...part,
          id: `en:article:${p.slug}:body-${i + 1}`,
        })),
        ...(p.faq ?? []).map(({ question, answer }, i) => ({
          ...base,
          id: `en:article:${p.slug}:faq-${i + 1}`,
          section: question,
          text: `${question} ${answer}`,
        })),
      ];
    });

  return [...articleList, ...bookshelfPassages(posts, endOfDay)];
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
