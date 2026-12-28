import { onPageLoad } from "../page-lifecycle.ts";

type DesktopPortalModule = typeof import("./desktop-portal");

let portalModulePromise: Promise<DesktopPortalModule> | null = null;
let portalModule: DesktopPortalModule | null = null;

const prefetchPortal = () => {
  if (!portalModulePromise) {
    portalModulePromise = import("./desktop-portal")
      .then((mod) => {
        portalModule = mod;
        return mod;
      })
      .catch((error) => {
        portalModulePromise = null;
        throw error;
      });
    // Warm mount and Three.js scene chunks over the network (zero GPU cost)
    void import("./mount-monolith").catch(() => {});
    void import("./scene/startExperience").catch(() => {});
  }
  return portalModulePromise;
};

const createGestureAudioContext = (): AudioContext | null => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  try {
    if (localStorage.getItem("monolith-muted") === "1") return null;
  } catch {
    /* Storage optional */
  }
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    return AudioCtx ? new AudioCtx() : null;
  } catch {
    return null;
  }
};

export function initMonolithPortal() {
  onPageLoad((signal) => {
    const template = document.querySelector<HTMLTemplateElement>(
      "#quasar-desktop-template",
    );
    if (!template) return;
    // With a trackpad, iPadOS can report both a Mac user agent and a fine pointer.
    if (
      /Android|Mobi|iPad/i.test(navigator.userAgent) ||
      (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    )
      return;

    const desktop = matchMedia(
      "(min-width: 64rem) and (hover: hover) and (pointer: fine)",
    );
    let binding: AbortController | null = null;
    let activeClose: (() => void) | null = null;
    let launching = false;

    const disable = () => {
      binding?.abort();
      binding = null;
      activeClose?.();
      activeClose = null;
      launching = false;
      if (!document.documentElement.hasAttribute("data-quasar-desktop")) return;
      document.documentElement.removeAttribute("data-quasar-desktop");
      window.dispatchEvent(new Event("quasar:availability"));
    };

    const enable = () => {
      if (binding) return;
      const controller = new AbortController();
      binding = controller;
      const desktopSignal = controller.signal;

      const launch = (
        originX: number,
        originY: number,
        originSize?: number,
      ) => {
        if (desktopSignal.aborted || activeClose || launching) return;

        const openWithModule = (
          mod: DesktopPortalModule,
          audioContext?: AudioContext | null,
        ) => {
          if (desktopSignal.aborted) {
            if (audioContext && audioContext.state !== "closed") {
              void audioContext.close().catch(() => {});
            }
            return;
          }
          const dialog = template.content
            .querySelector("dialog")!
            .cloneNode(true) as HTMLDialogElement;
          template.after(dialog);
          activeClose = mod.openDesktopPortal({
            dialog,
            originX,
            originY,
            originSize,
            audioContext,
            signal: desktopSignal,
            onClosed: () => {
              activeClose = null;
              dialog.remove();
            },
          });
        };

        if (portalModule) {
          openWithModule(portalModule);
          return;
        }

        launching = true;
        const audioContext = createGestureAudioContext();
        void prefetchPortal()
          .then((mod) => {
            launching = false;
            openWithModule(mod, audioContext);
          })
          .catch((error) => {
            launching = false;
            if (audioContext && audioContext.state !== "closed") {
              void audioContext.close().catch(() => {});
            }
            if (!desktopSignal.aborted) {
              console.warn("Could not open Quasar Alpha", error);
            }
          });
      };

      const warmOnTrigger = (event: Event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("[data-quasar-trigger]")
        ) {
          void prefetchPortal().catch(() => {});
        }
      };

      document.addEventListener("pointerover", warmOnTrigger, {
        signal: desktopSignal,
        passive: true,
      });
      document.addEventListener("focusin", warmOnTrigger, {
        signal: desktopSignal,
      });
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
        { signal: desktopSignal },
      );

      window.addEventListener(
        "launch-quasar-monolith",
        () => launch(0.5, 0.5),
        {
          signal: desktopSignal,
        },
      );

      document.documentElement.setAttribute("data-quasar-desktop", "");
      window.dispatchEvent(new Event("quasar:availability"));

      const quasars = document.querySelectorAll("[data-quasar-id]");
      const syncQuasarOpacity = () => {
        const scrolled = window.scrollY > 120;
        for (const quasar of quasars) {
          quasar.classList.toggle("is-scrolled", scrolled);
        }
      };
      syncQuasarOpacity();
      window.addEventListener("scroll", syncQuasarOpacity, {
        signal: desktopSignal,
        passive: true,
      });
    };

    const sync = () => {
      if (desktop.matches) enable();
      else disable();
    };

    desktop.addEventListener("change", sync, { signal });
    sync();
    return disable;
  });
}
