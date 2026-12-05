// Runs in a fresh browser context. Do not obtain or modify the WebGL context.
export function installProbe() {
  const data = {
    clickAt: null,
    openAt: null,
    revealAt: null,
    state: null,
    contextLosses: [],
    tasks: [],
  };
  let running = false;
  let frameId = 0;
  let rows = [];
  let buffer = null;
  let segmentStart = 0;
  let previousSample = 0;
  let cycleStarted = false;
  let observer;
  const visibilityChanges = [];

  addEventListener(
    "click",
    (event) => {
      if (
        cycleStarted &&
        data.clickAt === null &&
        event.target instanceof Element &&
        event.target.closest('[data-quasar-trigger="hero"]')
      ) {
        data.clickAt = performance.now();
      }
    },
    true,
  );
  addEventListener("monolith:open", () => {
    if (cycleStarted) data.openAt = performance.now();
  });
  document.addEventListener("visibilitychange", () =>
    visibilityChanges.push({
      t: performance.now(),
      state: document.visibilityState,
    }),
  );
  document.addEventListener(
    "webglcontextlost",
    (event) => {
      if (!cycleStarted) return;
      const which =
        event.target instanceof Element &&
        event.target.matches("[data-monolith-warp]")
          ? "warp"
          : event.target instanceof Element &&
              event.target.matches("[data-monolith-gl]")
            ? "scene"
            : "other";
      data.contextLosses.push({ t: performance.now(), which });
    },
    true,
  );

  const hasLongTasks =
    PerformanceObserver.supportedEntryTypes?.includes("longtask") ?? false;
  if (hasLongTasks) {
    const collect = (entries) => {
      for (const { startTime, duration } of entries) {
        if (cycleStarted && data.tasks.length < 20000)
          data.tasks.push({ startTime, duration });
      }
    };
    observer = new PerformanceObserver((list) => collect(list.getEntries()));
    observer.observe({ type: "longtask" });
  }

  // Timestamp the app's DOM transition, not compositor presentation.
  new MutationObserver(() => {
    if (!cycleStarted || data.revealAt !== null) return;
    const dialog = document.querySelector("#monolith-dialog[open]");
    const stage = dialog?.querySelector("[data-monolith-stage]");
    const state = dialog?.querySelector("[data-monolith-expedition]")?.dataset
      .alphaStage;
    if (
      stage?.dataset.warpPhase === "active" &&
      (state === "active" || state === "fallback")
    ) {
      data.revealAt = performance.now();
      data.state = state;
    }
  }).observe(document, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-warp-phase", "data-alpha-stage"],
  });

  function frame(t) {
    if (!running) return;
    if (t - previousSample >= 100 || !buffer?.isConnected) {
      const dialog = document.querySelector("#monolith-dialog[open]");
      buffer = dialog?.querySelector("[data-monolith-gl]") ?? null;
      previousSample = t;
    }
    rows.push({
      t,
      width: buffer?.width ?? null,
      height: buffer?.height ?? null,
      visibility: document.visibilityState,
    });
    frameId = requestAnimationFrame(frame);
  }

  window.quasarBenchmark = {
    beginCycle() {
      cycleStarted = true;
      observer?.takeRecords();
      data.clickAt = null;
      data.openAt = null;
      data.revealAt = null;
      data.state = null;
      data.contextLosses = [];
      data.tasks = [];
      visibilityChanges.length = 0;
    },
    startSegment() {
      running = true;
      rows = [];
      buffer = null;
      previousSample = -Infinity;
      segmentStart = performance.now();
      frameId = requestAnimationFrame(frame);
      return segmentStart;
    },
    stopSegment() {
      running = false;
      cancelAnimationFrame(frameId);
      const end = performance.now();
      const pending = observer?.takeRecords() ?? [];
      for (const { startTime, duration } of pending)
        data.tasks.push({ startTime, duration });
      return {
        start: segmentStart,
        end,
        rows,
        longTasks: hasLongTasks
          ? data.tasks.filter(
              ({ startTime }) => startTime >= segmentStart && startTime <= end,
            )
          : null,
      };
    },
    getData() {
      return { ...data, visibilityChanges: [...visibilityChanges] };
    },
  };
}
