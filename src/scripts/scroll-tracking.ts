export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function viewportAnchor() {
  return (window.innerHeight || 900) * 0.48;
}

/** Read all geometry before the caller writes any active states. */
export function closestToAnchor(elements: HTMLElement[], anchor: number) {
  let closest = 0;
  let distance = Infinity;
  elements.forEach((element, index) => {
    const { top, height } = element.getBoundingClientRect();
    const delta = Math.abs(top + height / 2 - anchor);
    if (delta < distance) {
      closest = index;
      distance = delta;
    }
  });
  return closest;
}

/** Coalesce scroll and resize events and release pending work on page swaps. */
export function trackViewport(signal: AbortSignal, update: () => void) {
  let frame: number | undefined;
  const cancel = () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  };
  const schedule = () => {
    if (frame !== undefined || signal.aborted) return;
    if (typeof requestAnimationFrame !== "function") return update();
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (!signal.aborted) update();
    });
  };
  window.addEventListener("scroll", schedule, { passive: true, signal });
  window.addEventListener("resize", schedule, { passive: true, signal });
  signal.addEventListener("abort", cancel, { once: true });
  return { schedule, cancel };
}
