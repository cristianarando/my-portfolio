import { onPageLoad } from "./page-lifecycle";

/**
 * Coordinates the Hero nebula cursor spotlight and Quasar Alpha gravitational
 * lensing proximity response using a single rAF-throttled pointer pass.
 */
export function initHeroCosmic() {
  onPageLoad((signal) => {
    const hero = document.getElementById("home");
    if (!hero || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    hero.style.setProperty("--mouse-x", "50%");
    hero.style.setProperty("--mouse-y", "50%");

    const quasar = hero.querySelector<HTMLElement>(
      '[data-quasar-trigger="hero"]',
    );
    let ticking = false;
    let frame = 0;
    let quasarActive = false;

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

          if (
            quasar &&
            document.documentElement.hasAttribute("data-quasar-desktop")
          ) {
            const qRect = quasar.getBoundingClientRect();
            const qx = qRect.left + qRect.width / 2;
            const qy = qRect.top + qRect.height / 2;
            const dist = Math.hypot(e.clientX - qx, e.clientY - qy);
            const pull = Math.max(0, Math.min(1, 1 - dist / 105));
            if (pull > 0 || quasarActive) {
              quasarActive = pull > 0;
              quasar.style.setProperty("--lens-pull", pull.toFixed(3));
              quasar.dataset.near = pull > 0.25 ? "true" : "false";
            }
          }
        });
      },
      { signal },
    );

    hero.addEventListener(
      "mouseleave",
      () => {
        hero.style.setProperty("--mouse-x", "50%");
        hero.style.setProperty("--mouse-y", "50%");
        if (quasar && quasarActive) {
          quasarActive = false;
          quasar.style.setProperty("--lens-pull", "0");
          quasar.dataset.near = "false";
        }
      },
      { signal },
    );

    return () => {
      cancelAnimationFrame(frame);
    };
  });
}
