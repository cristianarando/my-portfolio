<div align="center">

# 🌐 cristianarando.dev

**Personal portfolio, blog & digital identity — built with Astro, Tailwind CSS & daisyUI.**

[![Live Site](https://img.shields.io/badge/🌍_Live-cristianarando.dev-000?style=for-the-badge)](https://cristianarando.dev)
[![Astro](https://img.shields.io/badge/Astro-7.4-BC52EE?style=for-the-badge&logo=astro&logoColor=white)](https://astro.build)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![daisyUI](https://img.shields.io/badge/daisyUI-5.7-5A0EF8?style=for-the-badge&logo=daisyui&logoColor=white)](https://daisyui.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![CI](https://img.shields.io/github/actions/workflow/status/cristianarando/my-portfolio/ci.yml?branch=main&style=for-the-badge&label=CI&logo=githubactions&logoColor=white)](https://github.com/cristianarando/my-portfolio/actions)
[![License](https://img.shields.io/badge/License-CPAL--1.0-22c55e?style=for-the-badge)](./LICENSE)

<br>

<a href="https://cristianarando.dev">
  <img src="https://github.com/user-attachments/assets/2b037343-1fc8-483d-88df-1adf31ab701e" alt="cristianarando.dev — Portfolio Preview" width="100%" style="border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,0.3);" />
</a>

<br>
<img width="450" alt="image" src="https://github.com/user-attachments/assets/90a83a2b-e68a-4557-92e6-d448fc702992" />
<img width="450" alt="{35EB9D44-0901-4A45-9045-E3B2222C86FD}" src="https://github.com/user-attachments/assets/c724957a-9161-4565-8f6f-ee4f0ed10411" />
<br>

[Test link](https://pagespeed.web.dev/analysis/https-cristianarando-dev/2z6eo1odfv?hl=en&form_factor=mobile/)

[Features](#-features) · [Tech Stack](#-tech-stack) · [Design System](DESIGN.md) · [Getting Started](#-getting-started) · [Project Structure](#-project-structure) · [Deployment](#-deployment) · [Contributing](#-contributing)

</div>

---

## ✨ Features

### 🏠 Portfolio & Personal Brand

- **Hero Section** — Cosmic-themed landing with an interactive SVG orbit, five labeled Lagrange points, a particle star field, shooting stars, and a mouse-tracking nebula spotlight
- **[The Quiet North](./docs/the-quiet-north.md)** — A desktop horror game hidden in Quasar β. It loads the 3D world on request, plays in English and returns to the visitor’s chosen portfolio language.
- **About Section** — Professional bio with animated metrics for deployed systems, analytical focus and strategic thinking
- **Experience Timeline** — Interactive DaisyUI timeline with responsibilities, tech stacks, and company links
- **Projects Gallery** — Filterable project cards with category filtering (Frontend/Backend/Fullstack), search, sorting, pagination, and grid/list toggle
- **Skills Matrix** — Technology categories with scroll tracking and an interactive graph of skills and related projects
- **Education Hub** — Tabbed interface with Academic Background, Certifications (category selector), and Language Proficiency sections
- **Uses Page** — Dedicated `/uses` page redesigned as an ultra-minimalist Fastfetch system telemetry blueprint across all 5 languages
- **Machine-Readable Discovery** — Build-time static `/llms.txt`, `/llms-full.txt`, `/portfolio.json`, and `/.well-known/security.txt` endpoints

### 📝 Blog Engine

- **MDX Content** — Full MDX support with syntax highlighting, rich media, and custom components
- **Table of Contents** — A shared sidebar tracks the active heading in blog posts and project case studies. The reader toolbar opens the contents dialog on mobile.
- **Featured Posts** — Carousel with autoplay, manual arrows, and swipe support on the homepage
- **Blog Manager** — Full-page blog index with real-time search, tag filtering, date range filtering (including custom date picker), sort options, and pagination
- **Comments** — [Giscus](https://giscus.app/) integration (GitHub Discussions) with automatic theme synchronization and View Transitions support
- **Reading Time** — Estimated reading time calculated from word count
- **Post Navigation** — Previous/Next sibling post navigation at the bottom of each article
- **RSS Feed** — Per-language RSS feeds with autodiscovery meta tags

### Reader & Discovery Features

- Adjustable article typography, reading width, and focus mode with local preferences
- Saved articles, section-aware reading restoration, and completion tracking
- Site-wide full-text search with localized results and skill evidence links
- All 11 project architectural case studies, architectural trade-off comparator, ordered reading paths, and a searchable bookshelf derived from existing articles
- An interactive request journey inside the framework comparison article
- Passage links and visible article revision notes

### 🌐 Internationalization (i18n)

- **5 Languages** — English 🇺🇸 · Español 🇪🇸 · Deutsch 🇩🇪 · Русский 🇷🇺 · 日本語 🇯🇵
- **Localized routing** with prefix-based URLs (`/en/`, `/es/`, `/de/`, etc.)
- **Per-language content** — Blog posts exist independently per locale with smart hreflang alternate tags
- **Localized CV downloads** — PDF resumes available for each language
- **Language switcher** — Dropdown selector preserving the current page path across locales
- **i18n Key Alignment CI check** — Automated script validates all translation files stay in sync with English source of truth

### 🎨 Design System

See [DESIGN.md](DESIGN.md) for the complete visual and engineering specification.

- **5 Themes** — Light, Business (dark), Sunset, Aurora, Cyberslate — with system preference detection and `localStorage` persistence
- **Custom daisyUI Themes** — Handcrafted `oklch` color palettes across light and dark modes with Exo 2 headings, Inter body text and JetBrains Mono for code and technical readouts
- **Flash-free theme loading** — Blocking, same-origin script prevents FOUC by applying the theme before first paint
- **Preload animation suppression** — CSS `.preload` class disables transitions during page load to eliminate non-composited animation warnings

### 🔍 SEO & Performance

- **Comprehensive SEO Component** — Dynamic `<title>`, `<meta>`, OpenGraph, Twitter Cards, canonical URLs, and hreflang alternate tags
- **Structured Data (JSON-LD)** — BreadcrumbList, WebSite, ProfilePage + Person, CollectionPage, and BlogPosting schemas
- **News Sitemap** — Per-language Google News sitemaps for recent articles
- **XML Sitemap** — Auto-generated with localized alternates and custom priority/changefreq per page type
- **Security Headers** — X-Content-Type-Options, X-Frame-Options, Content-Security-Policy, Referrer-Policy, Permissions-Policy
- **Immutable Asset Caching** — `/_astro/` assets cached for 1 year with `immutable` directive
- **Image Optimization** — Astro's `<Image>` component with `sharp` for automatic WebP/AVIF conversion, responsive sizing, and lazy loading
- **robots.txt** — With the canonical sitemap reference
- **Web App Manifest** — PWA-ready configuration with generated 192×192 and 512×512 icons

### 🛡️ Developer Experience

- **Middleware** — `src/middleware.ts` computes `lang` once per request via `Astro.locals`, eliminating repetition across all components
- **Custom 404 Page** — Localized, on-brand error page
- **Shared List Engine** — `src/scripts/list-manager.ts` powers filter/sort/paginate/view-toggle for both Blog and Projects in one reusable module
- **Strict TypeScript** — End-to-end type safety with shared interfaces in `src/types/`

---

## 🛠 Tech Stack

| Layer               | Technology                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Framework**       | [Astro 7](https://astro.build) — Static Site Generator with Islands Architecture                                  |
| **Language**        | [TypeScript](https://www.typescriptlang.org) — Strict mode                                                        |
| **Styling**         | [Tailwind CSS 4](https://tailwindcss.com) + [daisyUI 5](https://daisyui.com)                                      |
| **Typography**      | [@tailwindcss/typography](https://github.com/tailwindlabs/tailwindcss-typography) — Prose styling for MDX content |
| **Content**         | [Astro Content Collections](https://docs.astro.build/en/guides/content-collections/) + [MDX](https://mdxjs.com/)  |
| **Comments**        | [Giscus](https://giscus.app/) — GitHub Discussions-based comments                                                 |
| **Analytics**       | [Vercel Analytics](https://vercel.com/analytics)                                                                  |
| **Images**          | [sharp](https://sharp.pixelplumbing.com/) — High-performance image processing                                     |
| **Hosting**         | [Vercel](https://vercel.com) — Edge network, automatic HTTPS                                                      |
| **Package Manager** | [pnpm](https://pnpm.io)                                                                                           |
| **Formatting**      | [Prettier](https://prettier.io) + [prettier-plugin-astro](https://github.com/withastro/prettier-plugin-astro)     |
| **CI**              | [GitHub Actions](https://github.com/features/actions) — Lint, i18n check, type check, build on every push/PR      |

---

## 🏗️ Architecture

```mermaid
graph TD
    A["🌐 cristianarando.dev"] --> B["☁️ Vercel Edge CDN"]
    B --> C["⚡ Astro 7 SSG"]
    C --> D["🔀 Middleware"]
    D --> E["🌍 i18n Router"]

    E --> F["🏠 Home"]
    E --> G["📝 Blog"]
    E --> H["💼 Projects"]
    E --> I["🛠 Uses"]

    F --> J["🧩 Section Components"]
    G --> K["📄 MDX Collections"]

    J --> L["🎨 Tailwind CSS 4 + daisyUI 5"]
    K --> L
    H --> L
    I --> L

    L --> M["🌓 4 Themes"]
    M --> N["📦 Static Output"]
    N --> B
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 26.0.0 (`26` Active LTS pinned in `.nvmrc`)
- **pnpm 10.34.7** (pinned in `package.json`)

### Installation

```bash
# Clone the repository
git clone https://github.com/cristianarando/my-portfolio.git
cd my-portfolio

# Install dependencies
pnpm install

# Start the development server
pnpm dev
```

The site will be available at `http://localhost:4321`.

### Available Commands

| Command                     | Action                                                                           |
| --------------------------- | -------------------------------------------------------------------------------- |
| `pnpm dev`                  | Start local dev server at `localhost:4321`                                       |
| `pnpm build`                | Build Vercel output to `./.vercel/output/`                                       |
| `pnpm test`                 | Run content and list interaction regression tests                                |
| `pnpm rag:eval`             | Evaluate offline multilingual RAG retrieval recall and abstentions               |
| `pnpm rag:index --check`    | Check vector coverage offline. Missing passages produce a nonzero exit code.     |
| `pnpm rag:index`            | Generate or update the Int8 BGE-M3 vector snapshot (needs Cloudflare env)        |
| `pnpm check:build`          | Validate generated HTML/XML after a build                                        |
| `pnpm preview:secure`       | Preview at localhost:4354 with production security headers                       |
| `pnpm preview`              | Preview static output locally (chat API requires dev or Preview)                 |
| `pnpm check`                | Run Astro type-check and diagnostics                                             |
| `pnpm check:i18n`           | Validate all locale files are in sync with the English source of truth           |
| `pnpm format:check`         | Check code formatting with Prettier                                              |
| `pnpm generate-brand-icons` | Generate favicon ICO/PNG, Apple touch, and maskable PWA icons from `favicon.svg` |
| `pnpm generate-assets`      | Sync the PWA screenshot and manifest from the Portfolio Engine cover             |
| `pnpm lint`                 | Run Prettier formatting check and strict TypeScript check (`tsc --noEmit`)       |
| `pnpm lint:fix`             | Auto-fix formatting with Prettier                                                |
| `pnpm astro ...`            | Run Astro CLI commands (`add`, `check`, etc.)                                    |

---

## 📁 Project Structure

```
my-portfolio/
├── .github/
│   └── workflows/
│       └── ci.yml             # GitHub Actions CI pipeline
├── public/
│   ├── cv/                    # Localized PDF resumes
│   ├── apple-touch-icon.png   # Full-bleed iOS home screen icon (180×180)
│   ├── favicon-96.png         # High-res search and browser fallback icon (96×96)
│   ├── favicon.ico            # Multi-frame ICO (16/32/48/96 px)
│   ├── favicon.svg            # Master Filo asimétrico vector portfolio mark
│   ├── icon-192-maskable.png  # Maskable PWA icon (192×192, 80% safe zone)
│   ├── icon-192.png           # PWA icon (192×192, purpose: any)
│   ├── icon-512-maskable.png  # Maskable PWA icon (512×512, 80% safe zone)
│   ├── icon-512.png           # PWA icon (512×512, purpose: any)
│   ├── screenshot.webp        # PWA manifest screenshot (2160×1215)
│   ├── robots.txt
│   └── site.webmanifest
├── scripts/
│   ├── check-build.mjs        # Post-build HTML/XML, CSP, JSON-LD, OG image, and link verifier
│   ├── check-i18n.ts          # Validates locale key alignment across all 5 languages
│   ├── generate-assets.ts     # Syncs the manifest and PWA screenshot
│   ├── generate-brand-icons.mjs # Generates ICO/PNG/Apple/maskable icons from favicon.svg
│   └── preview-secure.mjs     # Local preview server with vercel.json security headers
├── src/
│   ├── assets/
│   │   ├── app.css            # Global styles, Tailwind config, daisyUI themes
│   │   ├── icons/             # SVG icon library
│   │   └── images/            # Optimized images (blog, projects, certs, etc.)
│   ├── components/
│   │   ├── blog/              # BlogManager, BlogPostDetail, ReaderTools, RequestLab, Giscus
│   │   ├── projects/          # ProjectsManager, ProjectDetail
│   │   ├── sections/          # Hero, About, Education, Experience, Projects, Skills, Blog
│   │   ├── ui/                # Reusable UI: cards/, ListControls, ListFooter, LagrangeSimulation
│   │   ├── FeatureShell.astro # Discovery layout shell (search, library, series, bookshelf)
│   │   ├── Header.astro
│   │   ├── Footer.astro
│   │   ├── SEO.astro
│   │   ├── StructuredData.astro
│   │   ├── ThemeController.astro
│   │   └── LanguageController.astro
│   ├── config/
│   │   ├── themes.ts          # Theme order and translation keys
│   │   └── site.ts            # Site-wide constants (name, role, email, socials, CV paths)
│   ├── content/
│   │   └── blog/              # MDX blog posts organized by locale (en/, es/, de/, ru/, ja/)
│   ├── data/
│   │   ├── projects.ts        # Canonical project catalog and metadata
│   │   ├── case-studies.ts    # Localized architectural case studies
│   │   └── series.ts          # Curated reading paths across blog articles
│   ├── games/quiet-north/     # Game runtime, English copy, packed models and films
│   ├── i18n/
│   │   ├── locales/           # Translation files per language (en, es, de, ru, ja)
│   │   ├── features.ts        # Reader and discovery UI translations
│   │   ├── fluenttube.ts      # Localized FluentTube deep-dive content
│   │   ├── ui.ts              # Translation registry and typed lookup
│   │   └── utils.ts           # Locale resolution and data accessors
│   ├── layouts/
│   │   ├── BlogLayout.astro   # Article layout wrapper
│   │   └── Layout.astro       # Base HTML layout with SEO, themes, analytics
│   ├── middleware.ts          # Sets Astro.locals.lang once per request
│   ├── pages/
│   │   ├── [lang]/            # Locale-prefixed routes (index, blog, projects, uses, search, etc.)
│   │   ├── og/[...route].png.ts # Build-time 1200×630 Open Graph PNG generator
│   │   ├── 404.astro          # Custom localized 404 page
│   │   ├── index.astro        # Root redirect → /en/
│   │   ├── rss.xml.ts         # Root RSS XML feed (English)
│   │   └── search-index.json.ts # Build-time site-wide search index endpoint
│   ├── scripts/
│   │   ├── chat-state.ts      # Chat response validation and session storage
│   │   ├── list-manager.ts    # Shared client-side filter/sort/paginate/view-toggle engine
│   │   ├── page-lifecycle.ts  # Astro View Transitions lifecycle and cleanup helper
│   │   ├── preferences.ts     # Theme and sound controls for the header and palette
│   │   ├── reader.ts          # Reader tools, local storage, and reading progress
│   │   ├── scroll-tracking.ts # Shared viewport tracking for Skills and Experience
│   │   ├── site.ts            # Global keyboard shortcuts and interactive behaviors
│   │   ├── theme.js           # Flash-free blocking theme initializer
│   │   └── toc.ts             # Scroll-aware table of contents highlighter
│   ├── types/
│   │   └── index.ts           # Shared TypeScript interfaces
│   ├── utils/
│   │   ├── blog.ts            # Locale-aware word count and reading time calculator
│   │   ├── books.ts           # Bookshelf markdown parser
│   │   ├── discovery.ts       # Full-text search index builder
│   │   ├── feed.ts            # Sanitized RSS XML builder
│   │   ├── list.ts            # Pure search scoring, date filtering, and class toggling helpers
│   │   ├── og-template.ts     # SVG templates and Sharp rendering for social preview cards
│   │   ├── reader.ts          # Reader preference validation and sanitization
│   │   ├── search-index.ts    # Shared index loading, validation and ranking
│   │   ├── seo.ts             # Canonical, hreflang, title, and section resolution
│   │   ├── serialize.ts       # Safe JSON-LD script serializer
│   │   └── sort.ts            # Featured-first sorting helper
│   └── content.config.ts      # Content collection schema (Zod validation)
├── tests/                     # Node test runner regression suites
├── astro.config.mjs           # Astro config (sitemap, MDX, i18n, Tailwind)
├── vercel.json                # Security headers, rewrites, and asset caching rules
├── tsconfig.json
└── package.json
```

---

## ⚙️ CI/CD

The project uses **GitHub Actions** for continuous integration on every push and pull request to `main`.

### Pipeline (`.github/workflows/ci.yml`)

```mermaid
graph LR
    A["📥 Push / PR"] --> B["📋 Format & i18n"]
    B --> C["✅ Astro & TypeScript"]
    C --> D["🧪 Tests, retrieval & dependency audit"]
    A --> E["🏗️ Build"]
    E --> F["🔎 Output & Digital Twin checks"]

    style A fill:#1a1a2e,stroke:#e94560,color:#fff
    style B fill:#16213e,stroke:#0f3460,color:#fff
    style C fill:#16213e,stroke:#0f3460,color:#fff
    style D fill:#16213e,stroke:#0f3460,color:#fff
    style E fill:#16213e,stroke:#0f3460,color:#fff
    style F fill:#0f3460,stroke:#53a653,color:#fff
```

| Step                   | Command                                | Purpose                                                               |
| ---------------------- | -------------------------------------- | --------------------------------------------------------------------- |
| **Formatting**         | `pnpm format:check`                    | Checks source formatting with Prettier                                |
| **i18n Key Alignment** | `pnpm check:i18n`                      | Validates all 4 non-English locales match English keys & placeholders |
| **Type & Astro Check** | `pnpm check && pnpm exec tsc --noEmit` | Syncs generated types once, then runs both diagnostic tools           |
| **Production Build**   | `pnpm build`                           | Full static build to catch any runtime/build errors                   |
| **Regression Tests**   | `pnpm test`                            | Runs unit and DOM integration tests (`node --test`)                   |
| **Build Output Audit** | `pnpm check:build`                     | Verifies HTML, XML, CSP compliance, JSON-LD, OG images, & links       |
| **Dependency Audit**   | `pnpm audit --audit-level=high`        | Checks dependency tree for high/critical CVEs                         |

The `checks` and `build` jobs run in parallel on **Node.js 26** with **pnpm 10.34.7** and a frozen lockfile. A new push to the same branch or pull request cancels its superseded run. Both jobs must pass. The build job also exercises the compiled Digital Twin with offline and mocked responses.

> [!TIP]
> **Before pushing or opening a PR**, run the verification suite locally to ensure the GitHub Actions workflow passes cleanly:
>
> 1. **Format and check code style:** `pnpm lint:fix`
> 2. **Verify locale alignment (i18n):** `pnpm check:i18n`
> 3. **Run Astro & TypeScript diagnostics:** `pnpm check`
> 4. **Build and verify output:** `pnpm build && pnpm test && pnpm check:build`

---

## 🌍 Deployment

The site is deployed on **Vercel** with automatic deployments on push to `main`.

### Environment

- **Production:** [https://cristianarando.dev](https://cristianarando.dev)
- **Links Directory:** [https://links.cristianarando.dev](https://links.cristianarando.dev) — independent [InsideLink](https://github.com/cristianarando/inside-link) deployment
- **Framework Preset:** Astro (auto-detected by Vercel)
- **Build Command:** `pnpm build`
- **Output Directory:** `dist`

### Security Headers (via `vercel.json`)

All responses include:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Content-Security-Policy`: same-origin scripts and fonts, scoped analytics and comment providers
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

Static assets under `/_astro/` are cached with `public, max-age=31536000, immutable`.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## 📄 License

This project is licensed under the **Common Public Attribution License Version 1.0 (CPAL-1.0)** — see the [LICENSE](LICENSE) file for details, including the attribution requirements in Exhibit B.

See [The Quiet North art, audio and engine notices](./docs/the-quiet-north.md#art-audio-and-engine-notices) for the original cast, media provenance and Three.js attribution.

---

## 👤 Author

**Cristian Arando**

- 🌐 Website: [cristianarando.dev](https://cristianarando.dev)
- 🔗 Links (InsideLink): [links.cristianarando.dev](https://links.cristianarando.dev)
- 💼 LinkedIn: [linkedin.com/in/cristianarando](https://linkedin.com/in/cristianarando)
- 🐙 GitHub: [github.com/cristianarando](https://github.com/cristianarando)
- 📧 Email: crisarandosyse@gmail.com

---

<div align="center">

Built with ❤️ and [Astro](https://astro.build)

</div>

## Digital Twin

See the [architecture and evaluation guide](docs/portfolio-rag.md) and the [public Workers AI deployment checklist](docs/portfolio-rag-deployment.md).
