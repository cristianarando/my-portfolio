# Portfolio brand assets

Filo asimétrico (design 307) is the portfolio mark used strictly for browser favicons, search icons, Apple touch icons, and PWA app icons. Its offset chevrons and slash are drawn as paths, so the icon does not depend on a font, while heavier strokes and the graphite tile keep it readable against light and dark surfaces. It is intentionally **not** embedded in the Header, Footer, Hero, or Open Graph cards so site typography, author portraits, project art, article covers, and the Quasar Alpha experience stay clean.

## Updating the mark

1. Edit `public/favicon.svg`, the single source of truth used by the brand icon generator.
2. Run `pnpm run generate-brand-icons` (`scripts/generate-brand-icons.mjs`) to regenerate all three icon surfaces from `<path>`:
   - **Framed tile (transparent outer corners):** the 16/32/48/96 px `favicon.ico`, the 96 px `favicon-96.png` search icon, and the 192/512 px `purpose: "any"` app icons.
   - **Full-bleed Apple touch icon (opaque `#111319`):** the 180 px `apple-touch-icon.png` without an embedded rounded border so iOS squircle masking never produces double corners.
   - **Full-bleed Maskable PWA icons (opaque `#111319`):** `icon-192-maskable.png` and `icon-512-maskable.png` (`purpose: "maskable"`), keeping the glyph within the 80% safe-zone circle.
3. Run `pnpm build && pnpm check:build`. Check the 16 px frame on both tab backgrounds, the 96 px icon in a circular crop, the maskable safe zone, and verify that page UI chrome does not render `/favicon.svg`.

## After deployment

Check that the root redirects to a home page with the shared icon links, that `/favicon-96.png` is publicly accessible, and that the Open Graph and X image URLs return 1200×630 PNGs. If the old mark remains in Google Search, request home-page indexing in Search Console. Google and social platforms control when they refresh cached previews; a successful deployment does not mean they have already refreshed.

[Google Search favicon guidance](https://developers.google.com/search/docs/appearance/favicon-in-search)
