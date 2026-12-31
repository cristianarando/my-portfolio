import { onPageLoad } from "./page-lifecycle.ts";
import { trackViewport } from "./scroll-tracking.ts";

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

    let pointer: MouseEvent | undefined;
    const hide = () => {
      pointer = undefined;
      cancel();
      hero.removeAttribute("data-lantern");
    };

    // Scrolling moves the hero even when the pointer stays still.
    const { schedule, cancel } = trackViewport(signal, () => {
      if (!pointer || document.documentElement.dataset.monolithOpen === "true")
        return;

      const rect = hero.getBoundingClientRect();
      const x = pointer.clientX - rect.left;
      const y = pointer.clientY - rect.top;
      if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return hide();

      if (!hero.hasAttribute("data-lantern"))
        hero.setAttribute("data-lantern", "");
      hero.style.setProperty("--mouse-x", `${x}px`);
      hero.style.setProperty("--mouse-y", `${y}px`);
    });

    hero.addEventListener(
      "mousemove",
      (e) => {
        if (document.documentElement.dataset.monolithOpen === "true") return;
        pointer = e;
        schedule();
      },
      { signal },
    );

    hero.addEventListener("mouseleave", hide, { signal });
    window.addEventListener("monolith:open", hide, { signal });
    return hide;
  });
}
