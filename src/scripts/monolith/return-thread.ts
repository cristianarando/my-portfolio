/** One transient overlay. Both endpoints are measured after the dialog closes. */
export function traceReturn(signal: AbortSignal, color: string) {
  const source = document.querySelector('[data-quasar-trigger="alpha"] svg');
  const point = document.querySelector(
    '#home .lagrange-node[data-id="L4"] circle',
  );
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (
    signal.aborted ||
    document.hidden ||
    motion.matches ||
    !source ||
    !point ||
    !Element.prototype.animate
  )
    return;

  const from = source.getBoundingClientRect();
  const to = point.getBoundingClientRect();
  if (
    !from.width ||
    !to.width ||
    to.left < 0 ||
    to.top < 0 ||
    to.right > innerWidth ||
    to.bottom > innerHeight
  )
    return;
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const endX = to.left + to.width / 2;
  const endY = to.top + to.height / 2;
  const span = endX - x;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("data-quasar-return", "");
  Object.assign(svg.style, {
    position: "fixed",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
    zIndex: "60",
    overflow: "hidden",
  });
  const path = document.createElementNS(ns, "path");
  path.setAttribute(
    "d",
    `M${x} ${y} C${x + span * 0.31} ${y + 107} ${endX - span * 0.16} ${Math.max(10, y - 115)} ${endX} ${endY}`,
  );
  path.setAttribute("fill", "none");
  path.setAttribute("stroke-linecap", "round");
  const controller = new AbortController();
  const stop = () => {
    controller.abort();
    svg.remove();
  };
  const options = { signal: controller.signal, once: true };
  signal.addEventListener("abort", stop, options);
  for (const event of ["resize", "scroll", "monolith:open"])
    window.addEventListener(event, stop, options);
  document.addEventListener("visibilitychange", stop, options);
  motion.addEventListener?.("change", stop, options);
  document.body.append(svg);
  svg.append(path);
  const length = path.getTotalLength();
  const duration = 1460;
  const timing = {
    duration,
    easing: "cubic-bezier(.3,0,.26,1)",
    fill: "both" as const,
  };
  function strand(
    width: number,
    portion: number,
    opacity: number,
    stroke: string,
  ) {
    const thread = path.cloneNode() as SVGPathElement;
    const tail = length * portion;
    thread.setAttribute("stroke", stroke);
    thread.setAttribute("stroke-width", String(width));
    thread.setAttribute("stroke-dasharray", `${tail} ${length * 2}`);
    svg.append(thread);
    thread.animate(
      [
        { strokeDashoffset: `${tail}px`, opacity: 0 },
        { offset: 0.16, opacity },
        { offset: 0.89, opacity },
        { strokeDashoffset: `${tail - length}px`, opacity: 0 },
      ],
      timing,
    );
  }
  strand(8, 0.055, 0.19, color);
  strand(1.6, 0.18, 0.86, color);
  strand(3, 0.012, 1, "#fff5e0");
  const glint = document.createElementNS(ns, "circle");
  glint.setAttribute("cx", String(endX));
  glint.setAttribute("cy", String(endY));
  glint.setAttribute("fill", color);
  svg.append(glint);
  glint
    .animate(
      [
        { r: "2px", opacity: 0 },
        { r: "5px", opacity: 1 },
        { r: "20px", opacity: 0 },
      ],
      { duration: 530, delay: duration * 0.78, fill: "both" },
    )
    .finished.then(stop, stop);
}
