// @ts-check
import { availableParallelism } from "node:os";
import { defineConfig } from "astro/config";
import { SITE } from "./src/config/site";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import vercel from "@astrojs/vercel";
import sitemap, { ChangeFreqEnum } from "@astrojs/sitemap";
import { locales, SITEMAP_LOCALES } from "./src/i18n/ui";

// https://astro.build/config
export default defineConfig({
  adapter: vercel(),
  site: SITE.url,
  // Overlap independent Open Graph renders without queuing every PNG in memory.
  build: { concurrency: Math.min(4, availableParallelism()) },
  trailingSlash: "always",
  integrations: [
    mdx(),
    sitemap({
      // Filter out feeds, news sitemaps, and client-only utility routes from the main sitemap
      filter: (page) => {
        const { pathname } = new URL(page);
        return (
          pathname !== "/" &&
          !page.includes("/404") &&
          !page.includes("/rss.xml") &&
          !page.includes("/news-sitemap") &&
          !/^\/[a-z]{2}\/(search|library|quiet-north)\/$/.test(pathname)
        );
      },

      // Customize priority and frequency for each page entry
      serialize: (item) => {
        // Individual blog posts get high priority
        if (
          item.url.includes("/blog/") &&
          !item.url.endsWith("/blog/") &&
          !item.url.endsWith("/blog")
        ) {
          return { ...item, changefreq: ChangeFreqEnum.MONTHLY, priority: 0.8 };
        }
        // Homepage variants get maximum priority
        if (item.url.match(/\/[a-z]{2}\/$/)) {
          return { ...item, changefreq: ChangeFreqEnum.WEEKLY, priority: 1.0 };
        }
        // Category indexes (blog lists, project lists)
        if (
          item.url.endsWith("/blog") ||
          item.url.endsWith("/blog/") ||
          item.url.endsWith("/projects") ||
          item.url.endsWith("/projects/")
        ) {
          return { ...item, changefreq: ChangeFreqEnum.WEEKLY, priority: 0.7 };
        }
        // Default priority for other pages
        return { ...item, priority: 0.5 };
      },

      // Automatically generate localized alternate hreflang link tags inside the XML
      i18n: {
        defaultLocale: "en",
        locales: SITEMAP_LOCALES,
      },
    }),
  ],
  vite: {
    // External scripts allow a CSP without unsafe-inline while retaining ClientRouter.
    build: { assetsInlineLimit: 0 },
    define: {
      "import.meta.env.PORTFOLIO_BUILD_AT": JSON.stringify(
        new Date().toISOString(),
      ),
    },
    plugins: [tailwindcss()],
  },
  i18n: {
    defaultLocale: "en",
    locales: locales,
    routing: {
      prefixDefaultLocale: true,
      redirectToDefaultLocale: false,
    },
  },
});
