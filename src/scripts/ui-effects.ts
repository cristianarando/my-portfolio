const SOUND_STORAGE_KEY = "portfolio-ui-sound";
const SCRAMBLE_GLYPHS = "0123456789ABCDEF/:._-";
const activeScrambles = new WeakMap<HTMLElement, () => void>();

let sharedAudioCtx: AudioContext | null = null;

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis) {
      return globalThis.localStorage;
    }
  } catch {
    /* Storage disabled or opaque origin. */
  }
  return null;
}

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}

export function isUiSoundEnabled(): boolean {
  try {
    return getStorage()?.getItem(SOUND_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setUiSoundEnabled(enabled: boolean): void {
  try {
    getStorage()?.setItem(SOUND_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    /* Storage optional. */
  }
}

export function toggleUiSound(): boolean {
  const next = !isUiSoundEnabled();
  setUiSoundEnabled(next);
  return next;
}

/**
 * Synthesizes an ultra-subtle 2-4ms mechanical telemetry tick via Web Audio API.
 * Strictly opt-in (silent unless enabled) and zero external assets.
 */
export function playUiTick(kind: "tick" | "confirm" | "open" = "tick"): void {
  if (typeof window === "undefined" || prefersReducedMotion()) return;
  if (!isUiSoundEnabled()) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const baseFreq = kind === "confirm" ? 980 : kind === "open" ? 640 : 760;
    const duration = kind === "confirm" ? 0.004 : 0.0025;

    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      baseFreq * 0.65,
      now + duration + 0.006,
    );

    filter.type = "lowpass";
    filter.frequency.value = 1800;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.0008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.008);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + duration + 0.01);
  } catch {
    /* Audio unavailable or blocked before gesture. */
  }
}

/**
 * Runs a 180ms monospace character decode animation while keeping the final
 * text assigned synchronously at call time for instant readability and tests.
 */
export function scrambleElement(
  el: HTMLElement | null,
  finalText: string,
  signal?: AbortSignal,
): void {
  if (!el) return;

  activeScrambles.get(el)?.();
  el.textContent = finalText;

  if (
    !finalText.trim() ||
    signal?.aborted ||
    prefersReducedMotion() ||
    typeof setInterval === "undefined"
  ) {
    return;
  }

  const totalTicks = 6;
  const stepMs = 30;
  let tick = 0;

  const stop = () => {
    clearInterval(timerId);
    activeScrambles.delete(el);
    signal?.removeEventListener("abort", stop);
    el.textContent = finalText;
  };

  const timerId = setInterval(() => {
    if (signal?.aborted || !el.isConnected) {
      stop();
      return;
    }
    tick++;
    if (tick >= totalTicks) {
      stop();
      return;
    }
    const lockCount = Math.floor((tick / totalTicks) * finalText.length);
    let rendered = "";
    for (let i = 0; i < finalText.length; i++) {
      const ch = finalText[i];
      if (i < lockCount || !/[A-Za-z0-9]/.test(ch)) {
        rendered += ch;
      } else {
        rendered +=
          SCRAMBLE_GLYPHS[(i * 7 + tick * 5) % SCRAMBLE_GLYPHS.length];
      }
    }
    el.textContent = rendered;
  }, stepMs);

  activeScrambles.set(el, stop);
  signal?.addEventListener("abort", stop, { once: true });
}
