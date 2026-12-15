import { MonolithAudio } from "./monolith-audio";
import { traceReturn } from "./return-thread";
import { bindMonolithSound, createSoundController } from "./sound-controller";
import { getMonolithThemePalette } from "./theme-palette";
import { startWarpFlight, type WarpFlightHandle } from "./warp-flight";

export interface OpenDesktopPortalOptions {
  dialog: HTMLDialogElement;
  originX: number;
  originY: number;
  originSize?: number;
  audioContext?: AudioContext | null;
  signal: AbortSignal;
  onClosed?: () => void;
}

export function openDesktopPortal({
  dialog,
  originX,
  originY,
  originSize,
  audioContext,
  signal,
  onClosed,
}: OpenDesktopPortalOptions): () => void {
  const stage = dialog.querySelector<HTMLElement>("[data-monolith-stage]");
  const warpCanvas = dialog.querySelector<HTMLCanvasElement>(
    "[data-monolith-warp]",
  );
  const warpOverlay = dialog.querySelector<HTMLElement>(
    "[data-monolith-warp-overlay]",
  );
  const warpStatus = dialog.querySelector<HTMLElement>(
    "[data-monolith-warp-status]",
  );
  const progressText = dialog.querySelector<HTMLElement>(
    "[data-monolith-progress]",
  );

  const releaseUnusedAudioContext = () => {
    if (audioContext && audioContext.state !== "closed") {
      void audioContext.close().catch(() => {});
    }
  };

  if (signal.aborted || !stage || !warpCanvas || !warpOverlay) {
    releaseUnusedAudioContext();
    onClosed?.();
    return () => {};
  }

  const previousFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const palette = getMonolithThemePalette();
  const saveData = (
    navigator as Navigator & {
      connection?: { saveData?: boolean };
    }
  ).connection?.saveData;

  const session = new AbortController();
  const audio = new MonolithAudio(audioContext);
  let unmount: (() => void) | undefined;
  let warpHandle: WarpFlightHandle | undefined;
  let sceneReady = false;
  let warpDone = false;
  let closed = false;
  let resolveCrossed!: () => void;
  let resolveVisible!: () => void;
  const whenCrossed = new Promise<void>((r) => {
    resolveCrossed = r;
  });
  const whenVisible = new Promise<void>((r) => {
    resolveVisible = r;
  });

  const closeModal = () => {
    if (closed) return;
    const returning =
      stage.dataset.warpPhase === "active" && !reducedMotion && !saveData;
    closed = true;
    signal.removeEventListener("abort", closeModal);
    session.abort();
    warpHandle?.dispose();
    unmount?.();
    audio.dispose();
    resolveCrossed();
    resolveVisible();
    if (dialog.open) dialog.close();
    delete document.documentElement.dataset.monolithOpen;
    stage.dataset.warpPhase = "idle";
    if (progressText) progressText.textContent = "0 %";
    warpStatus?.setAttribute("aria-valuenow", "0");
    window.dispatchEvent(new CustomEvent("monolith:close"));
    onClosed?.();
    if (previousFocus?.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
    if (returning) traceReturn(signal, palette.fractureLight);
  };

  signal.addEventListener("abort", closeModal, { once: true });

  dialog.addEventListener(
    "close",
    () => {
      if (!dialog.open) closeModal();
    },
    { signal: session.signal },
  );
  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      closeModal();
    },
    { signal: session.signal },
  );
  dialog
    .querySelector("[data-monolith-exit]")
    ?.addEventListener("click", closeModal, { signal: session.signal });

  document.documentElement.dataset.monolithOpen = "true";
  window.dispatchEvent(new CustomEvent("monolith:open"));
  stage.dataset.warpPhase = "flight";
  dialog.showModal();
  dialog.querySelector<HTMLElement>("[data-monolith-exit]")?.focus({
    preventScroll: true,
  });

  const tryReveal = () => {
    if (session.signal.aborted) return;
    if (sceneReady && warpDone) {
      stage.dataset.warpPhase = "active";
      resolveVisible();
      // Keep the last flight frame until the scene is visible through it.
      void Promise.allSettled(
        warpOverlay.getAnimations().map((a) => a.finished),
      ).then(() => {
        warpHandle?.dispose();
        warpHandle = undefined;
      });
    } else if (warpDone) {
      stage.dataset.warpPhase = "waiting";
    }
  };

  const sound = createSoundController(audio);
  bindMonolithSound(stage, sound, session.signal);
  if (!reducedMotion) sound.startFromGesture();

  warpHandle = startWarpFlight({
    canvas: warpCanvas,
    originX,
    originY,
    originSize,
    accentRgb: palette.warpAccent,
    reducedMotion: reducedMotion || Boolean(saveData),
    onCrossed: resolveCrossed,
    onDone: () => {
      warpDone = true;
      tryReveal();
    },
  });

  // Give the departure a paint before starting the scene import.
  requestAnimationFrame(() => {
    setTimeout(async () => {
      if (session.signal.aborted) return;
      try {
        const { mountMonolith } = await import("./mount-monolith");
        if (session.signal.aborted) return;
        unmount = mountMonolith({
          container: stage,
          audio,
          reducedMotion,
          whenCrossed,
          whenVisible,
          onProgress: (val) => {
            const pct = Math.round(Math.min(1, Math.max(0, val)) * 100);
            if (progressText) progressText.textContent = `${pct} %`;
            if (warpStatus)
              warpStatus.setAttribute("aria-valuenow", String(pct));
          },
          onSceneReady: () => {
            sceneReady = true;
            tryReveal();
          },
          onExit: closeModal,
        });
      } catch {
        if (!session.signal.aborted) closeModal();
      }
    }, 0);
  });

  return closeModal;
}
