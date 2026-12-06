import { SITE } from "../../config/site.ts";
import type { ProjectId } from "../../data/projects.ts";
import { projectCopy as projectsDe } from "../../i18n/locales/de/projects.ts";
import { projectCopy as projectsEs } from "../../i18n/locales/es/projects.ts";
import { projectCopy as projectsJa } from "../../i18n/locales/ja/projects.ts";
import { projectCopy as projectsRu } from "../../i18n/locales/ru/projects.ts";
import type { Locale } from "./corpus.ts";
import type { Evidence } from "./service.ts";

type NonEnLocale = Exclude<Locale, "en">;

const projectCopyByLocale: Record<
  NonEnLocale,
  Record<ProjectId, { title: string }>
> = {
  es: projectsEs,
  de: projectsDe,
  ru: projectsRu,
  ja: projectsJa,
};

const entityTitleMap: Record<NonEnLocale, Record<string, string>> = {
  es: {
    about: "Cristian Arando",
    "project-catalog": "Catálogo de proyectos",
    "experience-catalog": "Experiencia",
    dtic: "Pasante de Ingeniería Full Stack",
    "independent-systems-engineer":
      "Ingeniero de Software y Sistemas Independiente",
    "skill-catalog": "Habilidades",
    "skill-languages": "Lenguajes",
    "skill-frontend": "Frontend",
    "skill-backend": "Backend",
    "skill-databases": "Bases de Datos",
    "skill-devops": "DevOps y Herramientas",
    "skill-security": "Seguridad",
    "skill-ai": "IA y Sistemas Agénticos",
    "skill-soft-skills": "Habilidades Blandas",
    "umss-lic": "Licenciatura en Ingeniería de Sistemas",
    "umss-dip": "Diplomado en Seguridad de Tecnologías e Información",
    cambridge: "Estudiante en Cambridge English Centre",
    "credential-catalog": "Certificaciones",
    "credentials-ai": "Inteligencia Artificial",
    "credentials-fullstack": "Desarrollo Full Stack",
    "credentials-web-security": "Seguridad Web",
    "credentials-software-foundations": "Fundamentos de Software",
    "credentials-networks": "Redes",
    "credentials-leadership-entrepreneurship": "Liderazgo y Emprendimiento",
    "credentials-academic-distinctions": "Distinciones Académicas",
    "credentials-linguistics": "Lingüística",
    "credentials-methodologies": "Metodologías",
    "language-es": "Español",
    "language-en": "Inglés",
    "uses-hardware": "Hardware y Estación de Trabajo",
    "uses-software": "Software y Herramientas",
    "uses-office": "Mobiliario y Entorno",
    bookshelf: "Biblioteca",
    "contact-overview": "Contacto y Redes",
    "contact-linkedin": "Perfil de LinkedIn",
    "contact-github": "Perfil de GitHub",
    "contact-email": "Correo Público",
    "contact-cv": "Currículum Vitae (CV)",
    "contact-twitter": "X / Twitter y Enlaces",
    "profile-favourite-author-impactful-books": "Biblioteca",
  },
  de: {
    about: "Cristian Arando",
    "project-catalog": "Projektkatalog",
    "experience-catalog": "Erfahrung",
    dtic: "Praktikant Full Stack Engineering",
    "independent-systems-engineer":
      "Selbstständiger Software- & Systemingenieur",
    "skill-catalog": "Fähigkeiten",
    "skill-languages": "Sprachen",
    "skill-frontend": "Frontend",
    "skill-backend": "Backend",
    "skill-databases": "Datenbanken",
    "skill-devops": "DevOps & Tools",
    "skill-security": "Sicherheit",
    "skill-ai": "KI & Agentensysteme",
    "skill-soft-skills": "Soft Skills",
    "umss-lic": "Bachelor of Science in Systemtechnik",
    "umss-dip": "Diplom in Informations- und Technologiesicherheit",
    cambridge: "Schüler am Cambridge English Centre",
    "credential-catalog": "Zertifikate",
    "credentials-ai": "Künstliche Intelligenz",
    "credentials-fullstack": "Full Stack Entwicklung",
    "credentials-web-security": "Web-Sicherheit",
    "credentials-software-foundations": "Software-Grundlagen",
    "credentials-networks": "Netzwerke",
    "credentials-leadership-entrepreneurship": "Führung & Unternehmertum",
    "credentials-academic-distinctions": "Akademische Auszeichnungen",
    "credentials-linguistics": "Linguistik",
    "credentials-methodologies": "Methoden",
    "language-es": "Spanisch",
    "language-en": "Englisch",
    "uses-hardware": "Hardware & Arbeitsbereich",
    "uses-software": "Software & Tools",
    "uses-office": "Büroausstattung",
    bookshelf: "Bücherregal",
    "contact-overview": "Kontakt & Profile",
    "contact-linkedin": "LinkedIn-Profil",
    "contact-github": "GitHub-Profil",
    "contact-email": "Öffentliche E-Mail",
    "contact-cv": "Lebenslauf (CV)",
    "contact-twitter": "X / Twitter & Links",
    "profile-favourite-author-impactful-books": "Bücherregal",
  },
  ru: {
    about: "Кристиан Арандо",
    "project-catalog": "Каталог проектов",
    "experience-catalog": "Опыт работы",
    dtic: "Стажер-инженер Full Stack",
    "independent-systems-engineer":
      "Независимый инженер программного обеспечения и систем",
    "skill-catalog": "Навыки",
    "skill-languages": "Языки",
    "skill-frontend": "Фронтенд",
    "skill-backend": "Бэкенд",
    "skill-databases": "Базы данных",
    "skill-devops": "DevOps и инструменты",
    "skill-security": "Безопасность",
    "skill-ai": "ИИ и агентные системы",
    "skill-soft-skills": "Гибкие навыки",
    "umss-lic": "Бакалавр наук в области системной инженерии",
    "umss-dip":
      "Диплом в области информационной и технологической безопасности",
    cambridge: "Студент Кембриджского английского центра",
    "credential-catalog": "Сертификаты",
    "credentials-ai": "Искусственный интеллект",
    "credentials-fullstack": "Фулстек-разработка",
    "credentials-web-security": "Веб-безопасность",
    "credentials-software-foundations": "Основы разработки ПО",
    "credentials-networks": "Сети",
    "credentials-leadership-entrepreneurship":
      "Лидерство и предпринимательство",
    "credentials-academic-distinctions": "Академические отличия",
    "credentials-linguistics": "Лингвистика",
    "credentials-methodologies": "Методологии",
    "language-es": "Испанский",
    "language-en": "Английский",
    "uses-hardware": "Оборудование и рабочее место",
    "uses-software": "Программное обеспечение и инструменты",
    "uses-office": "Офисное окружение",
    bookshelf: "Книжная полка",
    "contact-overview": "Контакты и ссылки",
    "contact-linkedin": "Профиль LinkedIn",
    "contact-github": "Профиль GitHub",
    "contact-email": "Публичная почта",
    "contact-cv": "Резюме (CV)",
    "contact-twitter": "X / Twitter и ссылки",
    "profile-favourite-author-impactful-books": "Книжная полка",
  },
  ja: {
    about: "クリスティアン・アランド",
    "project-catalog": "プロジェクト一覧",
    "experience-catalog": "職歴",
    dtic: "フルスタックエンジニアリングインターン",
    "independent-systems-engineer": "独立系ソフトウェア＆システムエンジニア",
    "skill-catalog": "スキル",
    "skill-languages": "開発言語",
    "skill-frontend": "フロントエンド",
    "skill-backend": "バックエンド",
    "skill-databases": "データベース",
    "skill-devops": "DevOps・ツール",
    "skill-security": "セキュリティ",
    "skill-ai": "AI・エージェントシステム",
    "skill-soft-skills": "ソフトスキル",
    "umss-lic": "システム工学学士",
    "umss-dip": "情報・技術セキュリティのディプロマ",
    cambridge: "ケンブリッジ・イングリッシュ・センターの学生",
    "credential-catalog": "資格",
    "credentials-ai": "人工知能",
    "credentials-fullstack": "フルスタック開発",
    "credentials-web-security": "Webセキュリティ",
    "credentials-software-foundations": "ソフトウェア基礎",
    "credentials-networks": "ネットワーク",
    "credentials-leadership-entrepreneurship": "リーダーシップ・起業",
    "credentials-academic-distinctions": "学術的表彰",
    "credentials-linguistics": "語学",
    "credentials-methodologies": "開発手法",
    "language-es": "スペイン語",
    "language-en": "英語",
    "uses-hardware": "ハードウェア & ワークスペース",
    "uses-software": "ソフトウェア & ツール",
    "uses-office": "オフィス環境",
    bookshelf: "本棚",
    "contact-overview": "連絡先・リンク",
    "contact-linkedin": "LinkedInプロフィール",
    "contact-github": "GitHubプロフィール",
    "contact-email": "公開メールアドレス",
    "contact-cv": "履歴書 (CV)",
    "contact-twitter": "X / Twitter・リンク集",
    "profile-favourite-author-impactful-books": "本棚",
  },
};

export function buildArticleTitleMap(
  posts: readonly {
    slug: string;
    lang: string;
    title: string;
    draft: boolean;
  }[],
): Map<string, Partial<Record<Locale, string>>> {
  const map = new Map<string, Partial<Record<Locale, string>>>();
  for (const post of posts) {
    if (post.draft) continue;
    const entry = map.get(post.slug) ?? {};
    if (
      post.lang === "en" ||
      post.lang === "es" ||
      post.lang === "de" ||
      post.lang === "ru" ||
      post.lang === "ja"
    ) {
      entry[post.lang] = post.title;
      map.set(post.slug, entry);
    }
  }
  return map;
}

function localizedTitle(
  entity: string,
  fallbackTitle: string,
  locale: Locale,
  articleTitles?: ReadonlyMap<string, Partial<Record<Locale, string>>>,
): string {
  if (locale === "en") {
    if (entity === "profile-favourite-author-impactful-books") {
      return "Bookshelf";
    }
    return fallbackTitle;
  }
  if (entity.startsWith("article-")) {
    const slug = entity.slice("article-".length);
    return articleTitles?.get(slug)?.[locale] ?? fallbackTitle;
  }
  const projectMap = projectCopyByLocale[locale];
  if (entity in projectMap) {
    return projectMap[entity as ProjectId].title;
  }
  const localized = entityTitleMap[locale][entity];
  if (localized) return localized;
  if (entity.startsWith("bookshelf-")) {
    return entityTitleMap[locale].bookshelf;
  }
  return fallbackTitle;
}

export function localizeEvidence(
  evidence: Evidence,
  locale: Locale,
  articleTitles?: ReadonlyMap<string, Partial<Record<Locale, string>>>,
): Evidence {
  const href =
    evidence.href && evidence.href.startsWith("/en/")
      ? `/${locale}/${evidence.href.slice(4)}`
      : evidence.href;

  const links = evidence.links
    ? {
        ...evidence.links,
        ...(evidence.links.cv ? { cv: SITE.cv[locale] ?? SITE.cv.en } : {}),
      }
    : undefined;

  const title = localizedTitle(
    evidence.entity,
    evidence.title,
    locale,
    articleTitles,
  );

  return {
    ...evidence,
    title,
    ...(href ? { href } : {}),
    ...(links ? { links } : {}),
  };
}
