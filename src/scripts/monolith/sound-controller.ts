import { DEFAULT_MONOLITH_VOLUME, type MonolithAudio } from "./monolith-audio";

const VOLUME_STORAGE_KEY = "monolith-volume";
const MUTED_STORAGE_KEY = "monolith-muted";

export interface SoundSnapshot {
  enabled: boolean;
  displayedVolume: number;
}

export interface SoundController {
  getSnapshot: () => SoundSnapshot;
  subscribe: (listener: () => void) => () => void;
  setEnabled: (enabled: boolean, fade?: number) => void;
  setVolume: (value: number) => void;
  startFromGesture: () => boolean;
}

function readStoredVolume(): number {
  try {
    const raw = Number(localStorage.getItem(VOLUME_STORAGE_KEY));
    if (Number.isFinite(raw) && raw > 0) {
      return Math.round(Math.min(100, Math.max(1, raw)));
    }
  } catch {
    /* Storage optional */
  }
  return DEFAULT_MONOLITH_VOLUME;
}

function readStoredMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function createSoundController(audio: MonolithAudio): SoundController {
  let volume = readStoredVolume();
  let snapshot: SoundSnapshot = {
    enabled: false,
    displayedVolume: 0,
  };
  const listeners = new Set<() => void>();
  audio.setVolume(volume / 100);

  const sync = () => {
    snapshot = {
      enabled: audio.on,
      displayedVolume: audio.on ? volume : 0,
    };
    listeners.forEach((fn) => fn());
  };

  const setEnabled = (enabled: boolean, fade = 0.35) => {
    try {
      if (audio.on !== enabled) audio.toggle(fade);
    } catch {
      audio.dispose();
    }
    try {
      if (audio.on === enabled)
        localStorage.setItem(MUTED_STORAGE_KEY, enabled ? "0" : "1");
    } catch {
      /* Storage optional */
    }
    sync();
  };

  const setVolume = (value: number) => {
    const clamped = Math.round(Math.min(100, Math.max(0, value)));
    if (clamped > 0) {
      volume = clamped;
      audio.setVolume(clamped / 100);
      try {
        localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      } catch {
        /* Storage optional */
      }
    }
    setEnabled(clamped > 0);
  };

  const startFromGesture = (): boolean => {
    if (!readStoredMuted()) {
      // Audio devices and Web Audio are optional for the visual experience.
      try {
        if (!audio.on) audio.toggle(0.32);
        if (audio.on) audio.playWarpSequence();
      } catch {
        audio.dispose();
      }
    }
    sync();
    return audio.on;
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setEnabled,
    setVolume,
    startFromGesture,
  };
}

export function bindMonolithSound(
  container: HTMLElement,
  sound: SoundController,
  signal: AbortSignal,
): void {
  const d = container.dataset;
  const soundBtn = container.querySelector<HTMLButtonElement>(
    "[data-monolith-sound]",
  );
  const soundLabelEl = container.querySelector<HTMLElement>(
    "[data-monolith-sound-label]",
  );
  const soundIconOn = container.querySelector<SVGElement>(
    "[data-monolith-sound-on]",
  );
  const soundIconOff = container.querySelector<SVGElement>(
    "[data-monolith-sound-off]",
  );
  const volInput = container.querySelector<HTMLInputElement>(
    "[data-monolith-vol]",
  );

  const syncSoundUI = () => {
    const snap = sound.getSnapshot();
    if (soundBtn) {
      soundBtn.setAttribute("aria-pressed", String(snap.enabled));
      soundBtn.setAttribute(
        "aria-label",
        snap.enabled
          ? d.muteAria || "Mute audio"
          : d.unmuteAria || "Enable audio",
      );
    }
    if (soundLabelEl) {
      soundLabelEl.textContent = snap.enabled
        ? d.soundOn || "Audio"
        : d.soundOff || "Muted";
    }
    if (soundIconOn) soundIconOn.classList.toggle("hidden", !snap.enabled);
    if (soundIconOff) soundIconOff.classList.toggle("hidden", snap.enabled);
    if (volInput) volInput.value = String(snap.displayedVolume);
  };

  const unsubSound = sound.subscribe(syncSoundUI);
  signal.addEventListener("abort", unsubSound, { once: true });
  syncSoundUI();

  soundBtn?.addEventListener(
    "click",
    () => {
      sound.setEnabled(!sound.getSnapshot().enabled);
    },
    { signal },
  );

  volInput?.addEventListener(
    "input",
    () => {
      sound.setVolume(volInput.valueAsNumber);
    },
    { signal },
  );

  volInput?.addEventListener(
    "keydown",
    (event) => {
      if (
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Home",
          "End",
          "PageUp",
          "PageDown",
        ].includes(event.key)
      ) {
        event.stopPropagation();
      }
    },
    { signal },
  );
}
