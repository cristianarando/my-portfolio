/** Let a page animation run only while it can actually be seen. */
export function observeMotion(
  element: Element,
  signal: AbortSignal,
  update: (running: boolean) => void,
) {
  const { ownerDocument: document } = element;
  const window = document.defaultView;
  if (!window || signal.aborted) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let inView = !("IntersectionObserver" in window);
  let pageActive = true;
  let running: boolean | undefined;

  function sync() {
    const next =
      inView &&
      pageActive &&
      !signal.aborted &&
      !document.hidden &&
      !reduced.matches;
    if (next === running) return;
    running = next;
    update(next);
  }

  const observer = inView
    ? null
    : new window.IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting && entry.intersectionRatio > 0;
          sync();
        },
        { threshold: [0, 0.001] },
      );
  observer?.observe(element);
  signal.addEventListener(
    "abort",
    () => {
      observer?.disconnect();
      sync();
    },
    { once: true },
  );
  const options = { signal };
  reduced.addEventListener?.("change", sync, options);
  document.addEventListener("visibilitychange", sync, options);
  window.addEventListener(
    "pagehide",
    () => {
      pageActive = false;
      sync();
    },
    options,
  );
  window.addEventListener(
    "pageshow",
    () => {
      pageActive = true;
      sync();
    },
    options,
  );
  sync();
}
