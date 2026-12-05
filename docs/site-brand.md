# Portfolio brand assets

Filo asimétrico (design 307) is the portfolio mark. Its offset chevrons and slash are drawn as paths, so the icon does not depend on a font. The heavier strokes and graphite tile keep the mark readable against light and dark surfaces. Project art, article covers, the author portrait on the portfolio and non-home social cards, and the Quasar Alpha experience retain their own identities.

## Updating the mark

1. Edit `public/favicon.svg`, the single source of truth used by the UI, the social-card renderer, and the brand icon generator.
2. Run `pnpm run generate-brand-icons` (`scripts/generate-brand-icons.mjs`) to regenerate all three icon surfaces from `<path>`:
   - **Framed tile (transparent outer corners):** the 16/32/48/96 px `favicon.ico`, the 96 px `favicon-96.png` search icon, and the 192/512 px `purpose: "any"` app icons.
   - **Full-bleed Apple touch icon (opaque `#111319`):** the 180 px `apple-touch-icon.png` without an embedded rounded border so iOS squircle masking never produces double corners.
   - **Full-bleed Maskable PWA icons (opaque `#111319`):** `icon-192-maskable.png` and `icon-512-maskable.png` (`purpose: "maskable"`), keeping the glyph within the 80% safe-zone circle.
3. Update `OG_BRAND_REVISION` in `src/utils/seo.ts` when the rendered cards change. Do not version the favicon URLs: keep them stable for search crawlers.
4. Run `pnpm build && pnpm check:build`. Check the 16 px frame on both tab backgrounds, the 96 px icon in a circular crop, the maskable safe zone, and representative home, project and article share cards (which retain Cristian's author portrait alongside the Filo mark).

## After deployment

Check that the root redirects to a home page with the shared icon links, that `/favicon-96.png` is publicly accessible, and that the current Open Graph and X image URLs return 1200×630 PNGs. If the old mark remains in Google Search, request home-page indexing in Search Console. Google and social platforms control when they refresh cached previews; a successful deployment does not mean they have already refreshed.

[Google Search favicon guidance](https://developers.google.com/search/docs/appearance/favicon-in-search)
