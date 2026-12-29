import { THEME_OPTIONS } from "../config/themes.ts";
import { isUiSoundEnabled, playUiTick, toggleUiSound } from "./ui-effects.ts";

function syncThemeButtons() {
  document
    .querySelectorAll<HTMLButtonElement>("[data-set-theme]")
    .forEach((button) => {
      const active =
        button.dataset.setTheme ===
        document.documentElement.dataset.themePreference;
      button.setAttribute("aria-pressed", String(active));
      button.querySelector("svg")?.classList.toggle("invisible", !active);
    });
}

function applyTheme(theme: string) {
  document.dispatchEvent(
    new window.CustomEvent("portfolio:set-theme", { detail: theme }),
  );
}

export function cycleTheme() {
  const current = THEME_OPTIONS.findIndex(
    ({ key }) => key === document.documentElement.dataset.themePreference,
  );
  const next = THEME_OPTIONS[(current + 1) % THEME_OPTIONS.length].key;
  applyTheme(next);
  return next;
}

export function toggleSound() {
  const enabled = toggleUiSound();
  window.dispatchEvent(new CustomEvent("ui-sound-change"));
  playUiTick(enabled ? "toggle-on" : "toggle-off", { force: true });
  return enabled;
}

export function setupPreferences(signal: AbortSignal) {
  syncThemeButtons();
  document.addEventListener("portfolio:theme-applied", syncThemeButtons, {
    signal,
  });
  document
    .querySelectorAll<HTMLButtonElement>("[data-set-theme]")
    .forEach((button) => {
      button.addEventListener(
        "click",
        () => {
          const theme = button.dataset.setTheme;
          if (!theme) return;
          applyTheme(theme);
          playUiTick("confirm");
        },
        { signal },
      );
    });
  const soundButtons = document.querySelectorAll<HTMLButtonElement>(
    "[data-toggle-ui-sound]",
  );
  const soundDots = document.querySelectorAll<HTMLElement>(
    "[data-ui-sound-dot]",
  );
  const updateSoundButtons = () => {
    const enabled = isUiSoundEnabled();
    soundButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(enabled));
      const badge = button.querySelector<HTMLElement>("[data-ui-sound-state]");
      if (badge) {
        badge.textContent = enabled
          ? button.dataset.onLabel || "On"
          : button.dataset.offLabel || "Off";
        badge.classList.toggle("badge-primary", enabled);
        badge.classList.toggle("opacity-75", !enabled);
      }
    });
    soundDots.forEach((dot) => {
      dot.classList.toggle("opacity-100", enabled);
      dot.classList.toggle("opacity-0", !enabled);
    });
  };
  updateSoundButtons();

  soundButtons.forEach((button) =>
    button.addEventListener("click", toggleSound, { signal }),
  );
  window.addEventListener("ui-sound-change", updateSoundButtons, { signal });
}
