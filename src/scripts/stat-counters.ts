import { prefersReducedMotion } from "./ui-effects.ts";

const DURATION_MS = 1200;

export function setupStatCounters(signal: AbortSignal) {
  const counters = document.querySelectorAll<HTMLElement>(".stat-counter");
  if (
    !counters.length ||
    prefersReducedMotion() ||
    !("IntersectionObserver" in window)
  )
    return;

  const pending = new Map<HTMLElement, number>();
  const observer = new IntersectionObserver(
    (entries) => {
      if (signal.aborted) return;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        observer.unobserve(el);
        const target = Number(el.dataset.target);
        if (!Number.isFinite(target) || target <= 0) continue;
        const suffix = el.dataset.suffix ?? "";
        const finalText = el.textContent;
        const start = performance.now();
        const step = (now: number) => {
          if (signal.aborted) return;
          const progress = Math.max(0, (now - start) / DURATION_MS);
          if (progress >= 1) {
            el.textContent = finalText;
            pending.delete(el);
            return;
          }
          const ease = 1 - Math.pow(1 - progress, 3);
          el.textContent = Math.floor(target * ease) + suffix;
          pending.set(el, requestAnimationFrame(step));
        };
        pending.set(el, requestAnimationFrame(step));
      }
    },
    { threshold: 0.2 },
  );
  counters.forEach((el) => observer.observe(el));
  signal.addEventListener(
    "abort",
    () => {
      observer.disconnect();
      pending.forEach((id) => cancelAnimationFrame(id));
      pending.clear();
    },
    { once: true },
  );
}
