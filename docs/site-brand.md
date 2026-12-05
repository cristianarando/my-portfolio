# Portfolio brand assets

Filo asimétrico (design 307) is the portfolio mark. Its offset chevrons and slash are drawn as paths, so the icon does not depend on a font. The heavier strokes and graphite tile keep the mark readable against light and dark surfaces. Project art, article covers, the author portrait on the portfolio, and the Quasar Alpha experience retain their own identities.

## Updating the mark

1. Edit `public/favicon.svg`, the source used by the UI and the social-card renderer.
2. Run `node scripts/generate-brand-icons.mjs` to regenerate the 16/32/48/96 px ICO, the 96 px search icon, the 180 px Apple touch icon, and the 192/512 px app icons.
3. Update the social-image revision in `src/utils/seo.ts` when the rendered cards change. Do not version the favicon URL: keep it stable for search crawlers.
4. Run `pnpm build && pnpm check:build`. Check the 16 px frame on both tab backgrounds, the 96 px icon in a circular crop, and representative home, project and article share cards.

## After deployment

Check that the root redirects to a home page with the shared icon links, that `/favicon-96.png` is publicly accessible, and that the current Open Graph and X image URLs return 1200×630 PNGs. If the old mark remains in Google Search, request home-page indexing in Search Console. Google and social platforms control when they refresh cached previews; a successful deployment does not mean they have already refreshed.

[Google Search favicon guidance](https://developers.google.com/search/docs/appearance/favicon-in-search)
