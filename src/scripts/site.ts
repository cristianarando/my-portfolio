import { onPageLoad } from "./page-lifecycle";
import { initInteractions } from "./interactions";
import {
  isUiSoundEnabled,
  playUiTick,
  toggleUiSound,
  wasUiSoundPlayedRecently,
} from "./ui-effects.ts";

onPageLoad((signal) => {
  const interactionsCleanup = initInteractions(signal);
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const label = (key: string, fallback: string) =>
    document.body.dataset[key] || fallback;
  const announce = document.getElementById("site-status");
  const themeButtons =
    document.querySelectorAll<HTMLButtonElement>("[data-set-theme]");
  const updateThemeButtons = () =>
    themeButtons.forEach((button) => {
      const active =
        button.dataset.setTheme === document.documentElement.dataset.theme;
      button.setAttribute("aria-pressed", String(active));
      button.querySelector("svg")?.classList.toggle("visible", active);
    });
  updateThemeButtons();
  themeButtons.forEach((button) =>
    button.addEventListener(
      "click",
      () => {
        const theme = button.dataset.setTheme!;
        document.documentElement.dataset.theme = theme;
        try {
          localStorage.setItem("theme", theme);
        } catch {
          /* Theme still works without storage. */
        }
        updateThemeButtons();
        playUiTick("confirm");
      },
      { signal },
    ),
  );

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
    button.addEventListener(
      "click",
      () => {
        const enabled = toggleUiSound();
        updateSoundButtons();
        window.dispatchEvent(new CustomEvent("ui-sound-change"));
        playUiTick(enabled ? "toggle-on" : "toggle-off", { force: true });
      },
      { signal },
    ),
  );
  window.addEventListener("ui-sound-change", updateSoundButtons, { signal });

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

  document.querySelectorAll("pre").forEach((pre) => {
    const code = pre.querySelector("code");
    if (!code || pre.querySelector(".copy-code-btn")) return;
    pre.classList.add("relative", "group");
    const button = document.createElement("button");
    button.type = "button";
    button.className =
      "copy-code-btn absolute top-2 right-2 btn btn-xs btn-neutral opacity-0 group-hover:opacity-100 focus:opacity-100";
    button.textContent = label("copyCode", "Copy code");
    button.addEventListener(
      "click",
      async () => {
        try {
          await navigator.clipboard.writeText(code.textContent || "");
          if (signal.aborted) return;
          button.textContent = label("copied", "Copied!");
          playUiTick("confirm");
          if (announce) announce.textContent = button.textContent;
          const timer = setTimeout(() => {
            button.textContent = label("copyCode", "Copy code");
            timers.delete(timer);
          }, 1500);
          timers.add(timer);
        } catch {
          if (!signal.aborted && announce)
            announce.textContent = label(
              "copyFailed",
              "Copy failed. Select and copy the text manually.",
            );
        }
      },
      { signal },
    );
    pre.append(button);
  });

  const counterFrames = new Set<number>();
  let counterObserver: IntersectionObserver | undefined;

  if (
    !matchMedia("(prefers-reduced-motion: reduce)").matches &&
    "IntersectionObserver" in window
  ) {
    const counters = document.querySelectorAll<HTMLElement>(".stat-counter");
    if (counters.length > 0) {
      counterObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const el = entry.target as HTMLElement;
            counterObserver?.unobserve(el);
            const target = parseFloat(el.dataset.target || "0");
            const suffix = el.dataset.suffix || "";
            if (isNaN(target) || target <= 0) return;
            const duration = 1200;
            const startTime = performance.now();
            const step = (now: number) => {
              if (signal.aborted) return;
              const elapsed = Math.max(0, now - startTime);
              const progress = Math.min(1, elapsed / duration);
              const ease = 1 - Math.pow(1 - progress, 3);
              const current = Math.floor(ease * target);
              el.textContent = `${current}${suffix}`;
              if (progress < 1) {
                const frameId = requestAnimationFrame(step);
                counterFrames.add(frameId);
              } else {
                el.textContent = `${target}${suffix}`;
              }
            };
            const frameId = requestAnimationFrame(step);
            counterFrames.add(frameId);
          });
        },
        { threshold: 0.2 },
      );
      counters.forEach((el) => counterObserver?.observe(el));
    }
  }
  document.documentElement.classList.remove("preload");
  return () => {
    interactionsCleanup();
    timers.forEach(clearTimeout);
    counterFrames.forEach(cancelAnimationFrame);
    counterObserver?.disconnect();
  };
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
        const element = event.target as HTMLElement;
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
