import { onPageLoad } from "./page-lifecycle";

/**
 * Coordinates the Hero nebula cursor spotlight using a single rAF-throttled pointer pass.
 */
export function initHeroCosmic() {
  onPageLoad((signal) => {
    const hero = document.getElementById("home");
    if (!hero || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    hero.style.setProperty("--mouse-x", "50%");
    hero.style.setProperty("--mouse-y", "50%");

    let ticking = false;
    let frame = 0;

    hero.addEventListener(
      "mousemove",
      (e) => {
        if (document.documentElement.dataset.monolithOpen === "true") return;
        if (ticking) return;

        ticking = true;
        frame = window.requestAnimationFrame(() => {
          ticking = false;
          if (
            signal.aborted ||
            document.documentElement.dataset.monolithOpen === "true"
          ) {
            return;
          }

          const rect = hero.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          hero.style.setProperty("--mouse-x", `${x}px`);
          hero.style.setProperty("--mouse-y", `${y}px`);
        });
      },
      { signal },
    );

    hero.addEventListener(
      "mouseleave",
      () => {
        hero.style.setProperty("--mouse-x", "50%");
        hero.style.setProperty("--mouse-y", "50%");
      },
      { signal },
    );

    return () => {
      cancelAnimationFrame(frame);
    };
  });
}
