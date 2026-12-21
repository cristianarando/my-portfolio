import { onPageLoad } from "./page-lifecycle";
import { initInteractions } from "./interactions";
import { setupStatCounters } from "./stat-counters";
import { setupCodeCopy } from "./code-copy";
import { setupPreferences } from "./preferences";
import { setupSiteSound } from "./site-sound";

function setupDropdowns(signal: AbortSignal) {
  document
    .querySelectorAll<HTMLDetailsElement>("details.dropdown")
    .forEach((dropdown) => {
      const close = (focus: boolean) => {
        dropdown.open = false;
        if (focus) dropdown.querySelector("summary")?.focus();
      };
      dropdown.addEventListener(
        "keydown",
        (event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close(true);
          }
        },
        { signal },
      );
      dropdown.querySelectorAll("a, button").forEach((item) =>
        item.addEventListener(
          "click",
          () => {
            if (!item.hasAttribute("data-keep-dropdown-open")) {
              close(item.tagName === "BUTTON");
            }
          },
          { signal },
        ),
      );
      document.addEventListener(
        "click",
        (event) => {
          if (!dropdown.contains(event.target as Node)) close(false);
        },
        { signal },
      );
    });
}
onPageLoad((signal) => {
  const cleanup = initInteractions(signal);
  setupPreferences(signal);
  setupDropdowns(signal);
  setupSiteSound(signal);
  setupCodeCopy(signal);
  setupStatCounters(signal);
  document.documentElement.classList.remove("preload");
  return cleanup;
});

onPageLoad((signal) => {
  document.addEventListener(
    "keydown",
    (event) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !event.altKey
      ) {
        const element = event.target;
        if (!(element instanceof Element)) return;
        if (
          element.closest('input, textarea, select, [contenteditable="true"]')
        )
          return;
        event.preventDefault();
        if (document.getElementById("cmd-palette-modal")) {
          window.dispatchEvent(new CustomEvent("open-command-palette"));
        } else {
          window.location.assign(
            "/" + document.documentElement.lang + "/search/",
          );
        }
      }
    },
    { signal },
  );
});
