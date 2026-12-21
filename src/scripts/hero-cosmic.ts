import { onPageLoad } from "./page-lifecycle";

/**
 * Coordinates the hero lantern and starfield mask using a single rAF-throttled pointer pass.
 */
export function initHeroCosmic() {
  onPageLoad((signal) => {
    const hero = document.getElementById("home");
    if (
      !hero ||
      !matchMedia(
        "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
      ).matches
    )
      return;

    hero.style.setProperty("--mouse-x", "50%");
    hero.style.setProperty("--mouse-y", "50%");

    let clientX = 0;
    let clientY = 0;
    let frame = 0;

    hero.addEventListener(
      "mousemove",
      (e) => {
        if (document.documentElement.dataset.monolithOpen === "true") return;
        clientX = e.clientX;
        clientY = e.clientY;
        if (frame) return;
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          if (
            signal.aborted ||
            document.documentElement.dataset.monolithOpen === "true"
          ) {
            return;
          }

          const rect = hero.getBoundingClientRect();
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          if (!hero.hasAttribute("data-lantern"))
            hero.setAttribute("data-lantern", "");

          hero.style.setProperty("--mouse-x", `${x}px`);
          hero.style.setProperty("--mouse-y", `${y}px`);
        });
      },
      { signal },
    );

    const hide = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      hero.removeAttribute("data-lantern");
    };
    hero.addEventListener("mouseleave", hide, { signal });
    window.addEventListener("monolith:open", hide, { signal });
    return hide;
  });
}
