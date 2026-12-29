# DESIGN.md — Visual & Engineering Design System (`cristianarando.dev`)

This document is the authoritative visual, typographic, and interaction specification for `cristianarando.dev`. Coding agents and contributors must treat these rules as hard architectural invariants alongside strict Content-Security-Policy (CSP) and 5-locale alignment checks.

---

## 1. Aesthetic Vision & Anti-AI-Slop Manifesto

- **Thesis:** Precision systems engineering meets restrained orbital geometry. The interface reads like an aerospace flight computer and technical whitepaper — never a neonSaaS template or gradient landing page.
- **Monochromatic restraint:** Default light and dark modes rely on achromatic grays and cool metallic silver (`chroma <= 0.01`). Color accents belong strictly to opt-in alternate themes (`sunset`, `aurora`, `cyberslate`).
- **Hairline structure over heavy chrome:** Depth comes from `1px` borders (`border-base-content/10` to `/15`), flat elevation (`--depth: 0`, `--noise: 0`), and subtle frosted panels (`backdrop-blur-md`) rather than thick shadows, pill clutter, or SaaS pricing badges.
- **No decorative clutter:** Never add synthetic urgency banners, availability pills in the hero/footer, fake star ratings, or arbitrary marketing metrics. Numeric counts (`deployedCount`, telemetry readouts) must map to real canonical data.

---

## 2. Color System (`oklch` DaisyUI 5 Themes)

Defined in [app.css](src/assets/app.css) using CSS Color Level 4 `oklch()` values with zero shadow depth (`--depth: 0`) and zero synthetic noise (`--noise: 0`). Flash-free application runs via [theme.js](src/scripts/theme.js).

**System** follows the browser on first visit and when its color scheme changes. The root `data-theme-preference` tracks the menu choice while `data-theme` holds the concrete palette. Only manual choices persist under `localStorage.theme`. Choosing System removes that override. The header and command palette share [the same options](src/config/themes.ts).

| Theme        | Role                  | `--color-base-100`     | `--color-base-content` | `--color-primary`      | `--color-secondary`    | `--color-accent`      |
| ------------ | --------------------- | ---------------------- | ---------------------- | ---------------------- | ---------------------- | --------------------- |
| `light`      | `--default` (light)   | `oklch(98% 0 0)`       | `oklch(24.353% 0 0)`   | `oklch(24.353% 0 0)`   | `oklch(47% 0.01 250)`  | `oklch(35% 0.01 250)` |
| `business`   | `--prefersdark`       | `oklch(24.353% 0 0)`   | `oklch(84.87% 0 0)`    | `oklch(93% 0.005 250)` | `oklch(65% 0.01 250)`  | `oklch(85% 0.01 250)` |
| `sunset`     | Optional dark warm    | `oklch(16% 0.025 320)` | `oklch(95% 0.015 40)`  | `oklch(72% 0.19 38)`   | `oklch(68% 0.22 350)`  | `oklch(82% 0.17 75)`  |
| `aurora`     | Optional dark emerald | `oklch(15% 0.018 160)` | `oklch(94% 0.02 160)`  | `oklch(78% 0.18 155)`  | `oklch(76% 0.14 185)`  | `oklch(84% 0.19 135)` |
| `cyberslate` | Optional dark slate   | `oklch(18% 0.025 250)` | `oklch(95% 0.01 240)`  | `oklch(65% 0.06 240)`  | `oklch(75% 0.035 240)` | `oklch(76% 0.16 220)` |

Global shape tokens across all themes:

- `--border: 1px`
- `--radius-selector: 0rem`
- `--radius-field: 0.25rem`
- `--radius-box: 0.25rem`
- Focus ring: `:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 4px; }`

---

## 3. Typography System

Fontsource supplies all three variable fonts as local WOFF2 files.

- **Exo 2** (`--font-display`) sets the heading hierarchy. The Skills category names stay bold while technology links use regular weight.
- **Inter** (`--font-sans`) covers body copy, links and interface controls.
- **JetBrains Mono** (`--font-mono`) covers code and technical readouts.
- [ReaderTools.astro](src/components/blog/ReaderTools.astro) lets readers change the article font, size, spacing and line width.

---

## 4. Surfaces, Geometry & Layout Density

- **Containers:** Cards and modular dossiers use `rounded-2xl` (outer containers) or `rounded-xl` (inner telemetry/pill cells) paired with hairline borders (`border border-base-content/10` or `/15`).
- **Desktop spotlight & tilt (`@media (pointer: fine) and (hover: hover)`):** `[data-spotlight="true"]` illuminates a subtle radial `1px` border highlight (`--color-primary` at 32% mix); `[data-tilt]` and `[data-magnetic]` run exclusively on fine-pointer desktop devices so mobile GPUs are never taxed.
- **Orbital details** use low-opacity SVGs behind the metric cards. The hero and global sky share a seeded generator in [starfield.ts](src/utils/starfield.ts). Light mode uses stronger strokes for the small stars.
- **Mobile layout** uses a shared `.home-section` rule. The three About metrics share one row, with a compact stacked layout for narrow Russian labels. Language cards sit side by side. The three recent articles below the featured carousel show their full titles, dates and reading times. Wider screens also show descriptions and tags.
- **Workstation Blueprint (`/uses/`):** Ultra-minimalist single Fastfetch telemetry card paired with strictly selected public repository pills — avoid multi-grid hardware/software clutter.
- **Responsive motion** — The five labeled Lagrange points stay visible at every width. All layouts follow the same [live RK4 trajectory](docs/lagrange-orbits.md). Compact views draw a lighter trail at up to 30 fps. Heavy WebGL scenes require a fine pointer on desktop.

---

## 5. Motion and interface sound

Implemented in [ui-effects.ts](src/scripts/ui-effects.ts) and [app.css](src/assets/app.css):

- **Reduced motion first:** `@media (prefers-reduced-motion: reduce)` forces `animation: none !important; transition: none !important; scroll-behavior: auto !important;`, and View Transitions collapse to `0.01ms`.
- **Telemetry Scramble (`scrambleElement`):** Runs a capped `180ms` (`6` steps × `30ms`) ASCII decode sweep on dynamic telemetry readouts while assigning `finalText` synchronously on call so assertions and screen readers always read the true value immediately.
- **Interface sound** is enabled by default. The theme menu and command palette share the toggle in [preferences.ts](src/scripts/preferences.ts). The browser stores the setting under `portfolio-ui-sound` when storage is available. Reduced motion and audio are independent preferences.
- **Header Scrollspy & Subpage Highlight:** Top nav links use `.nav-link-active` (`1.5px` centered luminous silver hairline `::after` on `lg:`). Subpages set `aria-current="page"` statically; Home runs a lightweight `IntersectionObserver` across section anchors while preserving direct navigation to `/projects/` and `/blog/`.

---

## 6. Print Whitepaper Mode (`@media print`)

When visitors print or export Case Studies or Blog essays to PDF (`@page { margin: 1.6cm; }`):

- Chrome Ink/Paper inversion forces `#ffffff` background and `#111111` ink with readable dark borders (`#d4d4d8`).
- Interactive overlays, headers, footers, back-to-top controls, cosmic backdrop canvases, TOC widgets, Digital Twin launcher, Giscus comments, and playback buttons are hidden cleanly (`display: none !important`).
- `pre`, `figure`, `table`, `blockquote`, and `[data-arch-inspector]` enforce `break-inside: avoid` for clean page breaks.

---

## 7. Brand Mark (`Filo asimétrico`) & PWA Assets

Edit [favicon.svg](public/favicon.svg) and run `pnpm generate-brand-icons` to rebuild the browser, Apple touch and PWA icons. Check the smallest icon against light and dark tabs.

- `64×64` rounded-square badge (`#111319` background, `1px` border frame, `#545966` stroke, `#fafaf8` asymmetric chevrons + diagonal blade at `5.5px` stroke width).
- **Invariants enforced by `scripts/check-build.mjs`:**
  - `favicon.svg` must never be embedded inside visible UI `<img>` chrome.
  - Full-bleed opaque icons (`apple-touch-icon.png`, `icon-192-maskable.png`, `icon-512-maskable.png`) must have opaque `#111319` corners. Keep maskable glyphs inside the **80% circular safe zone**.
  - PWA `site.webmanifest` references `screenshot.webp` at `2160×1215`.

---

## 8. Social images

[SocialMeta.astro](src/components/SocialMeta.astro) supplies Open Graph and X metadata for every HTML page. The [generator](src/pages/og/[...route].png.ts) renders the [selected layouts](src/config/og.ts) at build time as opaque 1200 × 630 PNGs. The card stays the same across browser themes.

- **Home** uses the [Kerr illustration](src/assets/images/og/kerr-sky.webp), the square grayscale portrait and a localized profession. The root fallback and error page use the English card.
- **Articles, projects, their indexes and Uses** pair a light text column with a diagonal crop of the artwork. Readers see the full screenshot inside the crop on project pages.
- **Bookshelf, library and series** pair a dark text column with a cover illustration. **Search** uses the magnifying glass on a light grid.
- **The Quiet North** shares the English game cover across return routes and remains excluded from indexing.

Keep the lower edge clear of link labels. Increment the revision in [ogUrl](src/config/og.ts) when artwork changes under an existing layout ID. Run `pnpm build` and `pnpm check:build` to verify metadata, PNG coverage and link targets. Inspect the results in `dist/client/og/`.

---

## 9. Security & Agent Guardrails (Do / Don't)

### Do

- Keep all DOM updates in interactive scripts (`portfolio-chat.ts`, `project-comparator.ts`, `architecture-flow.ts`, `list-manager.ts`) strictly on `textContent` and explicit `document.createElement` / `setAttribute` calls.
- Validate internal links against explicit locale/route allowlists and external URLs strictly to `https://` allowlisted hosts.
- Sync every new UI label across all 5 locales (`en`, `es`, `de`, `ru`, `ja`) and pass `pnpm run check:i18n`.
- Keep all repository documentation (`DESIGN.md`, code comments, ADRs, `/llms.txt`) strictly in English.

### Don't

- Never introduce executable inline `<script>` tags (`type !== "application/ld+json"`), `on*` inline HTML event attributes, or `innerHTML` with model/user/session strings (`vercel.json` enforces `script-src` without `'unsafe-inline'`, and `check-build.mjs` fails builds on any violation).
- Never expose hidden easter-egg identifiers (`monolith`, `quasar alpha`, `1:4:9`, `2001`) inside canonical RAG files (`digital-twin-profile.md`, `corpus.ts`), `/llms.txt`, `/llms-full.txt`, or `/portfolio.json`.
- Never load third-party fonts, icons, or analytics domains outside the explicit `vercel.json` CSP allowlist.
