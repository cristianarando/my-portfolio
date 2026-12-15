import type { MonolithAudio } from "./monolith-audio";
import { echoBeats, recordSignalChange, SAND_CHORDS } from "./signal-rhythm.ts";
import { getMonolithThemePalette } from "./theme-palette.ts";
import type { SceneControls } from "./scene/startExperience";

export interface MountMonolithOptions {
  container: HTMLElement;
  audio: MonolithAudio;
  reducedMotion: boolean;
  whenCrossed: Promise<void>;
  whenVisible: Promise<void>;
  onProgress: (value: number) => void;
  onSceneReady: () => void;
  onExit: () => void;
}

type Stage = "loading" | "active" | "fallback" | "outro";

// Normalized scroll targets for direct navigation through the scene.
const SURVEY = 0.2;
const RIFT = 0.62;
const CROSSING = 1;

interface NetworkInfo {
  saveData?: boolean;
}

export function mountMonolith({
  container,
  audio,
  reducedMotion,
  whenCrossed,
  whenVisible,
  onProgress,
  onSceneReady,
  onExit,
}: MountMonolithOptions): () => void {
  const uiController = new AbortController();
  const sceneController = new AbortController();
  const uiSignal = uiController.signal;
  const sceneSignal = sceneController.signal;
  const d = container.dataset;

  let disposed = false;
  let stage: Stage = "loading";
  let frequency = 0;
  let approached = false;
  let atRift = false;
  let useStatic = false;
  let controls: SceneControls | null = null;
  let pulseTimers: Array<ReturnType<typeof setTimeout | typeof setInterval>> =
    [];
  const phrase: number[] = [];

  const expeditionEl = container.querySelector<HTMLElement>(
    "[data-monolith-expedition]",
  );
  const canvasEl =
    container.querySelector<HTMLCanvasElement>("[data-monolith-gl]");
  const nav = navigator as Navigator & { connection?: NetworkInfo };
  const context = nav.connection?.saveData
    ? null
    : canvasEl?.getContext("webgl2", {
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
      });
  // A deliberately lost context cannot be reused on the next opening.
  const nextCanvas = context ? canvasEl?.cloneNode(false) : null;
  const staticEl = container.querySelector<SVGSVGElement>(
    "[data-monolith-static]",
  );
  const surveyEl = container.querySelector<HTMLElement>(
    "[data-monolith-survey]",
  );
  const channelEl = container.querySelector<HTMLElement>(
    "[data-monolith-channel]",
  );
  const discoveryEl = container.querySelector<HTMLElement>(
    "[data-monolith-discovery]",
  );
  const dialEl = container.querySelector<HTMLElement>("[data-monolith-dial]");
  const bandButtons = Array.from(
    container.querySelectorAll<HTMLButtonElement>("[data-monolith-band]"),
  );
  const bandDetailEl = container.querySelector<HTMLElement>(
    "[data-monolith-band-detail]",
  );
  const travelBtn = container.querySelector<HTMLButtonElement>(
    "[data-monolith-travel]",
  );
  const outroEl = container.querySelector<HTMLElement>("[data-monolith-outro]");
  const reorbitBtn = container.querySelector<HTMLButtonElement>(
    "[data-monolith-reorbit]",
  );
  const returnBtn = container.querySelector<HTMLButtonElement>(
    "[data-monolith-return]",
  );
  const sigEl = container.querySelector<HTMLElement>("[data-monolith-sig]");

  const bandNames = [
    d.band0Name || "STRATUM",
    d.band1Name || "PULSE",
    d.band2Name || "DOPPLER ECHO",
  ];
  const bandDetails = [
    d.band0Detail || "",
    d.band1Detail || "",
    d.band2Detail || "",
  ];

  const clearStaticPulses = () => {
    for (const id of pulseTimers) {
      clearTimeout(id as ReturnType<typeof setTimeout>);
      clearInterval(id as ReturnType<typeof setInterval>);
    }
    pulseTimers = [];
  };

  const triggerStaticPulseVisual = () => {
    if (!staticEl || document.hidden) return;
    staticEl.dataset.pulse = "true";
    staticEl.classList.remove("is-pulsing");
    void staticEl.getBoundingClientRect();
    staticEl.classList.add("is-pulsing");
    audio.signalPulse(frequency);
  };

  const syncStaticSignalLoop = () => {
    clearStaticPulses();
    if (!useStatic || stage !== "fallback") return;
    if (frequency === 1) {
      triggerStaticPulseVisual();
      const beat = setInterval(triggerStaticPulseVisual, 2900);
      pulseTimers.push(beat);
    } else if (frequency === 2) {
      for (const delay of echoBeats(phrase)) {
        const timer = setTimeout(triggerStaticPulseVisual, delay * 1000);
        pulseTimers.push(timer);
      }
    }
  };

  const syncStaticPlate = () => {
    if (!staticEl) return;
    staticEl.dataset.band = String(frequency);
    staticEl
      .querySelectorAll<SVGGElement>("[data-monolith-static-band]")
      .forEach((group) => {
        const match = group.dataset.monolithStaticBand === String(frequency);
        group.classList.toggle("hidden", !match);
      });
  };

  // Keep the visible action and its destination together. The static plate
  // has no camera, so it skips the view through the fracture.
  const nextStop = () => {
    if (!approached)
      return { label: d.approachBtn || "Approach", target: SURVEY };
    if (atRift || useStatic)
      return { label: d.crossBtn || "Cross the Rift", target: CROSSING };
    return { label: d.lookBtn || "Peer inside", target: RIFT };
  };

  const syncUI = () => {
    if (!expeditionEl) return;
    const isOutro = stage === "outro";
    const isFallback = stage === "fallback";
    const showDial = !isOutro && (approached || reducedMotion || isFallback);
    const focused = document.activeElement;

    expeditionEl.dataset.alphaStage = stage;
    expeditionEl.dataset.tuning = showDial ? "true" : "false";
    expeditionEl.dataset.atRift = String(atRift && !isOutro);

    if (canvasEl) {
      canvasEl.setAttribute("aria-hidden", String(isFallback));
    }
    if (staticEl) {
      staticEl.classList.toggle("hidden", !isFallback);
      syncStaticPlate();
    }
    if (surveyEl) {
      const hideSurvey = isOutro || showDial;
      surveyEl.toggleAttribute("hidden", hideSurvey);
      surveyEl.setAttribute("aria-hidden", String(hideSurvey));
    }
    if (sigEl && isFallback) {
      sigEl.textContent = bandNames[frequency] || bandNames[0];
    }
    if (channelEl) {
      channelEl.toggleAttribute("hidden", isOutro);
    }
    if (discoveryEl) {
      discoveryEl.toggleAttribute("hidden", showDial);
    }
    if (dialEl) {
      dialEl.toggleAttribute("hidden", !showDial);
    }
    bandButtons.forEach((btn, idx) => {
      const checked = idx === frequency;
      btn.setAttribute("aria-checked", String(checked));
      btn.tabIndex = checked ? 0 : -1;
    });
    if (bandDetailEl) {
      const detail = bandDetails[frequency] || "";
      if (atRift && !reducedMotion) {
        bandDetailEl.textContent = d.riftHint || detail;
      } else if (approached && !atRift && !useStatic) {
        const pair = SAND_CHORDS[frequency].join("\u00a0+\u00a0");
        bandDetailEl.textContent = `${detail} · ${pair}\u00a0Hz`;
      } else {
        bandDetailEl.textContent = detail;
      }
    }
    if (travelBtn) travelBtn.textContent = nextStop().label;
    if (outroEl) {
      outroEl.toggleAttribute("hidden", !isOutro);
      outroEl.setAttribute("aria-hidden", String(!isOutro));
    }

    if (
      isOutro &&
      (focused === document.body || channelEl?.contains(focused))
    ) {
      reorbitBtn?.focus({ preventScroll: true });
    } else if (!isOutro && outroEl?.contains(focused)) {
      (isFallback ? travelBtn : container)?.focus({ preventScroll: true });
    }
  };

  const selectFrequency = (index: number) => {
    if (reducedMotion && !approached && controls) {
      controls.seek(SURVEY);
    }
    controls?.selectFrequency(index);
    if (index === frequency) return;
    frequency = index;
    recordSignalChange(phrase, performance.now() / 1000);
    syncUI();
    syncStaticSignalLoop();
  };

  const travelTo = (value: number) => {
    if (controls) {
      controls.seek(value);
    } else if (useStatic) {
      approached = value !== 0;
      stage = value === CROSSING ? "outro" : "fallback";
      syncUI();
      syncStaticSignalLoop();
    }
  };

  const stopScene = () => {
    if (sceneSignal.aborted) return;
    sceneController.abort();
    if (context && !context.isContextLost()) {
      context.getExtension("WEBGL_lose_context")?.loseContext();
    }
  };

  const enterFallback = (error?: unknown) => {
    if (uiSignal.aborted || disposed) return;
    if (error) {
      console.warn(
        "Monolith 3D unavailable, switching to dark 1:4:9 vector plate.",
        error instanceof Error ? error.message : error,
      );
    }
    stopScene();
    controls = null;
    useStatic = true;
    atRift = false;
    approached = true;
    stage = "fallback";
    onProgress(1);
    syncUI();
    onSceneReady();
    syncStaticSignalLoop();
  };

  bandButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => selectFrequency(idx), {
      signal: uiSignal,
    });
    btn.addEventListener(
      "keydown",
      (event) => {
        const last = bandButtons.length - 1;
        const nextMap: Record<string, number | undefined> = {
          ArrowRight: (idx + 1) % bandButtons.length,
          ArrowLeft: (idx + last) % bandButtons.length,
          ArrowDown: (idx + 1) % bandButtons.length,
          ArrowUp: (idx + last) % bandButtons.length,
          Home: 0,
          End: last,
        };
        const next = nextMap[event.key];
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        bandButtons[next]?.focus();
        selectFrequency(next);
      },
      { signal: uiSignal },
    );
  });

  travelBtn?.addEventListener("click", () => travelTo(nextStop().target), {
    signal: uiSignal,
  });

  reorbitBtn?.addEventListener(
    "click",
    () => {
      travelTo(0);
    },
    { signal: uiSignal },
  );

  const triggerExit = () => {
    cleanup();
    onExit();
  };

  returnBtn?.addEventListener("click", triggerExit, { signal: uiSignal });

  container.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target === canvasEl) {
        container.focus({ preventScroll: true });
      }
    },
    { signal: uiSignal },
  );

  async function startScene(context: WebGL2RenderingContext) {
    const { startExperience } = await import("./scene/startExperience");
    sceneSignal.throwIfAborted();
    const palette = getMonolithThemePalette();
    await startExperience({
      context,
      element: container,
      audio,
      signal: sceneSignal,
      reducedMotion,
      palette,
      labels: {
        signalIdle: d.signalIdle || "Standby",
        signalActive: d.signalActive || "Transmitting",
        gravNominal: d.gravNominal || "Nominal",
        gravSuspended: d.gravSuspended || "Zero-G Field",
      },
      whenCrossed,
      whenVisible,
      onProgress(value) {
        if (!sceneSignal.aborted && !disposed) onProgress(value);
      },
      onNavigation({ approached: isNear, rift, outro }) {
        if (sceneSignal.aborted || disposed) return;
        approached = isNear;
        atRift = rift;
        stage = outro ? "outro" : "active";
        syncUI();
      },
      onReady(sceneControls) {
        if (sceneSignal.aborted || disposed) return;
        controls = sceneControls;
        stage = "active";
        onProgress(1);
        syncUI();
        onSceneReady();
      },
      onFailure: enterFallback,
    });
  }

  // Bloom, reflections and the compositor render into blendable RGBA16F targets.
  if (
    context &&
    (context.getExtension("EXT_color_buffer_float") ||
      context.getExtension("EXT_color_buffer_half_float"))
  ) {
    startScene(context).catch(enterFallback);
  } else {
    whenCrossed.then(() => {
      if (!disposed) enterFallback();
    });
  }

  function cleanup() {
    if (disposed) return;
    disposed = true;
    clearStaticPulses();
    stopScene();
    if (nextCanvas) canvasEl?.replaceWith(nextCanvas);
    uiController.abort();
    controls = null;
    audio.dispose();
    if (expeditionEl) {
      expeditionEl.dataset.alphaStage = "loading";
      expeditionEl.dataset.tuning = "false";
      delete expeditionEl.dataset.atRift;
    }
    if (staticEl) staticEl.classList.add("hidden");
    if (outroEl) outroEl.setAttribute("hidden", "");
    if (dialEl) dialEl.setAttribute("hidden", "");
    if (discoveryEl) discoveryEl.removeAttribute("hidden");
    if (surveyEl) surveyEl.removeAttribute("hidden");
    if (channelEl) channelEl.removeAttribute("hidden");
  }

  return cleanup;
}
