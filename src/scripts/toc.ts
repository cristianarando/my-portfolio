import { fragmentId, onPageLoad, scrollBehavior } from "./page-lifecycle";

/**
 * Initializes table of contents interactions:
 * - Smooth scroll & modal close on mobile dialog links
 * - IntersectionObserver to track and highlight the currently active heading in desktop & mobile TOCs
 */
export function initTableOfContents() {
  onPageLoad((signal) => {
    const dialog = document.querySelector<HTMLDialogElement>("#toc_modal");
    if (dialog) {
      const dialogLinks = dialog.querySelectorAll<HTMLAnchorElement>("nav a");
      dialogLinks.forEach((link) => {
        link.addEventListener(
          "click",
          (event) => {
            const target = document.getElementById(fragmentId(link.hash));
            if (!target) return;
            event.preventDefault();
            dialog.close();
            history.replaceState(history.state, "", link.hash);
            target.setAttribute("tabindex", "-1");
            target.focus({ preventScroll: true });
            target.scrollIntoView({ behavior: scrollBehavior() });
          },
          { signal },
        );
      });
    }

    const article = document.querySelector("article.prose");
    if (!article) return;
    const headings = Array.from(
      article.querySelectorAll<HTMLElement>("h2[id], h3[id]"),
    );
    const allTocLinks = document.querySelectorAll<HTMLAnchorElement>(
      "#desktop-toc a, #toc_modal nav a",
    );

    if (headings.length === 0 || allTocLinks.length === 0) return;

    // Track intersection state of each heading by its ID
    const headingStates = new Map<string, boolean>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          headingStates.set(entry.target.id, entry.isIntersecting);
        });

        // Prefer the first visible heading, otherwise keep the last one above the viewport.
        const active =
          headings.find((h) => headingStates.get(h.id)) ??
          headings.findLast((h) => h.getBoundingClientRect().top < 100);
        allTocLinks.forEach((link) => {
          const selected = !!active && fragmentId(link.hash) === active.id;
          link.classList.toggle("toc-active", selected);
          if (selected) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      },
      { rootMargin: "-95px 0px -70% 0px", threshold: 0 },
    );

    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  });
}
