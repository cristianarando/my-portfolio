const SOUND_STORAGE_KEY = "portfolio-ui-sound";
const SCRAMBLE_GLYPHS = "0123456789ABCDEF/:._-";
const activeScrambles = new WeakMap<HTMLElement, () => void>();

export type UiSoundKind =
  | "tick"
  | "click"
  | "confirm"
  | "open"
  | "close"
  | "toggle-on"
  | "toggle-off"
  | "receive";

let sharedAudioCtx: AudioContext | null = null;
let memorySoundEnabled = true;
let lastSoundTimestamp = 0;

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

export function prefersReducedMotion(): boolean {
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
    const storage = getStorage();
    if (!storage) return memorySoundEnabled;
    const raw = storage.getItem(SOUND_STORAGE_KEY);
    if (raw === null) return true;
    const enabled = raw !== "0";
    memorySoundEnabled = enabled;
    return enabled;
  } catch {
    return memorySoundEnabled;
  }
}

export function setUiSoundEnabled(enabled: boolean): void {
  memorySoundEnabled = enabled;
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

export function wasUiSoundPlayedRecently(windowMs = 60): boolean {
  return Date.now() - lastSoundTimestamp < windowMs;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function scheduleSonarPulse(
  ctx: AudioContext,
  startOffsetSec: number,
  fromHz: number,
  toHz: number,
  durationSec: number,
  peakGain: number,
  filterHz = 1850,
): void {
  const start = ctx.currentTime + startOffsetSec;
  const stop = start + durationSec + 0.02;

  const carrier = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const harmonicGain = ctx.createGain();

  carrier.type = "sine";
  carrier.frequency.setValueAtTime(fromHz, start);
  carrier.frequency.exponentialRampToValueAtTime(
    Math.max(80, toHz),
    start + durationSec,
  );

  // Subtle upper-octave resonance gives a warm deep-space observatory ping.
  harmonic.type = "triangle";
  harmonic.frequency.setValueAtTime(fromHz * 1.5, start);
  harmonic.frequency.exponentialRampToValueAtTime(
    Math.max(120, toHz * 1.5),
    start + durationSec,
  );
  harmonicGain.gain.setValueAtTime(0.22, start);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(filterHz, start);
  filter.Q.setValueAtTime(1.4, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  carrier.connect(filter);
  harmonic.connect(harmonicGain).connect(filter);
  filter.connect(gain).connect(ctx.destination);

  carrier.onended = () => {
    carrier.disconnect();
    harmonic.disconnect();
    harmonicGain.disconnect();
    filter.disconnect();
    gain.disconnect();
  };

  carrier.start(start);
  harmonic.start(start);
  carrier.stop(stop);
  harmonic.stop(stop);
}

function renderSonarCue(ctx: AudioContext, kind: UiSoundKind): void {
  switch (kind) {
    case "toggle-on":
      scheduleSonarPulse(ctx, 0.002, 520, 620, 0.048, 0.11, 1800);
      scheduleSonarPulse(ctx, 0.048, 780, 920, 0.068, 0.13, 2100);
      break;
    case "toggle-off":
      scheduleSonarPulse(ctx, 0.002, 600, 380, 0.062, 0.11, 1500);
      break;
    case "confirm":
      scheduleSonarPulse(ctx, 0.002, 660, 740, 0.045, 0.11, 2000);
      scheduleSonarPulse(ctx, 0.042, 988, 1080, 0.075, 0.13, 2200);
      break;
    case "open":
      scheduleSonarPulse(ctx, 0.002, 420, 660, 0.068, 0.12, 1850);
      break;
    case "close":
      scheduleSonarPulse(ctx, 0.002, 580, 380, 0.056, 0.11, 1550);
      break;
    case "receive":
      scheduleSonarPulse(ctx, 0.002, 480, 560, 0.055, 0.1, 1750);
      scheduleSonarPulse(ctx, 0.052, 720, 790, 0.085, 0.12, 1950);
      break;
    case "click":
      scheduleSonarPulse(ctx, 0.002, 540, 440, 0.045, 0.11, 1650);
      break;
    case "tick":
    default:
      scheduleSonarPulse(ctx, 0.002, 680, 560, 0.042, 0.12, 1850);
      break;
  }
}

/**
 * Synthesizes a subtle Deep Space Sonar telemetry cue via Web Audio API.
 * Zero external assets; respects user toggle without blocking reduced visual motion.
 */
export function playUiTick(
  kind: UiSoundKind = "tick",
  options?: { onlyIfUnlocked?: boolean; force?: boolean },
): void {
  if (typeof window === "undefined") return;
  if (!options?.force && !isUiSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (options?.onlyIfUnlocked && ctx.state !== "running") return;

    lastSoundTimestamp = Date.now();

    if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(() => {
          if (ctx.state === "running") {
            renderSonarCue(ctx, kind);
          }
        })
        .catch(() => {});
      return;
    }

    renderSonarCue(ctx, kind);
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
  animate = true,
): void {
  if (!el) return;

  activeScrambles.get(el)?.();
  el.textContent = finalText;

  if (
    !animate ||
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
