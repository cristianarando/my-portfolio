import { playUiTick, wasUiSoundPlayedRecently } from "./ui-effects.ts";
export function setupSiteSound(signal: AbortSignal) {
  // Global delegated Deep Space Sonar audio cues for interactive site controls
  document.addEventListener(
    "click",
    (event) => {
      if (wasUiSoundPlayedRecently(80)) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest<HTMLElement>(
        "a, button, summary, [role='tab']",
      );
      if (!control) return;
      if (
        control.hasAttribute("disabled") ||
        control.getAttribute("aria-disabled") === "true" ||
        control.closest(
          "[data-silent], [data-sound-custom], [data-monolith-stage]",
        ) ||
        control.matches("[data-toggle-ui-sound], [data-set-theme]")
      ) {
        return;
      }

      if (
        control.tagName === "SUMMARY" ||
        control.matches("[data-cmd-open], [data-chat-open]")
      ) {
        playUiTick("open");
      } else if (control.matches("[data-chat-close]")) {
        playUiTick("close");
      } else if (
        control.matches(
          "[role='tab'], .cat-btn, .tag-btn, [data-skills-view-btn], [data-skill-filter], [data-topo-pill], [data-topo-jump]",
        )
      ) {
        playUiTick("tick");
      } else {
        playUiTick("click");
      }
    },
    { signal },
  );

  document.addEventListener(
    "change",
    (event) => {
      if (wasUiSoundPlayedRecently(80)) return;
      const target = event.target;
      if (
        target instanceof HTMLSelectElement &&
        !target.closest("[data-silent], [data-sound-custom]")
      ) {
        playUiTick("tick");
      }
    },
    { signal },
  );
}
