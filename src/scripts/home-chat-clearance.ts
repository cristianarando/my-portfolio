import { onPageLoad } from "./page-lifecycle";

/** On short phones let the chat button follow the chart until it can dock.
 * Only the scroll offset changes while scrolling. Measure after layout changes.
 */
export function initHomeChatClearance() {
  onPageLoad((signal) => {
    const hero = document.getElementById("home");
    const card = hero?.querySelector<HTMLElement>(".lagrange-card");
    const launcher = document.querySelector<HTMLElement>("[data-chat-open]");
    if (!hero || !card || !launcher) return;

    const gap = 6;
    let dockAt = 0;
    const position = () => {
      const distance = dockAt - window.scrollY;
      launcher.style.translate = distance > 0 ? `0 ${distance}px` : "";
    };

    const measure = () => {
      window.removeEventListener("scroll", position);
      launcher.style.translate = "";
      const chart = card.getBoundingClientRect();
      const button = launcher.getBoundingClientRect();
      if (chart.right + gap <= button.left) return;
      dockAt = chart.bottom + window.scrollY + gap - button.top;
      if (dockAt <= 0) return;

      position();
      window.addEventListener("scroll", position, { passive: true, signal });
    };

    const observer = new ResizeObserver(measure);
    observer.observe(card);
    observer.observe(launcher);
    observer.observe(hero);
    window.addEventListener("resize", measure, { passive: true, signal });
    return () => {
      observer.disconnect();
      launcher.style.translate = "";
    };
  });
}
