import {
  MonolithAudio,
  bindMonolithSound,
  createSoundController,
} from "./monolith-audio";
import { getMonolithThemePalette } from "./theme-palette";
import { startWarpFlight, type WarpFlightHandle } from "./warp-flight";

export function bindDesktopPortal(
  dialog: HTMLDialogElement,
  signal: AbortSignal,
) {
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

  if (!stage || !warpCanvas || !warpOverlay) return;

  let disposeSession: (() => void) | undefined;

  const resetSession = () => {
    disposeSession?.();
    disposeSession = undefined;
  };

  const closeModal = () => {
    if (dialog.open) dialog.close();
    resetSession();
  };

  dialog.addEventListener(
    "close",
    () => {
      if (!dialog.open) resetSession();
    },
    { signal },
  );
  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      closeModal();
    },
    { signal },
  );

  dialog
    .querySelector("[data-monolith-exit]")
    ?.addEventListener("click", closeModal, { signal });

  const launch = (originX: number, originY: number, originSize?: number) => {
    if (dialog.open) return;
    resetSession();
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

    document.documentElement.dataset.monolithOpen = "true";
    window.dispatchEvent(new CustomEvent("monolith:open"));
    stage.dataset.warpPhase = "flight";
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-monolith-exit]")?.focus({
      preventScroll: true,
    });

    const audio = new MonolithAudio();
    const session = new AbortController();
    let unmount: (() => void) | undefined;
    let warpHandle: WarpFlightHandle | undefined;
    let sceneReady = false;
    let warpDone = false;
    let resolveCrossed!: () => void;
    let resolveVisible!: () => void;
    const whenCrossed = new Promise<void>((r) => {
      resolveCrossed = r;
    });
    const whenVisible = new Promise<void>((r) => {
      resolveVisible = r;
    });

    disposeSession = () => {
      session.abort();
      warpHandle?.dispose();
      unmount?.();
      audio.dispose();
      resolveCrossed();
      resolveVisible();
      delete document.documentElement.dataset.monolithOpen;
      stage.dataset.warpPhase = "idle";
      if (progressText) progressText.textContent = "0 %";
      warpStatus?.setAttribute("aria-valuenow", "0");
      window.dispatchEvent(new CustomEvent("monolith:close"));
      if (previousFocus?.isConnected)
        previousFocus.focus({ preventScroll: true });
    };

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
  };

  document.addEventListener(
    "click",
    (event) => {
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-quasar-trigger]")
          : null;
      if (!target) return;
      event.preventDefault();
      const rect = (
        target.querySelector("svg") ?? target
      ).getBoundingClientRect();
      const ox =
        rect.width > 0
          ? (rect.left + rect.width / 2) / Math.max(1, window.innerWidth)
          : 0.5;
      const oy =
        rect.height > 0
          ? (rect.top + rect.height / 2) / Math.max(1, window.innerHeight)
          : 0.5;
      launch(ox, oy, rect.width);
    },
    { signal },
  );

  window.addEventListener("launch-quasar-monolith", () => launch(0.5, 0.5), {
    signal,
  });

  return closeModal;
}
