import { SITE } from "../config/site.ts";
import { projectCatalog, type ProjectId } from "../data/projects.ts";
import { projectCopy as projectsEn } from "../i18n/locales/en/projects.ts";
import { caseStudiesByLang } from "../data/case-studies.ts";
import { getAllProjectTelemetry } from "../data/project-telemetry.ts";
import { experience as experienceEn } from "../i18n/locales/en/experience.ts";
import { skills as skillsEn } from "../i18n/locales/en/skills.ts";
import { education as educationEn } from "../i18n/locales/en/education.ts";
import { languages as languagesEn } from "../i18n/locales/en/languages.ts";
import { home as homeEn } from "../i18n/locales/en/home.ts";
import { usesBlueprint as usesEn } from "../i18n/locales/en/uses.ts";
import { locales } from "../i18n/ui.ts";

export interface LlmsArticle {
  slug: string;
  title: string;
  description: string;
  date: Date;
  updatedDate?: Date;
  tags: readonly string[];
  category?: string;
}

const FORBIDDEN_SECRET_PATTERN = /monolith|quasar alpha|1:4:9|\b2001\b/i;

export function assertNoSecretLeak(content: string): void {
  const match = content.match(FORBIDDEN_SECRET_PATTERN);
  if (match) {
    throw new Error(
      `Machine-readable portfolio output must not contain hidden Easter-egg token: ${match[0]}`,
    );
  }
}

function sortedProjects() {
  return [...projectCatalog].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || Number(b.featured) - Number(a.featured),
  );
}

function sortedPosts(posts: readonly LlmsArticle[]) {
  return [...posts].sort((a, b) => b.date.getTime() - a.date.getTime());
}

function stripHtmlComments(markdown: string): string {
  return markdown.replace(/<!--[\s\S]*?-->/g, "").trim();
}

export function buildLlmsTxt(posts: readonly LlmsArticle[]): string {
  const orderedProjects = sortedProjects();
  const orderedPosts = sortedPosts(posts);
  const origin = SITE.url;

  const lines: string[] = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.name} is a ${SITE.jobTitle} based in ${homeEn["about.location"]}. He builds software to test ideas about how people move, how systems fail and how we learn.`,
    "",
    "Cristian often starts by asking what could go wrong. What if a crowd converges on one exit? What if two people book the last appointment at once? He explores the first question with a physics simulation and the second with a concurrency test.",
    "",
    "He also builds tools for his own learning. FluentTube lets him practise English with videos he chooses. In his Kerr simulation, he can follow the path of light around a rotating black hole. He writes about the ideas he is still working through, from software failures to the books on his shelf.",
    "",
    `[From the About page](${origin}/en/#about)`,
    "",
    `> ${homeEn["about.p3"]}`,
    "",
    "## Where to start",
    "",
    `- [CrowdSafe](${origin}/en/projects/crowdsafe-physics/) — How does the layout of a room affect an evacuation?`,
    `- [Strategic Pessimism](${origin}/en/blog/strategic-pessimism/) — How can one failure be kept from taking down an entire service?`,
    `- [FluentTube](${origin}/en/projects/fluenttube/) — How can you practise pronunciation with a video you already enjoy?`,
    `- [Kerr Spacetime Workstation](${origin}/en/projects/kerr-spacetime-workstation/) — What happens to light near a rotating black hole?`,
    `- [My Bookshelf](${origin}/en/blog/my-bookshelf/) — The books Cristian reads and returns to.`,
    "",
    "## Profile and references",
    "",
    `- Canonical URL: ${origin}/en/`,
    `- Languages: ${locales.map((l) => `/${l}/`).join(", ")}`,
    `- Full Engineering Dossier: ${origin}/llms-full.txt`,
    `- Structured JSON Snapshot: ${origin}/portfolio.json`,
    `- Links Hub: ${SITE.links}`,
    `- GitHub: ${SITE.social.github}`,
    `- LinkedIn: ${SITE.social.linkedin}`,
    "",
    "## Core Sections",
    "",
    `- [Home and Overview](${origin}/en/)`,
    `- [Project Case Studies (${orderedProjects.length})](${origin}/en/projects/)`,
    `- [Technical Essays (${orderedPosts.length})](${origin}/en/blog/)`,
    `- [Reading Paths](${origin}/en/series/)`,
    `- [Bookshelf Archive](${origin}/en/bookshelf/)`,
    `- [Workstation Telemetry (/uses/)](${origin}/en/uses/)`,
    `- [RSS Feed](${origin}/rss.xml)`,
    `- [Sitemap Index](${origin}/sitemap-index.xml)`,
    "",
    "## Engineering Case Studies",
    "",
    ...orderedProjects.map((project) => {
      const copy = projectsEn[project.id];
      const livePart =
        "live" in project && project.live ? ` · Live: ${project.live}` : "";
      return `- [${copy.title}](${origin}/en/projects/${project.id}/): ${copy.description} (Repo: ${project.github}${livePart})`;
    }),
    "",
    "## Technical Essays",
    "",
    ...orderedPosts.map(
      (post) =>
        `- [${post.title}](${origin}/en/blog/${post.slug}/): ${post.description}`,
    ),
    "",
    "## Extended Knowledge Artifacts",
    "",
    `- [Complete Markdown Dossier (llms-full.txt)](${origin}/llms-full.txt): Full case studies, system telemetry, architectural trade-offs, ADR-001, experience, and skills.`,
    `- [Portfolio JSON Schema v1.0 (portfolio.json)](${origin}/portfolio.json): Typed structured catalog for scripts, CLI utilities, and RAG consumers.`,
  ];

  const output = lines.join("\n").trimEnd() + "\n";
  assertNoSecretLeak(output);
  return output;
}

export function buildLlmsFullTxt(
  posts: readonly LlmsArticle[],
  profileMarkdown: string,
  adrMarkdown: string,
): string {
  const origin = SITE.url;
  const orderedProjects = sortedProjects();
  const orderedPosts = sortedPosts(posts);
  const telemetry = getAllProjectTelemetry("en");

  const sections: string[] = [
    `# ${SITE.title} — Complete Engineering Dossier`,
    "",
    `> ${SITE.description}`,
    "",
    `- Website: ${origin}/en/`,
    `- Contact Email: ${SITE.email}`,
    `- GitHub: ${SITE.social.github}`,
    `- LinkedIn: ${SITE.social.linkedin}`,
    `- X / Twitter: https://x.com/${SITE.social.twitter.replace(/^@/, "")}`,
    `- Links Hub: ${SITE.links}`,
    `- JSON Snapshot: ${origin}/portfolio.json`,
    "",
    "---",
    "",
    "## About and Engineering Philosophy",
    "",
    homeEn["about.p1"],
    "",
    homeEn["about.p2"],
    "",
    homeEn["about.p3"],
    "",
    `- Location: ${homeEn["about.location"]}`,
    "",
    "---",
    "",
    "## Technical Skills",
    "",
    ...skillsEn.map(
      (group) =>
        `- **${group.name}**: ${group.items.join(", ")} — ${group.description}`,
    ),
    "",
    "---",
    "",
    "## Experience",
    "",
    ...experienceEn.flatMap((role) => [
      `### ${role.title} — ${role.company} (${role.date})`,
      "",
      [role.workMode, role.location, role.employment]
        .filter(Boolean)
        .join(" · "),
      "",
      role.description,
      "",
      ...role.responsibilities.map((item) => `- ${item}`),
      "",
      ...(role.tags.length ? [`Technologies: ${role.tags.join(", ")}`] : []),
      "",
    ]),
    "---",
    "",
    "## Education and Spoken Languages",
    "",
    ...educationEn.map(
      (item) =>
        `- **${item.title}** — ${item.institution} (${item.date}, ${item.location})${item.gpa ? ` · GPA: ${item.gpa}` : ""}: ${item.description}`,
    ),
    "",
    ...languagesEn.map(
      (lang) => `- Language: **${lang.name}** (${lang.description})`,
    ),
    "",
    "---",
    "",
    "## Workstation Blueprint (/uses/)",
    "",
    ...usesEn.rows.map((row) => `- **${row.label}**: ${row.value}`),
    "",
    "---",
    "",
    `## Engineering Case Studies (${orderedProjects.length})`,
    "",
    ...orderedProjects.flatMap((project) => {
      const id: ProjectId = project.id;
      const copy = projectsEn[id];
      const study = caseStudiesByLang.en[id];
      const tel = telemetry[id];
      const liveUrl = "live" in project ? project.live : undefined;
      return [
        `### ${copy.title}`,
        "",
        `- Case Study URL: ${origin}/en/projects/${id}/`,
        `- Repository: ${project.github}`,
        ...(liveUrl ? [`- Live Demo: ${liveUrl}`] : []),
        `- Category: ${project.category} · Published: ${project.date}`,
        `- Stack: ${project.tech.join(", ")}`,
        "",
        copy.description,
        "",
        `**Problem:** ${study.problem}`,
        "",
        "**Architecture Walkthrough:**",
        ...study.architecture.map((step, i) => `${i + 1}. ${step}`),
        "",
        "**Telemetry & Axes:**",
        ...tel.metrics.map((m) => `- ${m.label}: ${m.value} (${m.detail})`),
        `- Persistence: ${tel.axes.persistence}`,
        `- Concurrency: ${tel.axes.concurrency}`,
        `- Real-Time: ${tel.axes.realtime}`,
        `- Security: ${tel.axes.security}`,
        `- Footprint: ${tel.axes.footprint}`,
        "",
        `**Trade-offs:** ${study.tradeoff}`,
        "",
        `**Engineering Takeaway:** ${study.lesson}`,
        "",
      ];
    }),
    "---",
    "",
    `## Published Essays (${orderedPosts.length})`,
    "",
    ...orderedPosts.flatMap((post) => [
      `### ${post.title}`,
      "",
      `- URL: ${origin}/en/blog/${post.slug}/`,
      `- Date: ${post.date.toISOString().split("T")[0]}${post.category ? ` · Category: ${post.category}` : ""}`,
      `- Tags: ${post.tags.join(", ")}`,
      "",
      post.description,
      "",
    ]),
  ];

  const cleanProfile = stripHtmlComments(profileMarkdown);
  if (cleanProfile) {
    sections.push("---", "", cleanProfile, "");
  }

  const cleanAdr = adrMarkdown.trim();
  if (cleanAdr) {
    sections.push("---", "", cleanAdr, "");
  }

  const output = sections.join("\n").trimEnd() + "\n";
  assertNoSecretLeak(output);
  return output;
}

export function buildPortfolioJson(posts: readonly LlmsArticle[]) {
  const origin = SITE.url;
  const telemetry = getAllProjectTelemetry("en");
  const orderedProjects = sortedProjects();
  const orderedPosts = sortedPosts(posts);

  const snapshot = {
    schemaVersion: "1.0",
    author: {
      name: SITE.name,
      jobTitle: SITE.jobTitle,
      location: homeEn["about.location"],
      email: SITE.email,
      bio: [homeEn["about.p1"], homeEn["about.p2"], homeEn["about.p3"]],
      social: {
        github: SITE.social.github,
        linkedin: SITE.social.linkedin,
        twitter: `https://x.com/${SITE.social.twitter.replace(/^@/, "")}`,
        linksHub: SITE.links,
      },
      cv: Object.fromEntries(
        Object.entries(SITE.cv).map(([locale, path]) => [
          locale,
          `${origin}${path}`,
        ]),
      ),
    },
    site: {
      url: origin,
      defaultLocale: "en",
      locales,
      // Match the catalog-based counter on the About cards.
      deployedSystemsCount: projectCatalog.length,
      projectCount: projectCatalog.length,
    },
    endpoints: {
      llmsTxt: `${origin}/llms.txt`,
      llmsFullTxt: `${origin}/llms-full.txt`,
      portfolioJson: `${origin}/portfolio.json`,
      searchIndex: `${origin}/search-index.json`,
      rss: `${origin}/rss.xml`,
      sitemap: `${origin}/sitemap-index.xml`,
    },
    workstation: usesEn.rows,
    skills: skillsEn.map(({ id, name, description, items }) => ({
      id,
      name,
      description,
      items,
    })),
    experience: experienceEn,
    education: educationEn.map(
      ({ id, title, institution, date, location, gpa, description }) => ({
        id,
        title,
        institution,
        date,
        location,
        ...(gpa ? { gpa } : {}),
        description,
      }),
    ),
    languages: languagesEn.map(({ id, name, description, fluency }) => ({
      id,
      name,
      description,
      fluency,
    })),
    projects: orderedProjects.map((project) => {
      const id = project.id;
      const copy = projectsEn[id];
      const study = caseStudiesByLang.en[id];
      const tel = telemetry[id];
      const liveUrl = "live" in project ? project.live : undefined;
      return {
        id,
        title: copy.title,
        description: copy.description,
        category: project.category,
        featured: project.featured,
        date: project.date,
        url: `${origin}/en/projects/${id}/`,
        github: project.github,
        ...(liveUrl ? { live: liveUrl } : {}),
        tech: [...project.tech],
        telemetry: tel.metrics,
        axes: tel.axes,
        caseStudy: study,
      };
    }),
    articles: orderedPosts.map((post) => ({
      slug: post.slug,
      title: post.title,
      description: post.description,
      date: post.date.toISOString().split("T")[0],
      ...(post.updatedDate
        ? { updatedDate: post.updatedDate.toISOString().split("T")[0] }
        : {}),
      category: post.category ?? null,
      tags: [...post.tags],
      url: `${origin}/en/blog/${post.slug}/`,
    })),
  };

  assertNoSecretLeak(JSON.stringify(snapshot));
  return snapshot;
}
